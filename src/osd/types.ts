export type OSDCategoryId =
  | 'brightness'
  | 'contrast'
  | 'color'
  | 'colorTemp'
  | 'hPos'
  | 'vPos'
  | 'hSize'
  | 'vSize'
  | 'geometry'
  | 'image'
  | 'info'
  | 'reset'
  | 'exit';

export type ColorTempPreset = '9300K' | '6500K' | '5000K' | 'USER';

export interface OSDSettings {
  /** Black-level / shadow visibility (0..100, neutral 50). */
  brightness: number;
  /** Luminance range / gain (0..100, neutral 50). */
  contrast: number;
  /** Individual RGB user gains (0..100, neutral 50). */
  red: number;
  green: number;
  blue: number;
  /** White-balance color temperature preset. */
  colorTemp: ColorTempPreset;
  /** Horizontal raster position (0..100, center 50). */
  hPos: number;
  /** Vertical raster position (0..100, center 50). */
  vPos: number;
  /** Horizontal raster size (0..100, normal 50). */
  hSize: number;
  /** Vertical raster size (0..100, normal 50). */
  vSize: number;
  /** Geometry: pincushion / barrel (0..100, neutral 50). */
  pincushion: number;
  /** Geometry: horizontal trapezoid (0..100, neutral 50). */
  hTrapezoid: number;
  /** Geometry: vertical trapezoid (0..100, neutral 50). */
  vTrapezoid: number;
  /** Geometry: horizontal parallelogram (0..100, neutral 50). */
  hParallelogram: number;
  /** Geometry: raster tilt/rotation (0..100, neutral 50). */
  rotation: number;
  /** Image adjustment: sharpness (0..100, default 50). */
  sharpness: number;
  /** Image adjustment: color saturation (0..100, default 50). */
  saturation: number;
  /** Image adjustment: CRT gamma offset (0..100, default 50 => 2.35). */
  gamma: number;
  /** Image adjustment: moire reduction (0..100, default 20). */
  moireReduction: number;
}

export type NumericSettingKey = Exclude<keyof OSDSettings, 'colorTemp'>;

export interface NumericSettingSpec {
  key: NumericSettingKey;
  label: string;
  shortLabel: string;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
  bipolar?: boolean;
  tint?: 'red' | 'green' | 'blue' | 'cyan' | 'white';
}

export interface OSDCategorySpec {
  id: OSDCategoryId;
  label: string;
  shortLabel: string;
  row: 0 | 1;
}

export type OSDFocusMode = 'category' | 'panel';

export interface OSDState {
  isOpen: boolean;
  selectedCategoryIndex: number;
  focusMode: OSDFocusMode;
  selectedRowIndex: number;
  /** When on Reset panel: 0 = CANCEL, 1 = RESET. */
  resetConfirmIndex: 0 | 1;
  /** Monotonic timestamp of last user interaction (ms). */
  lastActivityMs: number;
  /** Monotonic timestamp when OSD was opened (ms) for brief authentic reveal. */
  openedAtMs: number;
  /** Current calibrated monitor settings. */
  settings: OSDSettings;
  /** Briefly flash active value or feedback message in green footer bar. */
  feedback: string | null;
  feedbackUntilMs: number;
}

export interface DisplayInfo {
  resolution: string;
  horizontalFreq: string;
  verticalFreq: string;
  colorMode: string;
  colorTemp: string;
  signalStandard: string;
}

export type OSDAction =
  | { type: 'TOGGLE_OPEN'; nowMs: number }
  | { type: 'OPEN'; nowMs: number }
  | { type: 'CLOSE'; nowMs: number }
  | { type: 'SELECT_CATEGORY'; categoryId: OSDCategoryId; enterPanel?: boolean; nowMs: number }
  | { type: 'NAV_LEFT'; nowMs: number }
  | { type: 'NAV_RIGHT'; nowMs: number }
  | { type: 'NAV_UP'; nowMs: number }
  | { type: 'NAV_DOWN'; nowMs: number }
  | { type: 'ENTER'; nowMs: number }
  | { type: 'BACK_OR_CLOSE'; nowMs: number }
  | { type: 'UPDATE_SETTING'; key: NumericSettingKey; value: number; nowMs: number }
  | { type: 'SET_COLOR_TEMP'; preset: ColorTempPreset; nowMs: number }
  | { type: 'CENTER_GEOMETRY'; nowMs: number }
  | { type: 'RESET_ALL'; nowMs: number }
  | { type: 'REPLACE_SETTINGS'; settings: OSDSettings; nowMs: number };
