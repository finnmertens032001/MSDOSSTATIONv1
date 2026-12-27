/**
 * Modular GLSL ES 3.00 shaders for each discrete stage of the CRT pipeline:
 * 1. FULLSCREEN_VERT              — Shared fullscreen triangle/quad vertex stage
 * 2. BEAM_CONDITION_FRAG          — sRGB->linear, analog video bandwidth, ringing,
 *                                   horizontal beam shaping, radial convergence
 * 3. PHOSPHOR_PERSISTENCE_FRAG    — Temporal phosphor afterglow (ping-pong HDR)
 * 4. SCANLINE_PHOSPHOR_FRAG       — Dynamic luminance-dependent scanlines & RGB
 *                                   aperture grille / shadow mask / slot mask
 * 5. BLUR_SEPARABLE_FRAG          — Multi-pass separable Gaussian blur for optical
 *                                   bloom, internal glass halation & bezel irradiance
 * 6. FINAL_COMPOSITE_FRAG         — Analytic ray-marched front bezel + curved glass
 *                                   + PBR molded ABS + spatially-dependent
 *                                   screen-to-bezel GI/specular reflection + halation
 *                                   + glass Fresnel + filmic tone mapping
 */

export const FULLSCREEN_VERT = /* glsl */ `#version 300 es
precision highp float;

out vec2 vUv;

void main() {
  // Fullscreen triangle covering clip space with zero vertex buffer needed
  vec2 pos = vec2((gl_VertexID == 1) ? 3.0 : -1.0, (gl_VertexID == 2) ? 3.0 : -1.0);
  vUv = pos * 0.5 + 0.5;
  gl_Position = vec4(pos, 0.0, 1.0);
}
`;

export const BEAM_CONDITION_FRAG = /* glsl */ `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uSource;
uniform sampler2D uOsdTex;
uniform float uOsdVisible;
uniform vec2 uSourceSize;
uniform float uGamma;
uniform float uHorizontalSoftness;
uniform float uConvergenceError;
uniform float uDegaussAmount;
uniform float uTime;

// OSD Calibration uniforms (apply ONLY to displayed video signal, never the firmware OSD)
uniform float uBrightnessOffset;
uniform float uContrastGain;
uniform vec3 uRgbGain;
uniform float uSaturation;
uniform float uSharpness;
uniform vec2 uRasterOffset;
uniform vec2 uRasterScale;
uniform float uPincushion;
uniform float uHTrapezoid;
uniform float uVTrapezoid;
uniform float uHParallelogram;
uniform float uRotationRad;

vec3 toLinear(vec3 srgb) {
  return pow(max(srgb, vec3(0.0)), vec3(uGamma));
}

// Transform screen UV through physical CRT deflection geometry controls
vec2 deflectUv(vec2 uv) {
  vec2 c = uv * 2.0 - 1.0;

  // Apply raster shift
  c -= uRasterOffset * 2.0;

  // Apply rotation / tilt around center
  float cr = cos(-uRotationRad);
  float sr = sin(-uRotationRad);
  c = vec2(cr * c.x - sr * c.y, sr * c.x + cr * c.y);

  // Horizontal parallelogram skew
  c.x += uHParallelogram * c.y;

  // Horizontal & vertical trapezoid keystone
  float trapScaleX = max(0.35, 1.0 + uHTrapezoid * c.y);
  float trapScaleY = max(0.35, 1.0 + uVTrapezoid * c.x);
  c.x /= trapScaleX;
  c.y /= trapScaleY;

  // Scale (Horizontal & Vertical Size)
  c /= max(uRasterScale, vec2(0.25));

  // Pincushion / barrel deflection (positive = barrel outward, negative = pincushion inward)
  float r2 = c.y * c.y;
  float rx2 = c.x * c.x;
  c.x *= 1.0 + uPincushion * r2;
  c.y *= 1.0 + uPincushion * 0.45 * rx2;

  return c * 0.5 + 0.5;
}

bool inRaster(vec2 uv) {
  return uv.x >= 0.0 && uv.x <= 1.0 && uv.y >= 0.0 && uv.y <= 1.0;
}

// Asymmetric analog horizontal low-pass filter with sharpness / unsharp boost
vec3 sampleAnalogH(vec2 uv, float softness, float sharpness) {
  if (!inRaster(uv)) {
    return vec3(0.0);
  }
  vec2 texel = vec2(1.0 / max(uSourceSize.x, 1.0), 0.0);
  vec2 texelY = vec2(0.0, 1.0 / max(uSourceSize.y, 1.0));
  vec3 c0 = toLinear(texture(uSource, uv).rgb);
  vec3 l1 = toLinear(texture(uSource, clamp(uv - texel * 1.0, 0.0, 1.0)).rgb);
  vec3 r1 = toLinear(texture(uSource, clamp(uv + texel * 1.0, 0.0, 1.0)).rgb);
  vec3 l2 = toLinear(texture(uSource, clamp(uv - texel * 2.1, 0.0, 1.0)).rgb);
  vec3 r2 = toLinear(texture(uSource, clamp(uv + texel * 2.1, 0.0, 1.0)).rgb);

  // Beam widens slightly horizontally for bright driven pixels
  float lum = dot(c0, vec3(0.2126, 0.7152, 0.0722));
  float effSoftness = softness * mix(1.45, 0.32, sharpness);
  float spread = mix(0.20, 0.56, clamp(lum, 0.0, 1.0)) * effSoftness;

  vec3 soft = c0 * (1.0 - spread * 0.52)
            + (l1 * 0.27 + r1 * 0.23) * spread
            + (l2 * 0.015 + r2 * 0.005) * spread;

  // Sharpness unsharp detail enhancement when sharpness > 0.5
  float detailGain = max(0.0, sharpness - 0.5) * 0.9;
  if (detailGain > 0.001) {
    vec3 u1 = toLinear(texture(uSource, clamp(uv + texelY, 0.0, 1.0)).rgb);
    vec3 d1 = toLinear(texture(uSource, clamp(uv - texelY, 0.0, 1.0)).rgb);
    vec3 lap = c0 - 0.25 * (l1 + r1 + u1 + d1);
    soft += lap * detailGain;
  }

  // Very subtle analog video-amp overshoot on sharp dark->bright transitions
  vec3 ring = (c0 - l1) * 0.05 * effSoftness - (r2 - c0) * 0.015 * effSoftness;
  return max(soft + ring * smoothstep(0.05, 0.5, length(c0 - l1)), vec3(0.0));
}

void main() {
  // Note: canvas textures are uploaded with UNPACK_FLIP_Y_WEBGL=true so vUv=0 bottom, 1 top
  vec2 centered = vUv * 2.0 - 1.0;
  float r2 = dot(centered, centered);

  // Subtle corner magnetic misconvergence (authentic physical beam triad drift)
  float convPx = uConvergenceError * (0.25 + r2 * 1.35);
  float degaussShift = uDegaussAmount * sin(centered.y * 14.0 + uTime * 36.0) * 0.008;
  vec2 redShift = vec2(convPx / uSourceSize.x + degaussShift, convPx * 0.18 / uSourceSize.y);
  vec2 blueShift = vec2(-convPx / uSourceSize.x - degaussShift, -convPx * 0.15 / uSourceSize.y);

  // Subtle high-voltage wobble during degauss pulse
  vec2 baseUv = vUv + vec2(degaussShift * 0.6, uDegaussAmount * cos(centered.x * 10.0 + uTime * 28.0) * 0.003);

  vec2 dUvR = deflectUv(baseUv + redShift);
  vec2 dUvG = deflectUv(baseUv);
  vec2 dUvB = deflectUv(baseUv + blueShift);

  vec3 colR = sampleAnalogH(dUvR, uHorizontalSoftness, uSharpness);
  vec3 colG = sampleAnalogH(dUvG, uHorizontalSoftness, uSharpness);
  vec3 colB = sampleAnalogH(dUvB, uHorizontalSoftness, uSharpness);

  // Subtle P22 phosphor gamut warmth / authenticity while preserving primaries
  vec3 raw = vec3(colR.r, colG.g, colB.b);
  vec3 phosphorMix = vec3(
    raw.r * 0.99 + raw.g * 0.01,
    raw.r * 0.012 + raw.g * 0.98 + raw.b * 0.008,
    raw.g * 0.01 + raw.b * 0.99
  );

  // Apply OSD Brightness (pedestal), Contrast (pivot around mid-tone), Saturation & White Balance
  vec3 calibrated = phosphorMix + vec3(uBrightnessOffset);
  calibrated = (calibrated - 0.18) * uContrastGain + 0.18;
  calibrated = max(calibrated, vec3(0.0));

  float lumCal = dot(calibrated, vec3(0.2126, 0.7152, 0.0722));
  calibrated = mix(vec3(lumCal), calibrated, uSaturation);
  calibrated = max(calibrated * uRgbGain, vec3(0.0));

  // If deflected outside the tube raster bounds, force clean CRT unlit black
  if (!inRaster(dUvG)) {
    calibrated = vec3(0.0);
  }

  // Subtle magnetic degauss purity tint wave when active
  float degaussTint = uDegaussAmount * 0.15;
  calibrated *= 1.0 + degaussTint * vec3(
    sin(centered.x * 9.0 + uTime * 24.0),
    sin(centered.x * 9.0 + 2.094 + uTime * 24.0),
    sin(centered.x * 9.0 + 4.188 + uTime * 24.0)
  );

  // Composite hardware-generated firmware OSD directly into the CRT video stream!
  // Because this happens BEFORE persistence, scanlines, phosphor mask, bloom, halation,
  // curved glass refraction, and bezel reflections, the OSD behaves like true monitor firmware!
  if (uOsdVisible > 0.5) {
    vec4 osdSample = texture(uOsdTex, baseUv);
    if (osdSample.a > 0.01) {
      vec3 osdLin = pow(max(osdSample.rgb, vec3(0.0)), vec3(2.15)) * 1.04;
      calibrated = mix(calibrated, osdLin, osdSample.a);
    }
  }

  fragColor = vec4(max(calibrated, vec3(0.0)), 1.0);
}
`;

