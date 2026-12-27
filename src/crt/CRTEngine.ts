import {
  BEZEL_GEOMETRY,
  computeCRTViewportFit,
  getOuterHousingBounds,
} from './geometry';
import {
  BEAM_CONDITION_FRAG,
  BLUR_SEPARABLE_FRAG,
  FINAL_COMPOSITE_FRAG,
  FULLSCREEN_VERT,
  PHOSPHOR_PERSISTENCE_FRAG,
  SCANLINE_PHOSPHOR_FRAG,
} from './shaders';
import {
  type CRTConfig,
  type CRTEngineStats,
  DEFAULT_CRT_CONFIG,
  type PhosphorMaskType,
  type TestPatternId,
} from './types';

interface RenderTarget {
  fbo: WebGLFramebuffer;
  texture: WebGLTexture;
  width: number;
  height: number;
}

interface ShaderProgram {
  program: WebGLProgram;
  uniforms: Record<string, WebGLUniformLocation | null>;
}

export type CRTSourceElement =
  | HTMLCanvasElement
  | HTMLImageElement
  | HTMLVideoElement
  | ImageBitmap;

function maskTypeToInt(mask: PhosphorMaskType): number {
  switch (mask) {
    case 'aperture':
      return 0;
    case 'shadow':
      return 1;
    case 'slot':
      return 2;
  }
}

function compileShader(
  gl: WebGL2RenderingContext,
  type: number,
  source: string,
  label: string
): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) {
    throw new Error(`Failed to allocate shader: ${label}`);
  }
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader) ?? 'Unknown compile error';
    gl.deleteShader(shader);
    throw new Error(`Shader compile error [${label}]: ${log}`);
  }
  return shader;
}

function createProgram(
  gl: WebGL2RenderingContext,
  vertSrc: string,
  fragSrc: string,
  label: string,
  uniformNames: string[]
): ShaderProgram {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vertSrc, `${label}:vert`);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fragSrc, `${label}:frag`);
  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    throw new Error(`Failed to allocate program: ${label}`);
  }
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(program) ?? 'Unknown link error';
    gl.deleteProgram(program);
    throw new Error(`Program link error [${label}]: ${log}`);
  }

  const uniforms: Record<string, WebGLUniformLocation | null> = {};
  for (const name of uniformNames) {
    uniforms[name] = gl.getUniformLocation(program, name);
  }
  return { program, uniforms };
}

function detectSoftwareRenderer(gl: WebGL2RenderingContext): boolean {
  try {
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    if (dbg) {
      const renderer = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) ?? '');
      return /swiftshader|llvmpipe|software|mesa offscreen/i.test(renderer);
    }
  } catch {
    // Ignore extension query errors
  }
  return false;
}

/**
 * Modular WebGL2 multi-pass CRT front-face rendering engine.
 *
 * Accepts ANY arbitrary 4:3 visual source (canvas, video, image, ImageBitmap)
 * via `setSource()` and executes the full pipeline:
 *   1. Analog input conditioning, horizontal beam shaping & convergence
 *   2. Phosphor decay persistence (ping-pong HDR targets)
 *   3. Dynamic luminance-driven scanlines & RGB phosphor mask emission
 *   4. Multi-level separable Gaussian bloom & halation pyramid
 *   5. Real-time ray-marched bezel, curved glass & screen-to-bezel light transport
 */
export class CRTEngine {
  public readonly canvas: HTMLCanvasElement;
  private readonly gl: WebGL2RenderingContext;
  private readonly vao: WebGLVertexArrayObject;
  private readonly isSoftwareGl: boolean;
  private readonly floatBuffers: boolean;

  private readonly beamProg: ShaderProgram;
  private readonly persistProg: ShaderProgram;
  private readonly phosphorProg: ShaderProgram;
  private readonly blurProg: ShaderProgram;
  private readonly compositeProg: ShaderProgram;

  private readonly sourceTexture: WebGLTexture;
  private readonly osdTexture: WebGLTexture;
  private osdElement: HTMLCanvasElement | null = null;
  private osdDirty = false;
  private osdVisible = false;
  private sourceElement: CRTSourceElement | null = null;
  private sourceWidth = 640;
  private sourceHeight = 480;
  private sourceDirty = true;

  private signalTarget: RenderTarget | null = null;
  private persistTargets: [RenderTarget, RenderTarget] | null = null;
  private persistIndex = 0;
  private phosphorTarget: RenderTarget | null = null;
  private bloomTargets: Array<[RenderTarget, RenderTarget]> = [];

