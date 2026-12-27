export type PhosphorMaskType = 'aperture' | 'shadow' | 'slot';

export type TestPatternId =
  | 'pixelart'
  | 'smpte'
  | 'geometry'
  | 'text'
  | 'lines'
  | 'checker'
  | 'grayscale'
  | 'white'
  | 'red'
  | 'green'
  | 'blue'
  | 'black';

export interface CRTConfig {
  /** Scanline darkness / beam focus strength (0..1.5, default ~0.82). */
  scanlineStrength: number;
  /** Logical phosphor scanline count (classic 240p tube feel). */
  scanlineCount: number;
  /** RGB phosphor mask type. */
  maskType: PhosphorMaskType;
  /** RGB phosphor mask visibility strength (0..1). */
  maskStrength: number;
  /** Subtle glass & image barrel curvature (0..1.5, default 1.0). */
  curvature: number;
  /** Optical wide phosphor bloom strength. */
  bloomStrength: number;
  /** Red-shifted internal glass halation strength. */
  halationStrength: number;
  /** Subtle analog horizontal beam softness / ringing amount. */
  horizontalSoftness: number;
  /** Subtle phosphor decay persistence factor (0..0.9). */
  persistence: number;
  /** Bezel diffuse bounce & specular reflection gain from screen. */
  bezelLighting: number;
  /** Molded plastic bezel base roughness multiplier. */
  bezelRoughness: number;
  /** Glass Fresnel / internal reflection intensity. */
  glassReflection: number;
  /** Subtle outer corner convergence offset in logical pixels. */
  convergenceError: number;
  /** Optional inspection zoom factor (1.0 = full CRT front face). */
  zoom: number;
  /** Normalized pan offset when zoomed in (-1..1). */
  panX: number;
  panY: number;
  /** Exposure gain before filmic tonemap. */
  exposure: number;
  /** Subtle phosphor CRT gamma. */
  gamma: number;
  /** Calibrated OSD black-level offset in linear space (-0.15..0.15). */
  brightnessOffset: number;
  /** Calibrated OSD contrast multiplier (0.5..1.8). */
  contrastGain: number;
  /** Combined OSD color temperature + user RGB gain. */
  rgbGain: [number, number, number];
  /** OSD color saturation multiplier (0..1.85). */
  saturation: number;
  /** OSD analog sharpness control (0..1). */
  sharpness: number;
  /** OSD moire reduction softening scanline/mask interference (0..1). */
  moireReduction: number;
  /** OSD horizontal & vertical raster position offset. */
  rasterOffset: [number, number];
  /** OSD horizontal & vertical raster scale multipliers. */
  rasterScale: [number, number];
  /** OSD pincushion / barrel adjustment (-0.22..0.22). */
  pincushion: number;
  /** OSD horizontal trapezoid adjustment (-0.24..0.24). */
  hTrapezoid: number;
  /** OSD vertical trapezoid adjustment (-0.24..0.24). */
  vTrapezoid: number;
  /** OSD horizontal parallelogram adjustment (-0.22..0.22). */
  hParallelogram: number;
  /** OSD raster tilt rotation in radians (-0.18..0.18). */
  rotationRad: number;
}

export const DEFAULT_CRT_CONFIG: CRTConfig = {
  scanlineStrength: 0.56,
  scanlineCount: 240,
  maskType: 'aperture',
  maskStrength: 0.52,
  curvature: 1.0,
  bloomStrength: 0.065,
  halationStrength: 0.055,
  horizontalSoftness: 0.18,
  persistence: 0.22,
  bezelLighting: 1.15,
  bezelRoughness: 0.52,
  glassReflection: 0.65,
  convergenceError: 0.10,
  zoom: 1.0,
  panX: 0.0,
  panY: 0.0,
  exposure: 0.93,
  gamma: 2.35,
  brightnessOffset: 0.0,
  contrastGain: 1.0,
  rgbGain: [1.0, 1.0, 1.0],
  saturation: 1.0,
  sharpness: 0.5,
  moireReduction: 0.2,
  rasterOffset: [0.0, 0.0],
  rasterScale: [1.0, 1.0],
  pincushion: 0.0,
  hTrapezoid: 0.0,
  vTrapezoid: 0.0,
  hParallelogram: 0.0,
  rotationRad: 0.0,
};

export interface TestPatternInfo {
  id: TestPatternId;
  key: string;
  label: string;
  description: string;
  animatedByDefault?: boolean;
}

export interface CRTEngineStats {
  width: number;
  height: number;
  dpr: number;
  isSoftwareGl: boolean;
  floatBuffers: boolean;
  sourceWidth: number;
  sourceHeight: number;
  patternId: TestPatternId;
  maskType: PhosphorMaskType;
  zoom: number;
  frameCount: number;
}

export interface CRTViewportHandle {
  setPattern: (id: TestPatternId) => void;
  getPattern: () => TestPatternId;
  setConfig: (partial: Partial<CRTConfig>) => void;
  getConfig: () => CRTConfig;
  setAnimated: (animated: boolean) => void;
  triggerDegauss: () => void;
  getStats: () => CRTEngineStats | null;
  listPatterns: () => TestPatternInfo[];
  toggleOSD: () => void;
  openOSDCategory: (categoryId: string, enterPanel?: boolean) => void;
  getOSDState: () => unknown;
  setOSDTimeoutEnabled: (enabled: boolean) => void;
  setMode: (mode: 'launcher' | 'pattern' | 'aquarium' | 'mu-ascii') => void;
  getMode: () => 'launcher' | 'pattern' | 'aquarium' | 'mu-ascii';
  setLauncherScreen: (screen: string) => void;
  setLauncherTheme: (theme: string) => void;
  skipBoot: () => void;
  getLauncherState: () => unknown;
  openAquariumPanel: (panel: string) => void;
  getAquariumState: () => unknown;
  openMuPanel: (panel: string) => void;
  getMuState: () => unknown;
}