export const PHOSPHOR_PERSISTENCE_FRAG = /* glsl */ `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uCurrent;
uniform sampler2D uPrevious;
uniform float uPersistence;
uniform float uDeltaTime;

void main() {
  vec3 curr = max(texture(uCurrent, vUv).rgb, vec3(0.0));
  vec3 prev = max(texture(uPrevious, vUv).rgb, vec3(0.0));

  // Real CRT P22 phosphors decay asymmetrically: blue decays fastest, red/green slightly slower
  float dtNorm = clamp(uDeltaTime * 60.0, 0.2, 4.0);
  vec3 decay = pow(vec3(uPersistence * 0.92, uPersistence * 0.88, uPersistence * 0.62), vec3(dtNorm));

  // Combine fresh beam excitation with residual afterglow (never dimming static content)
  vec3 outCol = max(curr, prev * decay);
  fragColor = vec4(outCol, 1.0);
}
`;

export const SCANLINE_PHOSPHOR_FRAG = /* glsl */ `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uSignal;
uniform vec2 uTargetSize;
uniform float uScanlineCount;
uniform float uScanlineStrength;
uniform int uMaskType;      // 0 = aperture grille, 1 = shadow mask, 2 = slot mask
uniform float uMaskStrength;
uniform float uExposure;
uniform float uMoireReduction;

// Gaussian vertical electron beam profile whose width swells smoothly with luminance
float evalScanlineBeam(float distFromCenter, float lum, float strength) {
  // Bright beams saturate & widen so white highlights fill most of the vertical pitch
  float sigma = mix(0.24, 0.48, clamp(pow(lum, 0.65), 0.0, 1.0));
  // Lower strength softens scanline modulation for high-resolution modes
  sigma = mix(0.65, sigma, clamp(strength, 0.0, 1.25));
  float g = exp(-0.5 * (distFromCenter * distFromCenter) / (sigma * sigma));
  // Keep subtle natural energy floor only when beam focus is relaxed
  float floorVal = mix(1.0, 0.09 + 0.26 * lum, clamp(strength, 0.0, 1.0));
  return mix(floorVal, 1.0 + 0.28 * (1.0 - lum) * strength, g);
}

// Physically inspired RGB phosphor mask with automatic anti-aliasing at low pixel ratios
vec3 evalPhosphorMask(vec2 fragPx, float lum) {
  float moireDamp = 1.0 - uMoireReduction * 0.58;
  float strength = uMaskStrength * moireDamp * mix(1.0, 0.45, smoothstep(0.65, 1.0, lum));
  // Ensure mask gracefully softens when zoomed far out so it never aliases into rainbow moiré
  float triadScale = 3.0;
  float pxW = uTargetSize.x;
  float nyquistFade = smoothstep(520.0, 1180.0, pxW);
  float activeStrength = strength * mix(0.32, 1.0, nyquistFade);

  vec3 mask = vec3(1.0);

  if (uMaskType == 0) {
    // Trinitron-style Aperture Grille: continuous vertical RGB phosphor stripes
    // Exactly energy-balanced across the 3-pixel cycle so white text stays pure neutral
    float phase = mod(fragPx.x, triadScale);
    float r = smoothstep(0.0, 0.42, 1.0 - abs(phase - 0.5));
    float g = smoothstep(0.0, 0.42, 1.0 - abs(phase - 1.5));
    float b = smoothstep(0.0, 0.42, 1.0 - abs(phase - 2.5));
    mask = vec3(r, g, b) * 1.44 + 0.42;

    // Two ultra-subtle horizontal aperture grille damper wires (authentic Trinitron detail)
    float dy1 = abs(vUv.y - 0.325) * uTargetSize.y;
    float dy2 = abs(vUv.y - 0.675) * uTargetSize.y;
    float wire = 1.0 - 0.11 * (exp(-dy1 * dy1 * 1.2) + exp(-dy2 * dy2 * 1.2));
    mask *= wire;
  } else if (uMaskType == 1) {
    // Staggered Delta Shadow Mask (circular phosphor dots)
    vec2 cell = vec2(fragPx.x / 3.0, fragPx.y / 2.2);
    float row = floor(cell.y);
    float stagger = mod(row, 2.0) * 0.5;
    float fx = fract(cell.x + stagger) * 3.0;
    float fy = fract(cell.y) - 0.5;
    float dR = length(vec2(fx - 0.5, fy * 1.35));
    float dG = length(vec2(fx - 1.5, fy * 1.35));
    float dB = length(vec2(fx - 2.5, fy * 1.35));
    vec3 dots = vec3(
      smoothstep(0.68, 0.2, dR),
      smoothstep(0.68, 0.2, dG),
      smoothstep(0.68, 0.2, dB)
    );
    mask = dots * 1.48 + 0.38;
  } else {
    // Slot Mask (staggered vertical rounded phosphor capsules)
    float colGroup = floor(fragPx.x / 3.0);
    float stagger = mod(colGroup, 2.0) * 0.5;
    float phase = mod(fragPx.x, 3.0);
    float fy = abs(fract(fragPx.y / 4.2 + stagger) - 0.5);
    float slotCap = smoothstep(0.49, 0.32, fy);
    vec3 stripes = vec3(
      smoothstep(0.75, 0.15, abs(phase - 0.5)),
      smoothstep(0.75, 0.15, abs(phase - 1.5)),
      smoothstep(0.75, 0.15, abs(phase - 2.5))
    );
    mask = stripes * slotCap * 1.52 + 0.38;
  }

  // Compensate mask average brightness without clipping peak white channels unevenly
  vec3 balanced = mask / 1.06;
  return mix(vec3(1.0), balanced, activeStrength);
}

void main() {
  // Sample two adjacent logical scanlines vertically so beam tails blend optically
  float scanPos = vUv.y * uScanlineCount;
  float lineCenter = floor(scanPos) + 0.5;
  float dist0 = scanPos - lineCenter;
  float dist1 = dist0 > 0.0 ? dist0 - 1.0 : dist0 + 1.0;

  float uvY0 = clamp(lineCenter / uScanlineCount, 0.0, 1.0);
  float uvY1 = clamp((lineCenter + (dist0 > 0.0 ? 1.0 : -1.0)) / uScanlineCount, 0.0, 1.0);

  vec3 col0 = max(texture(uSignal, vec2(vUv.x, uvY0)).rgb, vec3(0.0));
  vec3 col1 = max(texture(uSignal, vec2(vUv.x, uvY1)).rgb, vec3(0.0));

  float lum0 = dot(col0, vec3(0.2126, 0.7152, 0.0722));
  float lum1 = dot(col1, vec3(0.2126, 0.7152, 0.0722));

  // Soften mask strength only when zoomed very close? No, keep strong & crisp;
  // compensate interline gap gently so overall gray & white balance remain faithful
  float pxPerLine = uTargetSize.y / max(uScanlineCount, 1.0);
  float nyquistScan = smoothstep(1.35, 2.8, pxPerLine);
  float effStrength = uScanlineStrength * nyquistScan * (1.0 - uMoireReduction * 0.42);

  float w0 = evalScanlineBeam(dist0, lum0, effStrength);
  float w1 = evalScanlineBeam(dist1, lum1, effStrength);

  // Sample exact vertical coordinate so 480-line VGA bitmap text stays sharp
  // instead of being halved by 240-line vertical averaging, while keeping subtle scanlines
  vec3 colExact = max(texture(uSignal, vUv).rgb, vec3(0.0));
  float exactLum = dot(colExact, vec3(0.2126, 0.7152, 0.0722));
  float exactBeam = evalScanlineBeam(dist0, exactLum, effStrength * 0.78);
  vec3 crispBeamed = colExact * exactBeam;

  vec3 beamed = mix(crispBeamed, col0 * w0 + col1 * w1, 0.16);
  float normBoost = mix(1.0, 1.12, effStrength * 0.55);
  beamed *= normBoost;

  // Apply RGB phosphor mask driven by local pixel position in target buffer
  float outLum = dot(beamed, vec3(0.2126, 0.7152, 0.0722));
  vec3 mask = evalPhosphorMask(gl_FragCoord.xy, outLum);
  vec3 emitted = beamed * mask;

  // Gentle corner/edge electron gun falloff (subtle authentic CRT vignette)
  vec2 c = vUv * 2.0 - 1.0;
  float edgeVig = 1.0 - 0.11 * pow(max(dot(c * vec2(0.92, 0.90), c * vec2(0.92, 0.90)), 0.0), 1.8);
  emitted *= edgeVig * uExposure;

  fragColor = vec4(max(emitted, vec3(0.0)), 1.0);
}
`;