  private config: CRTConfig = { ...DEFAULT_CRT_CONFIG };
  private patternId: TestPatternId = 'pixelart';
  private width = 1;
  private height = 1;
  private dpr = 1;
  private frameCount = 0;
  private lastTimestamp = 0;
  private degaussStrength = 0;
  private disposed = false;

  constructor(canvas: HTMLCanvasElement, initialConfig?: Partial<CRTConfig>) {
    this.canvas = canvas;
    if (initialConfig) {
      this.config = { ...DEFAULT_CRT_CONFIG, ...initialConfig };
    }

    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    if (!gl) {
      throw new Error('WebGL2 is required for the CRT display simulation.');
    }
    this.gl = gl;
    this.isSoftwareGl = detectSoftwareRenderer(gl);

    // Enable half-float HDR color targets where supported
    const hasFloat = Boolean(gl.getExtension('EXT_color_buffer_float'));
    const hasHalfFloat = hasFloat || Boolean(gl.getExtension('EXT_color_buffer_half_float'));
    this.floatBuffers = hasHalfFloat;

    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);

    const vao = gl.createVertexArray();
    if (!vao) {
      throw new Error('Could not create WebGL vertex array object');
    }
    this.vao = vao;

    // Compile all discrete CRT shader stages
    this.beamProg = createProgram(
      gl,
      FULLSCREEN_VERT,
      BEAM_CONDITION_FRAG,
      'beam',
      [
        'uSource',
        'uOsdTex',
        'uOsdVisible',
        'uSourceSize',
        'uGamma',
        'uHorizontalSoftness',
        'uConvergenceError',
        'uDegaussAmount',
        'uTime',
        'uBrightnessOffset',
        'uContrastGain',
        'uRgbGain',
        'uSaturation',
        'uSharpness',
        'uRasterOffset',
        'uRasterScale',
        'uPincushion',
        'uHTrapezoid',
        'uVTrapezoid',
        'uHParallelogram',
        'uRotationRad',
      ]
    );

    this.persistProg = createProgram(
      gl,
      FULLSCREEN_VERT,
      PHOSPHOR_PERSISTENCE_FRAG,
      'persistence',
      ['uCurrent', 'uPrevious', 'uPersistence', 'uDeltaTime']
    );

    this.phosphorProg = createProgram(
      gl,
      FULLSCREEN_VERT,
      SCANLINE_PHOSPHOR_FRAG,
      'phosphor',
      [
        'uSignal',
        'uTargetSize',
        'uScanlineCount',
        'uScanlineStrength',
        'uMaskType',
        'uMaskStrength',
        'uExposure',
        'uMoireReduction',
      ]
    );

    this.blurProg = createProgram(
      gl,
      FULLSCREEN_VERT,
      BLUR_SEPARABLE_FRAG,
      'blur',
      ['uTexture', 'uDirection', 'uRadius', 'uBrightExtract']
    );

    this.compositeProg = createProgram(
      gl,
      FULLSCREEN_VERT,
      FINAL_COMPOSITE_FRAG,
      'composite',
      [
        'uPhosphor',
        'uBloom1',
        'uBloom2',
        'uBloom3',
        'uBloom4',
        'uResolution',
        'uUnitsPerPixel',
        'uViewCenter',
        'uCamDist',
        'uZoom',
        'uCurvature',
        'uBloomStrength',
        'uHalationStrength',
        'uBezelLighting',
        'uBezelRoughness',
        'uGlassReflection',
        'uTime',
      ]
    );

    const srcTex = gl.createTexture();
    if (!srcTex) {
      throw new Error('Could not create input source texture');
    }
    gl.bindTexture(gl.TEXTURE_2D, srcTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    this.sourceTexture = srcTex;

    const osdTex = gl.createTexture();
    if (!osdTex) {
      throw new Error('Could not create OSD overlay texture');
    }
    gl.bindTexture(gl.TEXTURE_2D, osdTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    // Initialize with 1x1 transparent pixel
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      1,
      1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      new Uint8Array([0, 0, 0, 0])
    );
    this.osdTexture = osdTex;

    this.allocateSignalTargets(640, 480);
  }

  public getIsSoftwareGl(): boolean {
    return this.isSoftwareGl;
  }

  public getConfig(): CRTConfig {
    return { ...this.config };
  }

