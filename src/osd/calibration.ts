import type {
  ColorTempPreset,
  DisplayInfo,
  NumericSettingKey,
  NumericSettingSpec,
  OSDCategorySpec,
  OSDSettings,
} from './types';

export const OSD_STORAGE_KEY = 'crt-osd-calibration-v1';

export const DEFAULT_OSD_SETTINGS: OSDSettings = {
  brightness: 50,
  contrast: 50,
  red: 50,
  green: 50,
  blue: 50,
  colorTemp: '6500K',
  hPos: 50,
  vPos: 50,
  hSize: 50,
  vSize: 50,
  pincushion: 50,
  hTrapezoid: 50,
  vTrapezoid: 50,
  hParallelogram: 50,
  rotation: 50,
  sharpness: 50,
  saturation: 50,
  gamma: 50,
  moireReduction: 20,
};

export const COLOR_TEMP_PRESETS: readonly ColorTempPreset[] = [
  '9300K',
  '6500K',
  '5000K',
  'USER',
];

export const OSD_CATEGORIES: readonly OSDCategorySpec[] = [
  { id: 'brightness', label: 'BRIGHTNESS', shortLabel: 'BRI', row: 0 },
  { id: 'contrast', label: 'CONTRAST', shortLabel: 'CON', row: 0 },
  { id: 'color', label: 'COLOR RGB', shortLabel: 'RGB', row: 0 },
  { id: 'colorTemp', label: 'COLOR TEMP', shortLabel: 'K°', row: 0 },
  { id: 'hPos', label: 'H-POSITION', shortLabel: 'H-POS', row: 0 },
  { id: 'vPos', label: 'V-POSITION', shortLabel: 'V-POS', row: 0 },
  { id: 'hSize', label: 'H-SIZE', shortLabel: 'H-SIZ', row: 0 },
  { id: 'vSize', label: 'V-SIZE', shortLabel: 'V-SIZ', row: 1 },
  { id: 'geometry', label: 'GEOMETRY', shortLabel: 'GEOM', row: 1 },
  { id: 'image', label: 'IMAGE ADJ', shortLabel: 'IMG', row: 1 },
  { id: 'info', label: 'DISPLAY INFO', shortLabel: 'INFO', row: 1 },
  { id: 'reset', label: 'RECALL RESET', shortLabel: 'RST', row: 1 },
  { id: 'exit', label: 'EXIT MENU', shortLabel: 'EXIT', row: 1 },
];

export const SETTING_SPECS: Record<NumericSettingKey, NumericSettingSpec> = {
  brightness: { key: 'brightness', label: 'BRIGHTNESS', shortLabel: 'BRI', min: 0, max: 100, step: 2, defaultValue: 50, tint: 'white' },
  contrast: { key: 'contrast', label: 'CONTRAST', shortLabel: 'CON', min: 0, max: 100, step: 2, defaultValue: 50, tint: 'white' },
  red: { key: 'red', label: 'RED GAIN', shortLabel: 'R', min: 0, max: 100, step: 2, defaultValue: 50, tint: 'red' },
  green: { key: 'green', label: 'GREEN GAIN', shortLabel: 'G', min: 0, max: 100, step: 2, defaultValue: 50, tint: 'green' },
  blue: { key: 'blue', label: 'BLUE GAIN', shortLabel: 'B', min: 0, max: 100, step: 2, defaultValue: 50, tint: 'blue' },
  hPos: { key: 'hPos', label: 'H-POSITION', shortLabel: 'H-POS', min: 0, max: 100, step: 2, defaultValue: 50, bipolar: true, tint: 'cyan' },
  vPos: { key: 'vPos', label: 'V-POSITION', shortLabel: 'V-POS', min: 0, max: 100, step: 2, defaultValue: 50, bipolar: true, tint: 'cyan' },
  hSize: { key: 'hSize', label: 'H-SIZE', shortLabel: 'H-SIZ', min: 0, max: 100, step: 2, defaultValue: 50, bipolar: true, tint: 'cyan' },
  vSize: { key: 'vSize', label: 'V-SIZE', shortLabel: 'V-SIZ', min: 0, max: 100, step: 2, defaultValue: 50, bipolar: true, tint: 'cyan' },
  pincushion: { key: 'pincushion', label: 'PINCUSHION', shortLabel: 'PIN', min: 0, max: 100, step: 2, defaultValue: 50, bipolar: true, tint: 'cyan' },
  hTrapezoid: { key: 'hTrapezoid', label: 'H-TRAPEZOID', shortLabel: 'H-TRP', min: 0, max: 100, step: 2, defaultValue: 50, bipolar: true, tint: 'cyan' },
  vTrapezoid: { key: 'vTrapezoid', label: 'V-TRAPEZOID', shortLabel: 'V-TRP', min: 0, max: 100, step: 2, defaultValue: 50, bipolar: true, tint: 'cyan' },
  hParallelogram: { key: 'hParallelogram', label: 'PARALLELOGRM', shortLabel: 'PARA', min: 0, max: 100, step: 2, defaultValue: 50, bipolar: true, tint: 'cyan' },
  rotation: { key: 'rotation', label: 'ROTATION', shortLabel: 'ROT', min: 0, max: 100, step: 2, defaultValue: 50, bipolar: true, tint: 'cyan' },
  sharpness: { key: 'sharpness', label: 'SHARPNESS', shortLabel: 'SHARP', min: 0, max: 100, step: 2, defaultValue: 50, tint: 'white' },
  saturation: { key: 'saturation', label: 'SATURATION', shortLabel: 'SAT', min: 0, max: 100, step: 2, defaultValue: 50, tint: 'white' },
  gamma: { key: 'gamma', label: 'GAMMA', shortLabel: 'GAMMA', min: 0, max: 100, step: 2, defaultValue: 50, tint: 'white' },
  moireReduction: { key: 'moireReduction', label: 'MOIRE RED.', shortLabel: 'MOIRE', min: 0, max: 100, step: 5, defaultValue: 20, tint: 'white' },
};