export const BLUR_SEPARABLE_FRAG = /* glsl */ `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uTexture;
uniform vec2 uDirection;    // (1/w, 0) or (0, 1/h)
uniform float uRadius;      // Blur spread multiplier
uniform int uBrightExtract; // 1 for first bloom threshold pass (gentle soft knee)

void main() {
  // 9-tap Gaussian weights (sigma ~ 2.6)
  float w0 = 0.2270270270;
  float w1 = 0.1945945946;
  float w2 = 0.1216216216;
  float w3 = 0.0540540541;
  float w4 = 0.0162162162;

  vec2 stepUv = uDirection * uRadius;

  vec3 sum = texture(uTexture, vUv).rgb * w0;
  sum += texture(uTexture, clamp(vUv + stepUv * 1.0, 0.0, 1.0)).rgb * w1;
  sum += texture(uTexture, clamp(vUv - stepUv * 1.0, 0.0, 1.0)).rgb * w1;
  sum += texture(uTexture, clamp(vUv + stepUv * 2.2, 0.0, 1.0)).rgb * w2;
  sum += texture(uTexture, clamp(vUv - stepUv * 2.2, 0.0, 1.0)).rgb * w2;
  sum += texture(uTexture, clamp(vUv + stepUv * 3.6, 0.0, 1.0)).rgb * w3;
  sum += texture(uTexture, clamp(vUv - stepUv * 3.6, 0.0, 1.0)).rgb * w3;
  sum += texture(uTexture, clamp(vUv + stepUv * 5.2, 0.0, 1.0)).rgb * w4;
  sum += texture(uTexture, clamp(vUv - stepUv * 5.2, 0.0, 1.0)).rgb * w4;

  if (uBrightExtract == 1) {
    // Keep full linear energy for bezel GI while preventing black-level noise scatter
    float lum = dot(sum, vec3(0.2126, 0.7152, 0.0722));
    sum *= smoothstep(0.004, 0.045, lum);
  }

  fragColor = vec4(max(sum, vec3(0.0)), 1.0);
}
`;