  public setConfig(partial: Partial<CRTConfig>): void {
    const prevZoom = this.config.zoom;
    this.config = { ...this.config, ...partial };
    if (Math.abs(this.config.zoom - prevZoom) > 0.01) {
      this.allocatePhosphorTargets();
    }
  }

  public setPatternId(id: TestPatternId): void {
    this.patternId = id;
  }

  public setSource(source: CRTSourceElement): void {
    this.sourceElement = source;
    const w =
      source instanceof HTMLVideoElement
        ? source.videoWidth || 640
        : source.width || 640;
    const h =
      source instanceof HTMLVideoElement
        ? source.videoHeight || 480
        : source.height || 480;
    if (w !== this.sourceWidth || h !== this.sourceHeight) {
      this.allocateSignalTargets(w, h);
    }
    this.sourceDirty = true;
  }

  public markSourceDirty(): void {
    this.sourceDirty = true;
  }

  public setOsdCanvas(canvas: HTMLCanvasElement, visible: boolean): void {
    this.osdElement = canvas;
    this.osdVisible = visible;
    this.osdDirty = true;
  }

  public resetPersistence(): void {
    if (!this.persistTargets) return;
    const gl = this.gl;
    for (const target of this.persistTargets) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo);
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  public triggerDegauss(): void {
    this.degaussStrength = 1.0;
  }

  public resize(cssWidth: number, cssHeight: number): void {
    const rawDpr = window.devicePixelRatio || 1;
    this.dpr = this.isSoftwareGl ? 1 : Math.min(rawDpr, 2);
    const nextW = Math.max(1, Math.round(cssWidth * this.dpr));
    const nextH = Math.max(1, Math.round(cssHeight * this.dpr));
    if (nextW === this.width && nextH === this.height && this.phosphorTarget) {
      return;
    }
    this.width = nextW;
    this.height = nextH;
    this.canvas.width = nextW;
    this.canvas.height = nextH;
    this.allocatePhosphorTargets();
  }

  public getStats(): CRTEngineStats {
    return {
      width: this.width,
      height: this.height,
      dpr: this.dpr,
      isSoftwareGl: this.isSoftwareGl,
      floatBuffers: this.floatBuffers,
      sourceWidth: this.sourceWidth,
      sourceHeight: this.sourceHeight,
      patternId: this.patternId,
      maskType: this.config.maskType,
      zoom: this.config.zoom,
      frameCount: this.frameCount,
    };
  }

