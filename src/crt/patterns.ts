import type { PhosphorMaskType, TestPatternId, TestPatternInfo } from './types';

export const TEST_PATTERNS: readonly TestPatternInfo[] = [
  {
    id: 'pixelart',
    key: '1',
    label: 'Pixel Art Scene',
    description: 'High-contrast retro night harbor with red neon, cyan beacon, amber windows, and obsidian sky',
    animatedByDefault: true,
  },
  {
    id: 'smpte',
    key: '2',
    label: 'Color Bars (SMPTE)',
    description: 'Broadcast color bars with PLUGE near-black reference steps',
  },
  {
    id: 'geometry',
    key: '3',
    label: 'Geometry Grid',
    description: 'Crosshatch convergence grid, circles, diagonals, and overscan border',
  },
  {
    id: 'text',
    key: '4',
    label: 'Fine White Text',
    description: 'Crisp small white and tinted text on pure black to test optical softness and halation',
  },
  {
    id: 'lines',
    key: '5',
    label: 'Fine H/V Lines',
    description: '1px horizontal, vertical, diagonal lines and frequency wedges for scanline & beam tests',
  },
  {
    id: 'checker',
    key: '6',
    label: 'Checkerboard',
    description: 'Multi-frequency bright/dark checkerboards and HV regulation boxes',
  },
  {
    id: 'grayscale',
    key: '7',
    label: 'Grayscale Gradient',
    description: 'Smooth continuous luminance ramp and 16-step gamma bands',
  },
  {
    id: 'white',
    key: '8',
    label: 'Pure White',
    description: 'Full-field white for uniformity, curvature vignette, and neutral bezel illumination',
  },
  {
    id: 'red',
    key: '9',
    label: 'Primary Red',
    description: 'Pure red phosphor excitation and red bezel reflection check',
  },
  {
    id: 'green',
    key: '0',
    label: 'Primary Green',
    description: 'Pure green phosphor excitation and green bezel reflection check',
  },
  {
    id: 'blue',
    key: '-',
    label: 'Primary Blue',
    description: 'Pure blue phosphor excitation and blue bezel reflection check',
  },
  {
    id: 'black',
    key: '=',
    label: 'Pure Black',
    description: 'Complete blackness to verify true CRT black level and unlit bezel',
  },
];

export const PHOSPHOR_MASKS: readonly PhosphorMaskType[] = [
  'aperture',
  'shadow',
  'slot',
];

const PATTERN_SET = new Set<string>(TEST_PATTERNS.map((p) => p.id));

export function isValidPatternId(value: string | null | undefined): value is TestPatternId {
  return typeof value === 'string' && PATTERN_SET.has(value);
}

export function getPatternByKey(key: string): TestPatternId | null {
  const match = TEST_PATTERNS.find((p) => p.key === key);
  return match ? match.id : null;
}

export function getPatternInfo(id: TestPatternId): TestPatternInfo {
  return TEST_PATTERNS.find((p) => p.id === id) ?? TEST_PATTERNS[0];
}

export function stepPattern(current: TestPatternId, delta: number): TestPatternId {
  const idx = TEST_PATTERNS.findIndex((p) => p.id === current);
  const safeIdx = idx === -1 ? 0 : idx;
  const next = (safeIdx + delta + TEST_PATTERNS.length * 16) % TEST_PATTERNS.length;
  return TEST_PATTERNS[next].id;
}

export function stepMask(current: PhosphorMaskType): PhosphorMaskType {
  const idx = PHOSPHOR_MASKS.indexOf(current);
  return PHOSPHOR_MASKS[(idx + 1) % PHOSPHOR_MASKS.length];
}

export interface InitialURLParams {
  pattern: TestPatternId;
  mask: PhosphorMaskType;
  zoom: number;
  panX: number;
  panY: number;
  animate: boolean | null;
}

export function parseInitialURLParams(search: string): InitialURLParams {
  const params = new URLSearchParams(search);
  const rawPattern = params.get('pattern');
  const pattern: TestPatternId = isValidPatternId(rawPattern) ? rawPattern : 'pixelart';

  const rawMask = params.get('mask');
  const mask: PhosphorMaskType =
    rawMask === 'aperture' || rawMask === 'shadow' || rawMask === 'slot'
      ? rawMask
      : 'aperture';

  const rawZoom = Number(params.get('zoom'));
  const zoom = Number.isFinite(rawZoom) && rawZoom >= 0.7 && rawZoom <= 6.0 ? rawZoom : 1.0;

  const rawPanX = Number(params.get('panX'));
  const panX = Number.isFinite(rawPanX) ? Math.max(-1.2, Math.min(1.2, rawPanX)) : 0.0;

  const rawPanY = Number(params.get('panY'));
  const panY = Number.isFinite(rawPanY) ? Math.max(-1.2, Math.min(1.2, rawPanY)) : 0.0;

  const rawAnim = params.get('anim');
  const animate =
    rawAnim === '1' || rawAnim === 'true'
      ? true
      : rawAnim === '0' || rawAnim === 'false'
        ? false
        : null;

  return { pattern, mask, zoom, panX, panY, animate };
}