export const FINAL_COMPOSITE_FRAG = /* glsl */ `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uPhosphor;    // Full-res linear HDR scanlined phosphor emission
uniform sampler2D uBloom1;      // 1/2 res tight halation / bloom
uniform sampler2D uBloom2;      // 1/4 res inner bloom & close bezel reflection
uniform sampler2D uBloom3;      // 1/8 res mid bloom & diffuse bezel irradiance
uniform sampler2D uBloom4;      // 1/16 res wide screen irradiance

uniform vec2 uResolution;       // Output buffer pixels
uniform float uUnitsPerPixel;   // Isotropic canonical units per output pixel
uniform vec2 uViewCenter;       // Canonical camera center (0, outerCenterY) at zoom=1
uniform float uCamDist;         // Virtual camera Z distance
uniform float uZoom;            // Current zoom level
uniform float uCurvature;       // Glass & barrel curvature multiplier
uniform float uBloomStrength;
uniform float uHalationStrength;
uniform float uBezelLighting;
uniform float uBezelRoughness;
uniform float uGlassReflection;
uniform float uTime;

// Canonical CRT front-face constants synchronized with src/crt/geometry.ts
const float SCREEN_HALF_W = 1.3333333;
const float SCREEN_HALF_H = 1.0;

const float BEZEL_SIDE = 0.275;
const float BEZEL_TOP = 0.25;
const float BEZEL_BOTTOM = 0.325;

const float OUTER_LEFT   = -(SCREEN_HALF_W + BEZEL_SIDE);
const float OUTER_RIGHT  =  (SCREEN_HALF_W + BEZEL_SIDE);
const float OUTER_TOP    =  (SCREEN_HALF_H + BEZEL_TOP);
const float OUTER_BOTTOM = -(SCREEN_HALF_H + BEZEL_BOTTOM);

const vec2  OUTER_CENTER = vec2(0.0, (OUTER_TOP + OUTER_BOTTOM) * 0.5);
const vec2  OUTER_HALF   = vec2((OUTER_RIGHT - OUTER_LEFT) * 0.5, (OUTER_TOP - OUTER_BOTTOM) * 0.5);
const float OUTER_CORNER_R = 0.16;
const float OUTER_BEVEL_W  = 0.058;

const vec2  OPENING_HALF     = vec2(SCREEN_HALF_W + 0.115, SCREEN_HALF_H + 0.102);
const float OPENING_CORNER_R = 0.155;

const vec2  GLASS_HALF     = vec2(SCREEN_HALF_W + 0.008, SCREEN_HALF_H + 0.008);
const float GLASS_CORNER_R = 0.095;

const float RECESS_DEPTH      = 0.145;
const float GLASS_DOME_HEIGHT = 0.112;

float sdRoundBox(vec2 p, vec2 b, float r) {
  float rc = min(r, min(b.x, b.y));
  vec2 q = abs(p) - (b - rc);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - rc;
}

// Fast deterministic hash & value noise for subtle molded ABS grain and film dither
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float valueNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash12(i + vec2(0.0, 0.0)), hash12(i + vec2(1.0, 0.0)), u.x),
    mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

// Fine multi-octave ABS injection-mold pebble stipple (physical plastic micro-relief)
float plasticMicroGrain(vec2 p) {
  float g1 = valueNoise(p * 115.0);
  float g2 = valueNoise(p * 265.0 + vec2(17.3, 9.7));
  float g3 = valueNoise(p * 520.0 + vec2(4.1, 31.2));
  return g1 * 0.50 + g2 * 0.34 + g3 * 0.16;
}

// Smooth convex CRT glass elevation relative to the front bezel lip plane (Z=0)
float glassHeightAt(vec2 p) {
  vec2 n = p / GLASS_HALF;
  float r2 = dot(n * vec2(0.86, 0.86), n * vec2(0.86, 0.86)) + 0.16 * n.x * n.x * n.y * n.y;
  float dome = GLASS_DOME_HEIGHT * uCurvature * (1.0 - min(r2 * 0.65, 1.08));
  return -RECESS_DEPTH + 0.008 + dome;
}

// Continuous front-face heightfield Z(x, y):
// Front bezel flange sits near Z=0, outer rim rolls backward, inner chamfer slopes
// gracefully inward down to the rubber gasket seam, and curved glass domes back up.
float crtSurfaceHeight(vec2 p) {
  float dOuter = sdRoundBox(p - OUTER_CENTER, OUTER_HALF, OUTER_CORNER_R);
  float dOpen  = sdRoundBox(p, OPENING_HALF, OPENING_CORNER_R);
  float dGlass = sdRoundBox(p, GLASS_HALF, GLASS_CORNER_R);

  // Subtle industrial front-flange bow (gives vintage molded plastic curvature across the housing)
  vec2 opNorm = (p - OUTER_CENTER) / OUTER_HALF;
  float flangeCrown = 0.011 * (1.0 - min(dot(opNorm, opNorm) * 0.62, 1.0));

  // Outer perimeter bevel rolling smoothly backward into the darkness
  float outerT = clamp((-dOuter) / OUTER_BEVEL_W, 0.0, 1.0);
  float outerRoll = sqrt(max(outerT * (2.0 - outerT), 0.0));
  float zOuter = mix(-0.155, 0.0, outerRoll);

  // Ultra-subtle molded parting seam line near outer bezel edge (soft, no sharp chrome kink)
  float seamDist = abs(dOuter + 0.056);
  float seamGroove = -0.0028 * smoothstep(0.015, 0.001, seamDist);

  // Subtle recessed molding line along the lower chin flange
  float chinMask = smoothstep(-1.12, -1.17, p.y) * smoothstep(-1.25, -1.21, p.y)
                 * smoothstep(1.38, 1.20, abs(p.x));
  float chinRecess = -0.0018 * chinMask;

  // Continuous smooth rounded lip descending into the sloped inner chamfer recess
  // Zero abrupt ridge kink so light rolls smoothly across the molded ABS bezel!
  float lipRadius = 0.038;
  float totalSpan = max(dOpen - dGlass, 0.001) + lipRadius;
  float tFull = clamp((lipRadius - dOpen) / totalSpan, 0.0, 1.0); // 0 on flat flange -> 1 at glass gasket
  // Smooth ease-in roll from horizontal flange -> angled chamfer wall -> gasket seat
  float chamferCurve = tFull * tFull * (3.0 - 2.0 * tFull);
  float zBezel = mix(
    zOuter + flangeCrown + seamGroove + chinRecess,
    -RECESS_DEPTH - 0.003,
    chamferCurve
  );

  // Dark rubber gasket groove right at the perimeter where glass meets plastic bezel
  float gasketDip = -0.007 * exp(-pow((dGlass + 0.001) / 0.010, 2.0));

  // Blend smoothly into curved glass surface inside the gasket opening
  float zGlass = glassHeightAt(p);
  float glassMask = smoothstep(0.008, -0.010, dGlass);

  return mix(zBezel, zGlass, glassMask) + gasketDip * (1.0 - glassMask * 0.65);
}

// Compute analytic finite-difference normal of the CRT surface
vec3 crtSurfaceNormal(vec2 p, float eps) {
  float hL = crtSurfaceHeight(p - vec2(eps, 0.0));
  float hR = crtSurfaceHeight(p + vec2(eps, 0.0));
  float hD = crtSurfaceHeight(p - vec2(0.0, eps));
  float hU = crtSurfaceHeight(p + vec2(0.0, eps));
  return normalize(vec3(hL - hR, hD - hU, 2.0 * eps));
}

// Map canonical screen-plane point into distorted CRT texture UV
// Pre-compensates radial scale so the active 4:3 image fills the curved glass dome
// naturally right up to the rubber gasket with authentic mild barrel curvature!
vec2 screenPointToUv(vec2 p) {
  vec2 n = p / vec2(SCREEN_HALF_W, SCREEN_HALF_H);
  float r2 = dot(n, n);
  float k1 = 0.018 * uCurvature;
  float k2 = 0.005 * uCurvature;
  // Authentic mild CRT overscan so active raster seats cleanly into all 4 curved gasket corners
  float normScale = 1.0 / (1.0 + k1 * 1.95 + k2 * 3.3);
  vec2 nd = n * (1.0 + k1 * r2 + k2 * r2 * r2) * normScale;
  return nd * 0.5 + 0.5;
}

// Safe clamped screen emission lookup for bezel GI / specular reflection
vec3 sampleScreenIrradiance(vec2 uv, float lod) {
  // Smooth falloff beyond edges so reflections never smear hard border pixels infinitely
  vec2 clamped = clamp(uv, 0.002, 0.998);
  vec2 edgeDist = max(abs(uv - 0.5) - 0.5, vec2(0.0));
  float edgeFade = exp(-dot(edgeDist, edgeDist) * 28.0);

  vec3 b1 = texture(uBloom1, clamped).rgb;
  vec3 b2 = texture(uBloom2, clamped).rgb;
  vec3 b3 = texture(uBloom3, clamped).rgb;
  vec3 b4 = texture(uBloom4, clamped).rgb;

  vec3 col;
  if (lod < 1.0) {
    col = mix(b1, b2, lod);
  } else if (lod < 2.0) {
    col = mix(b2, b3, lod - 1.0);
  } else {
    col = mix(b3, b4, clamp(lod - 2.0, 0.0, 1.0));
  }
  return col * edgeFade;
}

// Evaluate physically plausible ACES filmic tone mapping keeping blacks deep
vec3 acesFilm(vec3 x) {
  const float a = 2.51;
  const float b = 0.03;
  const float c = 2.43;
  const float d = 0.59;
  const float e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

void main() {
  // Map fragment pixel into canonical front-face coordinate space (strict isotropic 4:3)
  vec2 fragPx = gl_FragCoord.xy - 0.5 * uResolution;
  vec2 targetXY = fragPx * uUnitsPerPixel + uViewCenter;

  // Virtual straight-on viewer camera looking at the CRT front face
  vec3 ro = vec3(uViewCenter.x, uViewCenter.y, uCamDist);
  vec3 rd = normalize(vec3(targetXY - uViewCenter, -uCamDist));

  // Quick bounding-box reject: outside CRT housing -> pure #000000 darkness
  float zTopPlane = 0.06;
  float tMin = (zTopPlane - ro.z) / rd.z;
  float tMax = (-0.20 - ro.z) / rd.z;
  vec2 approxP = ro.xy + rd.xy * ((0.0 - ro.z) / rd.z);
  float dRough = sdRoundBox(approxP - OUTER_CENTER, OUTER_HALF + vec2(0.06), OUTER_CORNER_R + 0.03);
  if (dRough > 0.08) {
    fragColor = vec4(0.0, 0.0, 0.0, 1.0);
    return;
  }

  // Ray-march single-valued front-face heightfield with exact binary bisection refinement
  float t = max(tMin, 0.0);
  float dt = (tMax - tMin) / 22.0;
  bool hit = false;
  float prevT = t;
  vec3 pHit = ro + rd * t;

  for (int i = 0; i < 22; i++) {
    vec3 p = ro + rd * t;
    float h = crtSurfaceHeight(p.xy);
    if (p.z <= h) {
      // Binary refine intersection for razor-crisp corners & gasket seams
      float lo = prevT;
      float hi = t;
      for (int j = 0; j < 7; j++) {
        float mid = 0.5 * (lo + hi);
        vec3 pm = ro + rd * mid;
        if (pm.z <= crtSurfaceHeight(pm.xy)) {
          hi = mid;
        } else {
          lo = mid;
        }
      }
      t = hi;
      pHit = ro + rd * t;
      hit = true;
      break;
    }
    prevT = t;
    t += dt;
  }

  if (!hit) {
    fragColor = vec4(0.0, 0.0, 0.0, 1.0);
    return;
  }

  float dOuter = sdRoundBox(pHit.xy - OUTER_CENTER, OUTER_HALF, OUTER_CORNER_R);
  // Anti-aliased outer silhouette edge dissolving cleanly into pitch black
  float outerAA = smoothstep(0.004, -0.003, dOuter);
  if (outerAA <= 0.001) {
    fragColor = vec4(0.0, 0.0, 0.0, 1.0);
    return;
  }

  float dOpen  = sdRoundBox(pHit.xy, OPENING_HALF, OPENING_CORNER_R);
  float dGlass = sdRoundBox(pHit.xy, GLASS_HALF, GLASS_CORNER_R);
  vec3 V = normalize(-rd);

  // Subtle ambient screen breathing (nearly imperceptible real CRT analog warmth)
  float powerBreath = 1.0 + 0.004 * sin(uTime * 1.7);

  // Decide between curved glass tube interior vs molded plastic bezel/gasket
  if (dGlass < -0.003) {
    // -------------------------------------------------------------------------
    // CURVED CRT GLASS TUBE
    // -------------------------------------------------------------------------
    vec3 N_glass = crtSurfaceNormal(pHit.xy, 0.0035);

    // Slight parallax refraction through thick curved leaded faceplate glass (IOR ~ 1.52)
    vec3 refrDir = refract(-V, N_glass, 1.0 / 1.52);
    float glassThickness = 0.022;
    vec2 phosphorXY = pHit.xy + refrDir.xy * glassThickness;

    vec2 screenUv = screenPointToUv(phosphorXY);

    // Crisp glass aperture mask matching the gasket seal tightly
    float edgeMaskX = smoothstep(0.0, 0.008, screenUv.x) * smoothstep(1.0, 0.992, screenUv.x);
    float edgeMaskY = smoothstep(0.0, 0.010, screenUv.y) * smoothstep(1.0, 0.990, screenUv.y);
    float bezelTubeMask = edgeMaskX * edgeMaskY;
    float gasketMask = smoothstep(-0.001, -0.014, dGlass);

    vec3 phosphor = vec3(0.0);
    vec3 halation = vec3(0.0);
    vec3 bloom = vec3(0.0);

    if (bezelTubeMask > 0.001) {
      vec2 clampedUv = clamp(screenUv, 0.0, 1.0);
      phosphor = texture(uPhosphor, clampedUv).rgb;

      // Red-shifted internal glass halation: tight scatter originating from bright phosphors
      vec3 b1 = texture(uBloom1, clampedUv).rgb;
      vec3 b2 = texture(uBloom2, clampedUv).rgb;
      vec3 b3 = texture(uBloom3, clampedUv).rgb;
      vec3 b4 = texture(uBloom4, clampedUv).rgb;

      // Subtle warm glass halation gated to bright highlights so small text stays crisp
      float b1Lum = dot(b1, vec3(0.2126, 0.7152, 0.0722));
      float b2Lum = dot(b2, vec3(0.2126, 0.7152, 0.0722));
      float halGate = smoothstep(0.14, 0.78, max(b1Lum, b2Lum));
      vec3 halationTint = vec3(1.16, 0.58, 0.32);
      halation = (b1 * 0.72 + b2 * 0.28) * halationTint * uHalationStrength * halGate;

      // Subtle optical bloom weighted toward bright phosphors (no full-screen milky veil)
      float pLum = dot(phosphor, vec3(0.2126, 0.7152, 0.0722));
      float bAvgLum = dot(b1 * 0.38 + b2 * 0.32 + b3 * 0.20 + b4 * 0.10, vec3(0.2126, 0.7152, 0.0722));
      float bloomGate = smoothstep(0.10, 0.72, bAvgLum);
      float contrastProtect = mix(1.0, 0.38, smoothstep(0.45, 1.0, pLum));
      bloom = (b1 * 0.34 + b2 * 0.34 + b3 * 0.20 + b4 * 0.12) * uBloomStrength * bloomGate * contrastProtect;
    }

    vec3 screenLinear = (phosphor + halation + bloom) * bezelTubeMask * gasketMask * powerBreath;

    // Subtle secondary internal glass faceplate reflection near curved outer edges
    float NdotV = max(dot(N_glass, V), 0.0);
    float fresnel = 0.04 + 0.96 * pow(1.0 - NdotV, 4.4);

    vec2 reflShiftUv = clamp(screenUv + (screenUv - 0.5) * -0.048, 0.002, 0.998);
    vec3 internalRefl = texture(uBloom2, reflShiftUv).rgb * vec3(0.90, 0.96, 1.0);
    screenLinear += internalRefl * fresnel * 0.13 * uGlassReflection * gasketMask;

    // Subtle dark smoked glass rim bounce grazing outer curved corners
    float cornerFactor = smoothstep(0.52, 1.28, length(pHit.xy / GLASS_HALF));
    vec2 nearEdgeUv = clamp(screenPointToUv(pHit.xy * 0.94), 0.01, 0.99);
    vec3 glassRimScatter = texture(uBloom3, nearEdgeUv).rgb * (0.02 + 0.04 * cornerFactor) * fresnel;
    screenLinear += glassRimScatter * uGlassReflection * gasketMask;

    // Soft glass edge shadow tucked tightly under the molded rubber gasket
    float innerShadow = mix(0.45, 1.0, smoothstep(-0.002, -0.028, dGlass));
    screenLinear *= innerShadow;

    // Tiny physical phosphor coating base darkness (virtually black when screen is off)
    vec3 glassBase = vec3(0.0005, 0.0007, 0.0008) * (1.0 - smoothstep(0.0, 0.5, length(screenLinear)));
    // Modulate glass base only by nearby screen bounce so pure black stays truly black
    vec3 totalScreenLum = texture(uBloom4, vec2(0.5, 0.5)).rgb;
    screenLinear += glassBase * clamp(dot(totalScreenLum, vec3(0.3, 0.5, 0.2)) * 2.5, 0.0, 1.0);

    // Subtle anti-dither grain to guarantee zero banding in smooth dark/grayscale gradients
    float dither = (hash12(gl_FragCoord.xy + fract(uTime) * 17.0) - 0.5) / 255.0;
    vec3 mapped = acesFilm(screenLinear);
    vec3 srgb = pow(max(mapped, vec3(0.0)), vec3(1.0 / 2.2)) + dither;
    fragColor = vec4(clamp(srgb, 0.0, 1.0), 1.0);
    return;
  }

  // ---------------------------------------------------------------------------
  // MOLDED ABS PLASTIC BEZEL & RUBBER GASKET SEAL
  // ---------------------------------------------------------------------------
  vec3 N_geom = crtSurfaceNormal(pHit.xy, 0.004);

  // Differentiate surface finish zones:
  // - Rubber gasket near dGlass = 0 (ultra matte dark rubber)
  // - Sloped inner chamfer wall (satin die-polished plastic that catches vivid reflections)
  // - Front flange (subtle pebble-stippled injection-molded ABS)
  float gasketZone = smoothstep(0.016, 0.001, dGlass);
  float innerWallZone = smoothstep(0.012, -0.006, dOpen) * (1.0 - gasketZone);
  float outerBevelZone = smoothstep(-OUTER_BEVEL_W * 1.15, -OUTER_BEVEL_W * 0.2, dOuter);

  // Procedural micro-stipple plastic normal perturbation (attenuated slightly on inner chamfer)
  float g0 = plasticMicroGrain(pHit.xy);
  float gX = plasticMicroGrain(pHit.xy + vec2(0.0022, 0.0));
  float gY = plasticMicroGrain(pHit.xy + vec2(0.0, 0.0022));
  float grainAmp = mix(0.014, 0.006, innerWallZone) * (1.0 - gasketZone * 0.4);
  vec3 N_grain = vec3((g0 - gX) / 0.0022, (g0 - gY) / 0.0022, 0.0) * grainAmp * 0.018;
  vec3 N = normalize(N_geom + N_grain);

  // Calibrated molded vintage charcoal ABS albedo (disappears in darkness, responds richly to screen light)
  float grainAlbedoMod = mix(0.92, 1.08, g0);
  vec3 absAlbedo = vec3(0.095, 0.093, 0.089) * grainAlbedoMod;
  absAlbedo = mix(absAlbedo, vec3(0.076, 0.074, 0.072) * grainAlbedoMod, innerWallZone * 0.50);
  absAlbedo = mix(absAlbedo, vec3(0.016, 0.016, 0.017), gasketZone);

  // Spatially varying satin-matte ABS roughness (smooth realistic gradient across lip & chamfer)
  float roughness = uBezelRoughness * mix(0.96, 1.12, g0);
  roughness = mix(roughness, uBezelRoughness * 0.72, innerWallZone);
  roughness = mix(roughness, 0.88, gasketZone);
  roughness = clamp(roughness, 0.34, 0.94);

  // Ambient cavity occlusion (soft contact darkening at gasket & outer seam)
  float seamAO = 1.0 - 0.42 * smoothstep(0.015, 0.001, abs(dOuter + 0.056));
  float cornerAO = mix(0.78, 1.0, smoothstep(0.0, 0.055, dGlass));
  float innerCornerFactor = clamp(dOpen < 0.0 ? 1.0 - min(length(max(abs(pHit.xy) - (GLASS_HALF - GLASS_CORNER_R), 0.0)) / 0.22, 1.0) : 1.0, 0.72, 1.0);
  float cavityAO = seamAO * cornerAO * innerCornerFactor;

  // ---------------------------------------------------------------------------
  // REAL-TIME SPATIALLY DEPENDENT SCREEN-TO-BEZEL LIGHT TRANSPORT
  // ---------------------------------------------------------------------------
  vec2 nearScreenXY = clamp(pHit.xy, vec2(-SCREEN_HALF_W, -SCREEN_HALF_H), vec2(SCREEN_HALF_W, SCREEN_HALF_H));
  vec2 edgeInsetDir = normalize(vec2(0.0) - nearScreenXY + vec2(0.0001));
  vec2 sampleAnchorXY = nearScreenXY + edgeInsetDir * 0.055;

  // Integrate area-light diffuse illumination from spatially weighted screen patches
  vec3 diffuseIrr = vec3(0.0);

  vec2 offsets[6];
  offsets[0] = vec2(0.0, 0.0);
  offsets[1] = edgeInsetDir * 0.26;
  offsets[2] = edgeInsetDir * 0.58;
  offsets[3] = vec2(edgeInsetDir.y, -edgeInsetDir.x) * 0.38 + edgeInsetDir * 0.22;
  offsets[4] = vec2(-edgeInsetDir.y, edgeInsetDir.x) * 0.38 + edgeInsetDir * 0.22;
  offsets[5] = vec2(0.0) - nearScreenXY;

  float weights[6];
  weights[0] = 0.44;
  weights[1] = 0.22;
  weights[2] = 0.14;
  weights[3] = 0.08;
  weights[4] = 0.08;
  weights[5] = 0.08;

  for (int i = 0; i < 6; i++) {
    vec2 spXY = clamp(
      sampleAnchorXY + offsets[i] * (i == 5 ? 0.85 : 1.0),
      vec2(-SCREEN_HALF_W + 0.03, -SCREEN_HALF_H + 0.03),
      vec2(SCREEN_HALF_W - 0.03, SCREEN_HALF_H - 0.03)
    );
    float spZ = glassHeightAt(spXY);
    vec3 Lvec = vec3(spXY, spZ) - pHit;
    float dist = max(length(Lvec), 0.05);
    vec3 L = Lvec / dist;
    vec3 N_screen = normalize(vec3(-spXY.x * 0.16, -spXY.y * 0.16, 1.0));

    float NdotL = max(dot(N, L), 0.0);
    // Gentle forward wrap light illuminating the outer molded plastic flange naturally
    float lipWrap = max(dot(N, L) + 0.22, 0.0) * (1.0 - innerWallZone) * 0.55;
    float emitterCos = max(dot(N_screen, -L), 0.10);

    float falloff = 1.0 / (0.068 + dist * dist * 1.95);
    vec2 sUv = screenPointToUv(spXY);
    float sampleLod = i == 0 ? 1.4 : (i < 3 ? 2.2 : 3.0);
    vec3 rad = sampleScreenIrradiance(sUv, sampleLod);

    diffuseIrr += rad * (NdotL * 0.90 + lipWrap) * emitterCos * falloff * weights[i];
  }

  float distFromOpen = max(dOpen, 0.0);
  float flangeGlowMask = exp(-distFromOpen * 6.5) * (1.0 - outerBevelZone * 0.45);
  vec3 edgeLipRad = sampleScreenIrradiance(screenPointToUv(sampleAnchorXY), 2.1);
  vec3 flangeBounce = edgeLipRad * flangeGlowMask * 0.065 * (1.0 - innerWallZone * 0.65);

  float outerFalloff = mix(1.0, 0.28, outerBevelZone);
  vec3 diffuseLit = absAlbedo * (diffuseIrr * 2.05 + flangeBounce * 1.75) * outerFalloff;

  // 2) Soft satin glossy screen reflections across the sloped inner plastic chamfer
  vec3 R = reflect(-V, N);
  float reflZPlane = glassHeightAt(nearScreenXY) + 0.025;
  float denom = min(R.z, -0.06);
  float tRefl = (reflZPlane - pHit.z) / denom;
  vec3 specLit = vec3(0.0);

  if (tRefl > 0.0 && tRefl < 3.0) {
    vec2 hitScreenXY = pHit.xy + R.xy * tRefl;
    vec2 reflUv = screenPointToUv(hitScreenXY);
    float reflLod = clamp(roughness * 3.4 + tRefl * 0.9, 1.0, 3.0);
    vec3 reflRad = sampleScreenIrradiance(reflUv, reflLod);

    float NdotV = max(dot(N, V), 0.0);
    // Satin molded ABS plastic Schlick Fresnel (F0 = 0.036)
    float fresnelP = 0.036 + 0.964 * pow(1.0 - NdotV, 5.0);
    float gloss = pow(1.0 - roughness, 1.45);
    float distAtten = 1.0 / (0.18 + tRefl * tRefl * 2.1);
    specLit += reflRad * fresnelP * (0.24 + gloss * 1.15) * distAtten * innerWallZone * 1.65;
  }

  // Broad subtle satin sheen driven purely by surface normal & screen light (no painted lip ring)
  vec3 rimL = normalize(vec3(sampleAnchorXY, glassHeightAt(sampleAnchorXY)) - pHit);
  vec3 H = normalize(rimL + V);
  float NdotH = max(dot(N, H), 0.0);
  float shininess = mix(6.0, 18.0, pow(1.0 - roughness, 1.2));
  float rimSpec = pow(NdotH, shininess) * max(dot(N, rimL), 0.0);
  float rimFalloff = 1.0 / (0.12 + pow(length(pHit.xy - sampleAnchorXY), 2.0) * 4.8);
  specLit += edgeLipRad * rimSpec * rimFalloff * (0.14 + 0.72 * innerWallZone) * 0.24;

  // Subtle molded outer seam & surface micro-grain light response
  vec3 avgScreen = texture(uBloom4, vec2(0.5, 0.5)).rgb;
  float edgeGlint = smoothstep(0.018, 0.002, abs(dOuter + 0.056)) * 0.022;
  specLit += avgScreen * edgeGlint * (0.3 + 0.7 * g0);

  // Subtle front-face wrap sheen so pebble-textured ABS reads cleanly next to bright images
  float broadWrap = exp(-distFromOpen * 3.2);
  vec3 broadSheen = sampleScreenIrradiance(screenPointToUv(sampleAnchorXY), 3.0)
                  * broadWrap * 0.024 * (1.0 - outerBevelZone * 0.80) * (0.55 + 0.45 * g0);

  vec3 bezelLinear = (diffuseLit + specLit + broadSheen) * cavityAO * uBezelLighting * powerBreath;

  float silhouetteFade = smoothstep(-0.002, 0.045, -dOuter);
  bezelLinear *= mix(0.24, 1.0, silhouetteFade);

  // Gentle optical bloom spillover across the dark gasket edge (compensated for tighter on-glass bloom)
  vec2 spillUv = screenPointToUv(nearScreenXY);
  float spillDist = max(dGlass, 0.0);
  float spillMask = exp(-spillDist * 16.5) * 0.26;
  vec3 spillGlow = sampleScreenIrradiance(spillUv, 2.0) * spillMask * (uBloomStrength * 1.55 + uHalationStrength * 0.65);
  bezelLinear += spillGlow * powerBreath;

  // Film tone map, sRGB encode, tiny anti-banding dither
  float dither = (hash12(gl_FragCoord.xy + fract(uTime) * 19.0) - 0.5) / 255.0;
  vec3 mapped = acesFilm(bezelLinear);
  vec3 srgb = pow(max(mapped, vec3(0.0)), vec3(1.0 / 2.2)) + dither;
  srgb *= outerAA;

  fragColor = vec4(clamp(srgb, 0.0, 1.0), 1.0);
}
`;