  private createRenderTarget(width: number, height: number): RenderTarget {
    const gl = this.gl;
    const tex = gl.createTexture();
    const fbo = gl.createFramebuffer();
    if (!tex || !fbo) {
      throw new Error('Could not allocate WebGL render target');
    }

    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    if (this.floatBuffers) {
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA16F,
        width,
        height,
        0,
        gl.RGBA,
        gl.HALF_FLOAT,
        null
      );
    } else {
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA8,
        width,
        height,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        null
      );
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.COLOR_ATTACHMENT0,
      gl.TEXTURE_2D,
      tex,
      0
    );

    const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    if (status !== gl.FRAMEBUFFER_COMPLETE) {
      // Fallback to RGBA8 if RGBA16F completeness failed on an exotic driver
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA8,
        width,
        height,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        null
      );
      gl.framebufferTexture2D(
        gl.FRAMEBUFFER,
        gl.COLOR_ATTACHMENT0,
        gl.TEXTURE_2D,
        tex,
        0
      );
    }

    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    return { fbo, texture: tex, width, height };
  }

  private destroyRenderTarget(target: RenderTarget | null): void {
    if (!target) return;
    this.gl.deleteFramebuffer(target.fbo);
    this.gl.deleteTexture(target.texture);
  }

  private allocateSignalTargets(w: number, h: number): void {
    this.sourceWidth = Math.max(1, w);
    this.sourceHeight = Math.max(1, h);

    this.destroyRenderTarget(this.signalTarget);
    if (this.persistTargets) {
      this.destroyRenderTarget(this.persistTargets[0]);
      this.destroyRenderTarget(this.persistTargets[1]);
    }

    this.signalTarget = this.createRenderTarget(this.sourceWidth, this.sourceHeight);
    this.persistTargets = [
      this.createRenderTarget(this.sourceWidth, this.sourceHeight),
      this.createRenderTarget(this.sourceWidth, this.sourceHeight),
    ];
    this.persistIndex = 0;
  }

  private allocatePhosphorTargets(): void {
    const fit = computeCRTViewportFit(this.width, this.height, this.config.zoom);
    // Render phosphor buffer at native 4:3 tube resolution for razor-sharp scanlines & triads
    const maxW = this.isSoftwareGl ? 1280 : 1920;
    const targetW = Math.max(
      640,
      Math.min(maxW, Math.round(fit.screenPixelWidth / 2) * 2)
    );
    const targetH = Math.max(480, Math.round((targetW * 3) / 4));

    if (
      this.phosphorTarget &&
      Math.abs(this.phosphorTarget.width - targetW) < 40 &&
      Math.abs(this.phosphorTarget.height - targetH) < 30
    ) {
      return;
    }

    this.destroyRenderTarget(this.phosphorTarget);
    for (const pair of this.bloomTargets) {
      this.destroyRenderTarget(pair[0]);
      this.destroyRenderTarget(pair[1]);
    }
    this.bloomTargets = [];

    this.phosphorTarget = this.createRenderTarget(targetW, targetH);

    // 4-level separable Gaussian pyramid: 1/2, 1/4, 1/8, 1/16 of phosphor resolution
    let bw = Math.max(32, Math.floor(targetW / 2));
    let bh = Math.max(24, Math.floor(targetH / 2));
    for (let i = 0; i < 4; i++) {
      this.bloomTargets.push([
        this.createRenderTarget(bw, bh),
        this.createRenderTarget(bw, bh),
      ]);
      bw = Math.max(16, Math.floor(bw / 2));
      bh = Math.max(12, Math.floor(bh / 2));
    }
  }

  private uploadSourceIfNeeded(): void {
    if (!this.sourceElement || !this.sourceDirty) return;
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.sourceTexture);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      this.sourceElement
    );
    this.sourceDirty = false;
  }

  public renderFrame(timestampMs: number, forceUpload = false): void {
    if (this.disposed || !this.signalTarget || !this.persistTargets || !this.phosphorTarget) {
      return;
    }

    if (forceUpload) {
      this.sourceDirty = true;
    }

    const dt =
      this.lastTimestamp === 0
        ? 1 / 60
        : Math.min(0.1, Math.max(0.001, (timestampMs - this.lastTimestamp) / 1000));
    this.lastTimestamp = timestampMs;
    const timeSec = timestampMs * 0.001;

    if (this.degaussStrength > 0.001) {
      this.degaussStrength *= Math.exp(-dt * 2.2);
    } else {
      this.degaussStrength = 0;
    }

    const gl = this.gl;
    gl.bindVertexArray(this.vao);
    this.uploadSourceIfNeeded();
    if (this.osdElement && this.osdDirty && this.osdVisible) {
      gl.bindTexture(gl.TEXTURE_2D, this.osdTexture);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        this.osdElement
      );
      this.osdDirty = false;
    }

    // -------------------------------------------------------------------------
    // Stage 1: Signal conditioning, OSD calibration, geometry & firmware overlay
    // -------------------------------------------------------------------------
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.signalTarget.fbo);
    gl.viewport(0, 0, this.signalTarget.width, this.signalTarget.height);
    gl.useProgram(this.beamProg.program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.sourceTexture);
    gl.uniform1i(this.beamProg.uniforms.uSource, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.osdTexture);
    gl.uniform1i(this.beamProg.uniforms.uOsdTex, 1);
    gl.uniform1f(this.beamProg.uniforms.uOsdVisible, this.osdVisible ? 1.0 : 0.0);
    gl.uniform2f(
      this.beamProg.uniforms.uSourceSize,
      this.sourceWidth,
      this.sourceHeight
    );
    gl.uniform1f(this.beamProg.uniforms.uGamma, this.config.gamma);
    gl.uniform1f(
      this.beamProg.uniforms.uHorizontalSoftness,
      this.config.horizontalSoftness
    );
    gl.uniform1f(
      this.beamProg.uniforms.uConvergenceError,
      this.config.convergenceError
    );
    gl.uniform1f(this.beamProg.uniforms.uDegaussAmount, this.degaussStrength);
    gl.uniform1f(this.beamProg.uniforms.uTime, timeSec);

    gl.uniform1f(
      this.beamProg.uniforms.uBrightnessOffset,
      this.config.brightnessOffset
    );
    gl.uniform1f(this.beamProg.uniforms.uContrastGain, this.config.contrastGain);
    gl.uniform3f(
      this.beamProg.uniforms.uRgbGain,
      this.config.rgbGain[0],
      this.config.rgbGain[1],
      this.config.rgbGain[2]
    );
    gl.uniform1f(this.beamProg.uniforms.uSaturation, this.config.saturation);
    gl.uniform1f(this.beamProg.uniforms.uSharpness, this.config.sharpness);
    gl.uniform2f(
      this.beamProg.uniforms.uRasterOffset,
      this.config.rasterOffset[0],
      this.config.rasterOffset[1]
    );
    gl.uniform2f(
      this.beamProg.uniforms.uRasterScale,
      this.config.rasterScale[0],
      this.config.rasterScale[1]
    );
    gl.uniform1f(this.beamProg.uniforms.uPincushion, this.config.pincushion);
    gl.uniform1f(this.beamProg.uniforms.uHTrapezoid, this.config.hTrapezoid);
    gl.uniform1f(this.beamProg.uniforms.uVTrapezoid, this.config.vTrapezoid);
    gl.uniform1f(
      this.beamProg.uniforms.uHParallelogram,
      this.config.hParallelogram
    );
    gl.uniform1f(this.beamProg.uniforms.uRotationRad, this.config.rotationRad);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // -------------------------------------------------------------------------
    // Stage 2: Phosphor decay persistence (ping-pong linear HDR buffers)
    // -------------------------------------------------------------------------
    const prevPersist = this.persistTargets[this.persistIndex];
    const nextPersist = this.persistTargets[1 - this.persistIndex];
    this.persistIndex = 1 - this.persistIndex;

    gl.bindFramebuffer(gl.FRAMEBUFFER, nextPersist.fbo);
    gl.viewport(0, 0, nextPersist.width, nextPersist.height);
    gl.useProgram(this.persistProg.program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.signalTarget.texture);
    gl.uniform1i(this.persistProg.uniforms.uCurrent, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, prevPersist.texture);
    gl.uniform1i(this.persistProg.uniforms.uPrevious, 1);
    gl.uniform1f(this.persistProg.uniforms.uPersistence, this.config.persistence);
    gl.uniform1f(this.persistProg.uniforms.uDeltaTime, dt);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // -------------------------------------------------------------------------
    // Stage 3: Luminance-driven scanlines & RGB phosphor mask emission
    // -------------------------------------------------------------------------
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.phosphorTarget.fbo);
    gl.viewport(0, 0, this.phosphorTarget.width, this.phosphorTarget.height);
    gl.useProgram(this.phosphorProg.program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, nextPersist.texture);
    gl.uniform1i(this.phosphorProg.uniforms.uSignal, 0);
    gl.uniform2f(
      this.phosphorProg.uniforms.uTargetSize,
      this.phosphorTarget.width,
      this.phosphorTarget.height
    );
    gl.uniform1f(this.phosphorProg.uniforms.uScanlineCount, this.config.scanlineCount);
    gl.uniform1f(
      this.phosphorProg.uniforms.uScanlineStrength,
      this.config.scanlineStrength
    );
    gl.uniform1i(this.phosphorProg.uniforms.uMaskType, maskTypeToInt(this.config.maskType));
    gl.uniform1f(this.phosphorProg.uniforms.uMaskStrength, this.config.maskStrength);
    gl.uniform1f(this.phosphorProg.uniforms.uExposure, this.config.exposure);
    gl.uniform1f(this.phosphorProg.uniforms.uMoireReduction, this.config.moireReduction);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // -------------------------------------------------------------------------
    // Stage 4: Separable Gaussian bloom, halation & bezel irradiance pyramid
    // -------------------------------------------------------------------------
    gl.useProgram(this.blurProg.program);
    gl.uniform1i(this.blurProg.uniforms.uTexture, 0);
    let srcTex = this.phosphorTarget.texture;
    let srcW = this.phosphorTarget.width;
    let srcH = this.phosphorTarget.height;

    const radii = [0.52, 0.90, 1.45, 2.05];
    for (let i = 0; i < this.bloomTargets.length; i++) {
      const [ping, pong] = this.bloomTargets[i];
      const rad = radii[i] ?? 1.5;

      // Horizontal blur pass
      gl.bindFramebuffer(gl.FRAMEBUFFER, ping.fbo);
      gl.viewport(0, 0, ping.width, ping.height);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, srcTex);
      gl.uniform2f(this.blurProg.uniforms.uDirection, 1.0 / srcW, 0.0);
      gl.uniform1f(this.blurProg.uniforms.uRadius, rad);
      gl.uniform1i(this.blurProg.uniforms.uBrightExtract, i === 0 ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      // Vertical blur pass
      gl.bindFramebuffer(gl.FRAMEBUFFER, pong.fbo);
      gl.viewport(0, 0, pong.width, pong.height);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, ping.texture);
      gl.uniform2f(this.blurProg.uniforms.uDirection, 0.0, 1.0 / srcH);
      gl.uniform1f(this.blurProg.uniforms.uRadius, rad);
      gl.uniform1i(this.blurProg.uniforms.uBrightExtract, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      srcTex = pong.texture;
      srcW = pong.width;
      srcH = pong.height;
    }

    // -------------------------------------------------------------------------
    // Stage 5-8: Curved glass, molded plastic bezel PBR, GI/reflections, tonemap
    // -------------------------------------------------------------------------
    const fit = computeCRTViewportFit(this.width, this.height, this.config.zoom);
    const outer = getOuterHousingBounds();
    const viewCenterX = this.config.panX * 1.3333333;
    const viewCenterY =
      outer.centerY * (1.0 / Math.max(1.0, this.config.zoom)) + this.config.panY * 1.0;

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.width, this.height);
    gl.useProgram(this.compositeProg.program);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.phosphorTarget.texture);
    gl.uniform1i(this.compositeProg.uniforms.uPhosphor, 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.bloomTargets[0][1].texture);
    gl.uniform1i(this.compositeProg.uniforms.uBloom1, 1);

    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.bloomTargets[1][1].texture);
    gl.uniform1i(this.compositeProg.uniforms.uBloom2, 2);

    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, this.bloomTargets[2][1].texture);
    gl.uniform1i(this.compositeProg.uniforms.uBloom3, 3);

    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_2D, this.bloomTargets[3][1].texture);
    gl.uniform1i(this.compositeProg.uniforms.uBloom4, 4);

    gl.uniform2f(this.compositeProg.uniforms.uResolution, this.width, this.height);
    gl.uniform1f(this.compositeProg.uniforms.uUnitsPerPixel, fit.unitsPerPixel);
    gl.uniform2f(this.compositeProg.uniforms.uViewCenter, viewCenterX, viewCenterY);
    gl.uniform1f(this.compositeProg.uniforms.uCamDist, BEZEL_GEOMETRY.cameraDistance);
    gl.uniform1f(this.compositeProg.uniforms.uZoom, this.config.zoom);
    gl.uniform1f(this.compositeProg.uniforms.uCurvature, this.config.curvature);
    gl.uniform1f(this.compositeProg.uniforms.uBloomStrength, this.config.bloomStrength);
    gl.uniform1f(
      this.compositeProg.uniforms.uHalationStrength,
      this.config.halationStrength
    );
    gl.uniform1f(this.compositeProg.uniforms.uBezelLighting, this.config.bezelLighting);
    gl.uniform1f(
      this.compositeProg.uniforms.uBezelRoughness,
      this.config.bezelRoughness
    );
    gl.uniform1f(
      this.compositeProg.uniforms.uGlassReflection,
      this.config.glassReflection
    );
    gl.uniform1f(this.compositeProg.uniforms.uTime, timeSec);

    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
    this.frameCount++;
  }

  public isDegaussing(): boolean {
    return this.degaussStrength > 0.002;
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    const gl = this.gl;

    this.destroyRenderTarget(this.signalTarget);
    if (this.persistTargets) {
      this.destroyRenderTarget(this.persistTargets[0]);
      this.destroyRenderTarget(this.persistTargets[1]);
    }
    this.destroyRenderTarget(this.phosphorTarget);
    for (const pair of this.bloomTargets) {
      this.destroyRenderTarget(pair[0]);
      this.destroyRenderTarget(pair[1]);
    }
    gl.deleteTexture(this.sourceTexture);
    gl.deleteTexture(this.osdTexture);
    gl.deleteVertexArray(this.vao);
    gl.deleteProgram(this.beamProg.program);
    gl.deleteProgram(this.persistProg.program);
    gl.deleteProgram(this.phosphorProg.program);
    gl.deleteProgram(this.blurProg.program);
    gl.deleteProgram(this.compositeProg.program);
  }
}
