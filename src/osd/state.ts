import {
  clampSetting,
  COLOR_TEMP_PRESETS,
  DEFAULT_OSD_SETTINGS,
  OSD_CATEGORIES,
  SETTING_SPECS,
} from './calibration';
import type {
  NumericSettingKey,
  OSDAction,
  OSDCategoryId,
  OSDSettings,
  OSDState,
} from './types';

export const OSD_AUTO_CLOSE_MS = 30_000;

export const COLOR_ROWS: readonly NumericSettingKey[] = ['red', 'green', 'blue'];

export const GEOMETRY_ROWS = [
  'pincushion',
  'hTrapezoid',
  'vTrapezoid',
  'hParallelogram',
  'rotation',
  'center',
] as const;

export const IMAGE_ROWS: readonly NumericSettingKey[] = [
  'sharpness',
  'saturation',
  'gamma',
  'moireReduction',
];

export function getActiveCategoryId(state: OSDState): OSDCategoryId {
  return OSD_CATEGORIES[state.selectedCategoryIndex]?.id ?? 'brightness';
}

export function getPanelRowCount(categoryId: OSDCategoryId): number {
  switch (categoryId) {
    case 'brightness':
    case 'contrast':
    case 'hPos':
    case 'vPos':
    case 'hSize':
    case 'vSize':
      return 1;
    case 'color':
      return COLOR_ROWS.length;
    case 'colorTemp':
      return COLOR_TEMP_PRESETS.length;
    case 'geometry':
      return GEOMETRY_ROWS.length;
    case 'image':
      return IMAGE_ROWS.length;
    case 'reset':
      return 2;
    case 'info':
    case 'exit':
    default:
      return 0;
  }
}

export function createOSDState(
  initialSettings?: OSDSettings,
  nowMs = 0
): OSDState {
  return {
    isOpen: false,
    selectedCategoryIndex: 0,
    focusMode: 'category',
    selectedRowIndex: 0,
    resetConfirmIndex: 0,
    lastActivityMs: nowMs,
    openedAtMs: nowMs,
    settings: initialSettings
      ? { ...initialSettings }
      : { ...DEFAULT_OSD_SETTINGS },
    feedback: null,
    feedbackUntilMs: 0,
  };
}

function adjustNumericKey(
  settings: OSDSettings,
  key: NumericSettingKey,
  deltaSteps: number
): OSDSettings {
  const spec = SETTING_SPECS[key];
  const nextVal = clampSetting(key, settings[key] + deltaSteps * spec.step);
  const next: OSDSettings = { ...settings, [key]: nextVal };
  if (key === 'red' || key === 'green' || key === 'blue') {
    next.colorTemp = 'USER';
  }
  return next;
}

function withFeedback(state: OSDState, msg: string, nowMs: number): OSDState {
  return {
    ...state,
    feedback: msg,
    feedbackUntilMs: nowMs + 1600,
  };
}