export function clampSetting(key: NumericSettingKey, value: number): number {
  const spec = SETTING_SPECS[key];
  const rounded = Math.round(value);
  return Math.max(spec.min, Math.min(spec.max, rounded));
}

export function sanitizeOSDSettings(input: unknown): OSDSettings {
  const out: OSDSettings = { ...DEFAULT_OSD_SETTINGS };
  if (!input || typeof input !== 'object') {
    return out;
  }
  const rec = input as Record<string, unknown>;
  for (const key of Object.keys(SETTING_SPECS) as NumericSettingKey[]) {
    const val = rec[key];
    if (typeof val === 'number' && Number.isFinite(val)) {
      out[key] = clampSetting(key, val);
    }
  }
  if (
    rec.colorTemp === '9300K' ||
    rec.colorTemp === '6500K' ||
    rec.colorTemp === '5000K' ||
    rec.colorTemp === 'USER'
  ) {
    out.colorTemp = rec.colorTemp;
  }
  return out;
}

export function loadOSDSettings(): OSDSettings {
  try {
    const raw = window.localStorage.getItem(OSD_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_OSD_SETTINGS };
    return sanitizeOSDSettings(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_OSD_SETTINGS };
  }
}

export function saveOSDSettings(settings: OSDSettings): void {
  try {
    window.localStorage.setItem(OSD_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

/** White-balance RGB multipliers calibrated to real CRT phosphor Kelvin presets. */
export function getColorTempMultipliers(
  settings: OSDSettings
): [number, number, number] {
  let base: [number, number, number];
  switch (settings.colorTemp) {
    case '9300K':
      // Classic bright Japanese CRT broadcast blue-white
      base = [0.89, 0.96, 1.14];
      break;
    case '5000K':
      // Warm tungsten / paper D50 white
      base = [1.11, 0.99, 0.80];
      break;
    case 'USER':
    case '6500K':
    default:
      base = [1.0, 1.0, 1.0];
      break;
  }

  // Individual RGB gains (50 => 1.0x, 0 => 0.25x, 100 => 1.45x)
  const mapGain = (v: number) =>
    v <= 50 ? 0.25 + (v / 50) * 0.75 : 1.0 + ((v - 50) / 50) * 0.45;

  return [
    base[0] * mapGain(settings.red),
    base[1] * mapGain(settings.green),
    base[2] * mapGain(settings.blue),
  ];
}

/** Converts normalized [0..100] OSD values into shader-ready calibrated uniforms. */
export interface CalibratedShaderUniforms {
  /** Pedestal black-level offset in linear signal space. */
  brightnessOffset: number;
  /** Linear contrast multiplier around mid-gray. */
  contrastGain: number;
  /** Combined color temperature + user RGB gain. */
  rgbGain: [number, number, number];
  /** Color saturation multiplier (0 = monochrome, 1 = normal, 1.8 = vivid). */
  saturation: number;
  /** Analog horizontal beam sharpness factor. */
  sharpness: number;
  /** Effective CRT tube gamma (1.8 .. 2.9, default 2.35). */
  gamma: number;
  /** Moire reduction blend applied to scanline/mask frequency (0..1). */
  moireReduction: number;
  /** Normalized raster pan offsets (-0.28..0.28). */
  rasterOffset: [number, number];
  /** Raster scale multipliers (0.68..1.28). */
  rasterScale: [number, number];
  /** Pincushion/barrel coefficient (-0.22..0.22). */
  pincushion: number;
  /** Horizontal trapezoid keystone (-0.24..0.24). */
  hTrapezoid: number;
  /** Vertical trapezoid keystone (-0.24..0.24). */
  vTrapezoid: number;
  /** Horizontal parallelogram skew (-0.22..0.22). */
  hParallelogram: number;
  /** Raster rotation in radians (-0.18..0.18). */
  rotationRad: number;
}

export function computeCalibratedUniforms(
  settings: OSDSettings
): CalibratedShaderUniforms {
  const bNorm = (settings.brightness - 50) / 50; // -1..1
  const cNorm = (settings.contrast - 50) / 50;   // -1..1
  const satNorm = settings.saturation / 50;      // 0..2
  const gamma = 2.35 + ((50 - settings.gamma) / 50) * 0.55; // lower slider => darker gamma? standard CRT: higher setting lifts midtones

  return {
    brightnessOffset: bNorm * 0.14,
    contrastGain: Math.pow(1.65, cNorm),
    rgbGain: getColorTempMultipliers(settings),
    saturation: Math.max(0, Math.min(1.85, satNorm <= 1 ? satNorm : 1 + (satNorm - 1) * 0.85)),
    sharpness: settings.sharpness / 100,
    gamma: Math.max(1.75, Math.min(2.95, gamma)),
    moireReduction: settings.moireReduction / 100,
    rasterOffset: [
      ((settings.hPos - 50) / 50) * 0.28,
      ((settings.vPos - 50) / 50) * 0.24,
    ],
    rasterScale: [
      0.72 + (settings.hSize / 50) * 0.28,
      0.72 + (settings.vSize / 50) * 0.28,
    ],
    pincushion: ((settings.pincushion - 50) / 50) * 0.22,
    hTrapezoid: ((settings.hTrapezoid - 50) / 50) * 0.24,
    vTrapezoid: ((settings.vTrapezoid - 50) / 50) * 0.24,
    hParallelogram: ((settings.hParallelogram - 50) / 50) * 0.22,
    rotationRad: ((settings.rotation - 50) / 50) * 0.18,
  };
}

/**
 * Deterministic CRT timing readout derived strictly from the active raster parameters.
 * Uses authentic blanking overhead (~8.5% vertical blanking at 60 Hz).
 */
export function computeDisplayInfo(
  sourceWidth: number,
  sourceHeight: number,
  scanlineCount: number,
  settings: OSDSettings,
  maskType: 'aperture' | 'shadow' | 'slot'
): DisplayInfo {
  const verticalHz = 60.0;
  // Use standard NTSC/VGA vertical total lines for realistic CRT horizontal frequency
  const activeLines = scanlineCount <= 260 ? 240 : 480;
  const totalLines = activeLines === 240 ? 262.5 : 525.0;
  const hFreqKHz = (totalLines * verticalHz) / 1000;

  const maskLabel =
    maskType === 'aperture'
      ? 'RGB APERTURE'
      : maskType === 'shadow'
        ? 'RGB DELTA'
        : 'RGB SLOT';

  const tempLabel =
    settings.colorTemp === 'USER'
      ? `USER ${settings.red}/${settings.green}/${settings.blue}`
      : settings.colorTemp;

  return {
    resolution: `${sourceWidth} X ${sourceHeight} @ 4:3`,
    horizontalFreq: `${hFreqKHz.toFixed(1)} KHZ`,
    verticalFreq: `${verticalHz.toFixed(1)} HZ`,
    colorMode: `24-BIT ${maskLabel}`,
    colorTemp: tempLabel,
    signalStandard: activeLines === 240 ? '240P ANALOG RGB' : '480P VGA RGB',
  };
}

export function isGeometryModified(settings: OSDSettings): boolean {
  return (
    settings.hPos !== 50 ||
    settings.vPos !== 50 ||
    settings.hSize !== 50 ||
    settings.vSize !== 50 ||
    settings.pincushion !== 50 ||
    settings.hTrapezoid !== 50 ||
    settings.vTrapezoid !== 50 ||
    settings.hParallelogram !== 50 ||
    settings.rotation !== 50
  );
}