export function osdReducer(state: OSDState, action: OSDAction): OSDState {
  switch (action.type) {
    case 'OPEN': {
      return {
        ...state,
        isOpen: true,
        focusMode: 'category',
        selectedRowIndex: 0,
        resetConfirmIndex: 0,
        lastActivityMs: action.nowMs,
        openedAtMs: action.nowMs,
      };
    }

    case 'CLOSE': {
      return {
        ...state,
        isOpen: false,
        focusMode: 'category',
        selectedRowIndex: 0,
        resetConfirmIndex: 0,
        lastActivityMs: action.nowMs,
      };
    }

    case 'TOGGLE_OPEN': {
      if (state.isOpen) {
        return osdReducer(state, { type: 'CLOSE', nowMs: action.nowMs });
      }
      return osdReducer(state, { type: 'OPEN', nowMs: action.nowMs });
    }

    case 'SELECT_CATEGORY': {
      const idx = OSD_CATEGORIES.findIndex((c) => c.id === action.categoryId);
      if (idx === -1) return state;
      const hasPanel = getPanelRowCount(action.categoryId) > 0;
      return {
        ...state,
        isOpen: true,
        selectedCategoryIndex: idx,
        focusMode: action.enterPanel && hasPanel ? 'panel' : 'category',
        selectedRowIndex: 0,
        resetConfirmIndex: 0,
        lastActivityMs: action.nowMs,
      };
    }

    case 'NAV_LEFT': {
      if (!state.isOpen) return state;
      const base = { ...state, lastActivityMs: action.nowMs };
      const cat = getActiveCategoryId(base);

      if (base.focusMode === 'category') {
        const nextIdx =
          (base.selectedCategoryIndex - 1 + OSD_CATEGORIES.length) %
          OSD_CATEGORIES.length;
        return { ...base, selectedCategoryIndex: nextIdx, selectedRowIndex: 0, resetConfirmIndex: 0 };
      }

      // Inside active adjustment panel
      switch (cat) {
        case 'brightness':
        case 'contrast':
        case 'hPos':
        case 'vPos':
        case 'hSize':
        case 'vSize':
          return withFeedback(
            { ...base, settings: adjustNumericKey(base.settings, cat, -1) },
            `${SETTING_SPECS[cat].shortLabel} ${clampSetting(cat, base.settings[cat] - SETTING_SPECS[cat].step)}`,
            action.nowMs
          );
        case 'color': {
          const key = COLOR_ROWS[base.selectedRowIndex] ?? 'red';
          const settings = adjustNumericKey(base.settings, key, -1);
          return withFeedback({ ...base, settings }, `${SETTING_SPECS[key].shortLabel} ${settings[key]}`, action.nowMs);
        }
        case 'colorTemp': {
          const preset = COLOR_TEMP_PRESETS[base.selectedRowIndex] ?? '6500K';
          return withFeedback(
            { ...base, settings: { ...base.settings, colorTemp: preset } },
            `TEMP ${preset}`,
            action.nowMs
          );
        }
        case 'geometry': {
          const item = GEOMETRY_ROWS[base.selectedRowIndex] ?? 'pincushion';
          if (item === 'center') return base;
          const settings = adjustNumericKey(base.settings, item, -1);
          return withFeedback({ ...base, settings }, `${SETTING_SPECS[item].shortLabel} ${settings[item]}`, action.nowMs);
        }
        case 'image': {
          const key = IMAGE_ROWS[base.selectedRowIndex] ?? 'sharpness';
          const settings = adjustNumericKey(base.settings, key, -1);
          return withFeedback({ ...base, settings }, `${SETTING_SPECS[key].shortLabel} ${settings[key]}`, action.nowMs);
        }
        case 'reset':
          return { ...base, resetConfirmIndex: 0 };
        default:
          return base;
      }
    }

    case 'NAV_RIGHT': {
      if (!state.isOpen) return state;
      const base = { ...state, lastActivityMs: action.nowMs };
      const cat = getActiveCategoryId(base);

      if (base.focusMode === 'category') {
        const nextIdx = (base.selectedCategoryIndex + 1) % OSD_CATEGORIES.length;
        return { ...base, selectedCategoryIndex: nextIdx, selectedRowIndex: 0, resetConfirmIndex: 0 };
      }

      switch (cat) {
        case 'brightness':
        case 'contrast':
        case 'hPos':
        case 'vPos':
        case 'hSize':
        case 'vSize':
          return withFeedback(
            { ...base, settings: adjustNumericKey(base.settings, cat, 1) },
            `${SETTING_SPECS[cat].shortLabel} ${clampSetting(cat, base.settings[cat] + SETTING_SPECS[cat].step)}`,
            action.nowMs
          );
        case 'color': {
          const key = COLOR_ROWS[base.selectedRowIndex] ?? 'red';
          const settings = adjustNumericKey(base.settings, key, 1);
          return withFeedback({ ...base, settings }, `${SETTING_SPECS[key].shortLabel} ${settings[key]}`, action.nowMs);
        }
        case 'colorTemp': {
          const preset = COLOR_TEMP_PRESETS[base.selectedRowIndex] ?? '6500K';
          return withFeedback(
            { ...base, settings: { ...base.settings, colorTemp: preset } },
            `TEMP ${preset}`,
            action.nowMs
          );
        }
        case 'geometry': {
          const item = GEOMETRY_ROWS[base.selectedRowIndex] ?? 'pincushion';
          if (item === 'center') return base;
          const settings = adjustNumericKey(base.settings, item, 1);
          return withFeedback({ ...base, settings }, `${SETTING_SPECS[item].shortLabel} ${settings[item]}`, action.nowMs);
        }
        case 'image': {
          const key = IMAGE_ROWS[base.selectedRowIndex] ?? 'sharpness';
          const settings = adjustNumericKey(base.settings, key, 1);
          return withFeedback({ ...base, settings }, `${SETTING_SPECS[key].shortLabel} ${settings[key]}`, action.nowMs);
        }
        case 'reset':
          return { ...base, resetConfirmIndex: 1 };
        default:
          return base;
      }
    }

    case 'NAV_UP': {
      if (!state.isOpen) return state;
      const base = { ...state, lastActivityMs: action.nowMs };
      const cat = getActiveCategoryId(base);

      if (base.focusMode === 'category') {
        // 2-row compact icon grid: row 0 has 7 items (0..6), row 1 has 6 items (7..12)
        const idx = base.selectedCategoryIndex;
        if (idx >= 7) {
          return { ...base, selectedCategoryIndex: idx - 7, selectedRowIndex: 0 };
        }
        const target = Math.min(idx + 7, OSD_CATEGORIES.length - 1);
        return { ...base, selectedCategoryIndex: target, selectedRowIndex: 0 };
      }

      if (cat === 'reset') {
        return { ...base, resetConfirmIndex: base.resetConfirmIndex === 0 ? 1 : 0 };
      }

      const rowCount = getPanelRowCount(cat);
      if (rowCount <= 1) {
        return { ...base, focusMode: 'category', selectedRowIndex: 0 };
      }
      return {
        ...base,
        selectedRowIndex: (base.selectedRowIndex - 1 + rowCount) % rowCount,
      };
    }

    case 'NAV_DOWN': {
      if (!state.isOpen) return state;
      const base = { ...state, lastActivityMs: action.nowMs };
      const cat = getActiveCategoryId(base);

      if (base.focusMode === 'category') {
        const idx = base.selectedCategoryIndex;
        if (idx < 7) {
          const target = Math.min(idx + 7, OSD_CATEGORIES.length - 1);
          return { ...base, selectedCategoryIndex: target, selectedRowIndex: 0 };
        }
        return { ...base, selectedCategoryIndex: idx - 7, selectedRowIndex: 0 };
      }

      if (cat === 'reset') {
        return { ...base, resetConfirmIndex: base.resetConfirmIndex === 0 ? 1 : 0 };
      }

      const rowCount = getPanelRowCount(cat);
      if (rowCount <= 1) {
        return base;
      }
      return {
        ...base,
        selectedRowIndex: (base.selectedRowIndex + 1) % rowCount,
      };
    }

    case 'ENTER': {
      if (!state.isOpen) return state;
      const base = { ...state, lastActivityMs: action.nowMs };
      const cat = getActiveCategoryId(base);

      if (cat === 'exit') {
        return osdReducer(base, { type: 'CLOSE', nowMs: action.nowMs });
      }

      if (base.focusMode === 'category') {
        const rowCount = getPanelRowCount(cat);
        if (rowCount === 0) return base;
        // Pre-select current preset row when entering Color Temp
        const startRow =
          cat === 'colorTemp'
            ? Math.max(0, COLOR_TEMP_PRESETS.indexOf(base.settings.colorTemp))
            : 0;
        return {
          ...base,
          focusMode: 'panel',
          selectedRowIndex: startRow,
          resetConfirmIndex: 0,
        };
      }

      // Already inside panel
      if (cat === 'colorTemp') {
        const preset = COLOR_TEMP_PRESETS[base.selectedRowIndex] ?? '6500K';
        const nextSettings: OSDSettings =
          preset === '6500K' || preset === '9300K' || preset === '5000K'
            ? { ...base.settings, colorTemp: preset, red: 50, green: 50, blue: 50 }
            : { ...base.settings, colorTemp: 'USER' };
        return withFeedback({ ...base, settings: nextSettings }, `SAVED ${preset}`, action.nowMs);
      }

      if (cat === 'geometry' && GEOMETRY_ROWS[base.selectedRowIndex] === 'center') {
        return osdReducer(base, { type: 'CENTER_GEOMETRY', nowMs: action.nowMs });
      }

      if (cat === 'reset') {
        if (base.resetConfirmIndex === 1) {
          return osdReducer(base, { type: 'RESET_ALL', nowMs: action.nowMs });
        }
        return withFeedback(
          { ...base, focusMode: 'category', resetConfirmIndex: 0 },
          'RESET CANCELLED',
          action.nowMs
        );
      }

      return { ...base, focusMode: 'category' };
    }

    case 'BACK_OR_CLOSE': {
      if (!state.isOpen) return state;
      if (state.focusMode === 'panel') {
        return {
          ...state,
          focusMode: 'category',
          selectedRowIndex: 0,
          resetConfirmIndex: 0,
          lastActivityMs: action.nowMs,
        };
      }
      return osdReducer(state, { type: 'CLOSE', nowMs: action.nowMs });
    }

    case 'UPDATE_SETTING': {
      const val = clampSetting(action.key, action.value);
      const next: OSDSettings = { ...state.settings, [action.key]: val };
      if (action.key === 'red' || action.key === 'green' || action.key === 'blue') {
        next.colorTemp = 'USER';
      }
      return withFeedback(
        { ...state, settings: next, lastActivityMs: action.nowMs },
        `${SETTING_SPECS[action.key].shortLabel} ${val}`,
        action.nowMs
      );
    }

    case 'SET_COLOR_TEMP': {
      const next: OSDSettings =
        action.preset === 'USER'
          ? { ...state.settings, colorTemp: 'USER' }
          : { ...state.settings, colorTemp: action.preset, red: 50, green: 50, blue: 50 };
      return withFeedback(
        { ...state, settings: next, lastActivityMs: action.nowMs },
        `TEMP ${action.preset}`,
        action.nowMs
      );
    }

    case 'CENTER_GEOMETRY': {
      return withFeedback(
        {
          ...state,
          lastActivityMs: action.nowMs,
          settings: {
            ...state.settings,
            hPos: 50,
            vPos: 50,
            hSize: 50,
            vSize: 50,
            pincushion: 50,
            hTrapezoid: 50,
            vTrapezoid: 50,
            hParallelogram: 50,
            rotation: 50,
          },
        },
        'GEOMETRY CENTERED',
        action.nowMs
      );
    }

    case 'RESET_ALL': {
      return withFeedback(
        {
          ...state,
          focusMode: 'category',
          selectedRowIndex: 0,
          resetConfirmIndex: 0,
          lastActivityMs: action.nowMs,
          settings: { ...DEFAULT_OSD_SETTINGS },
        },
        'FACTORY DEFAULTS OK',
        action.nowMs
      );
    }

    case 'REPLACE_SETTINGS': {
      return {
        ...state,
        settings: { ...action.settings },
        lastActivityMs: action.nowMs,
      };
    }
  }
}
