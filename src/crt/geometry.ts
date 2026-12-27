/**
 * Pure 4:3 CRT front-face geometry and coordinate layout math.
 *
 * Canonical assembly space:
 * - Origin (0, 0) is the center of the active 4:3 phosphor glass area.
 * - Half-height of the active screen = 1.0
 * - Half-width of the active screen  = 4/3 (1.3333333...)
 * - Therefore the screen ALWAYS maintains a true 4:3 aspect ratio.
 */

export const SCREEN_ASPECT = 4 / 3;
export const SCREEN_HALF_H = 1.0;
export const SCREEN_HALF_W = SCREEN_HALF_H * SCREEN_ASPECT;

/** Physical vintage CRT front bezel dimensions in canonical units. */
export const BEZEL_GEOMETRY = {
  /** Left & right outer flange + chamfer wall width. */
  sideWidth: 0.275,
  /** Top outer flange + chamfer wall height. */
  topHeight: 0.25,
  /** Slightly taller vintage bottom bezel chin height. */
  bottomHeight: 0.325,
  /** Outer housing rounded-corner radius. */
  outerCornerRadius: 0.16,
  /** Front lip recess opening inset outside the active glass edge. */
  openingInsetX: 0.115,
  openingInsetY: 0.102,
  /** Front lip opening rounded-corner radius. */
  openingCornerRadius: 0.155,
  /** Glass rubber gasket seam rounded-corner radius. */
  glassCornerRadius: 0.095,
  /** Depth of the sloped inner bezel recess (front lip Z=0 -> glass edge Z=-depth). */
  recessDepth: 0.145,
  /** Outer housing side roll-off bevel width. */
  outerBevelWidth: 0.055,
  /** Subtle molded parting seam inset from outer housing perimeter. */
  seamInset: 0.028,
  /** Convex dome rise of the glass center relative to its gasket edge. */
  glassDomeHeight: 0.11,
  /** Distance from canonical origin to virtual viewer camera (straight-on front view). */
  cameraDistance: 6.2,
  /** Breathing margin around full CRT front housing on the limiting viewport axis. */
  viewportFillRatio: 0.87,
} as const;

export interface OuterHousingBounds {
  halfWidth: number;
  halfHeight: number;
  centerY: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
  width: number;
  height: number;
  aspect: number;
}

export function getOuterHousingBounds(): OuterHousingBounds {
  const left = -(SCREEN_HALF_W + BEZEL_GEOMETRY.sideWidth);
  const right = SCREEN_HALF_W + BEZEL_GEOMETRY.sideWidth;
  const top = SCREEN_HALF_H + BEZEL_GEOMETRY.topHeight;
  const bottom = -(SCREEN_HALF_H + BEZEL_GEOMETRY.bottomHeight);
  const width = right - left;
  const height = top - bottom;
  return {
    halfWidth: width * 0.5,
    halfHeight: height * 0.5,
    centerY: (top + bottom) * 0.5,
    left,
    right,
    top,
    bottom,
    width,
    height,
    aspect: width / height,
  };
}

export interface CRTViewportFit {
  /** Number of canonical units per CSS/buffer pixel (isotropic on X and Y!). */
  unitsPerPixel: number;
  /** Viewport aspect ratio (width / height). */
  viewportAspect: number;
  /** Pixel width of the active 4:3 CRT screen (before curvature inset). */
  screenPixelWidth: number;
  /** Pixel height of the active 4:3 CRT screen (before curvature inset). */
  screenPixelHeight: number;
  /** Exact rendered screen aspect ratio (always 4/3). */
  screenAspect: number;
  /** Pixel width of the outer CRT bezel housing. */
  housingPixelWidth: number;
  /** Pixel height of the outer CRT bezel housing. */
  housingPixelHeight: number;
  /** Limiting fit axis ('height' on widescreens, 'width' on tall/portrait displays). */
  limitedBy: 'width' | 'height';
}

/**
 * Computes isotropic scaling to fit the full 4:3 CRT front assembly cleanly
 * inside any viewport aspect ratio (16:9, 16:10, 21:9, 32:9, 4:3, portrait)
 * with zero distortion or stretching.
 */
export function computeCRTViewportFit(
  viewportWidth: number,
  viewportHeight: number,
  zoom = 1.0,
  fillRatio = BEZEL_GEOMETRY.viewportFillRatio
): CRTViewportFit {
  const safeW = Math.max(1, viewportWidth);
  const safeH = Math.max(1, viewportHeight);
  const safeZoom = Math.max(0.5, zoom);
  const outer = getOuterHousingBounds();

  const viewportAspect = safeW / safeH;
  const limitedBy: 'width' | 'height' =
    viewportAspect >= outer.aspect ? 'height' : 'width';

  const baseUnitsPerPixel =
    limitedBy === 'height'
      ? outer.height / (safeH * fillRatio)
      : outer.width / (safeW * fillRatio);

  const unitsPerPixel = baseUnitsPerPixel / safeZoom;

  const screenPixelWidth = (SCREEN_HALF_W * 2) / unitsPerPixel;
  const screenPixelHeight = (SCREEN_HALF_H * 2) / unitsPerPixel;
  const housingPixelWidth = outer.width / unitsPerPixel;
  const housingPixelHeight = outer.height / unitsPerPixel;

  return {
    unitsPerPixel,
    viewportAspect,
    screenPixelWidth,
    screenPixelHeight,
    screenAspect: screenPixelWidth / screenPixelHeight,
    housingPixelWidth,
    housingPixelHeight,
    limitedBy,
  };
}

/**
 * Maps a screen pixel (x, y) in [0..viewportW, 0..viewportH] (origin bottom-left)
 * into canonical CRT front-face coordinates (x, y) centered on the housing.
 */
export function pixelToCanonical(
  px: number,
  py: number,
  viewportWidth: number,
  viewportHeight: number,
  zoom = 1.0,
  panX = 0.0,
  panY = 0.0
): { x: number; y: number } {
  const fit = computeCRTViewportFit(viewportWidth, viewportHeight, zoom);
  const outer = getOuterHousingBounds();
  return {
    x: (px - viewportWidth * 0.5) * fit.unitsPerPixel + panX * SCREEN_HALF_W,
    y:
      (py - viewportHeight * 0.5) * fit.unitsPerPixel +
      outer.centerY * (1 / Math.max(1, zoom)) +
      panY * SCREEN_HALF_H,
  };
}

/** 2D rounded-box signed distance function (negative inside, positive outside). */
export function roundedBoxSDF(
  px: number,
  py: number,
  halfW: number,
  halfH: number,
  radius: number
): number {
  const r = Math.min(radius, halfW, halfH);
  const dx = Math.abs(px) - (halfW - r);
  const dy = Math.abs(py) - (halfH - r);
  const outX = Math.max(dx, 0);
  const outY = Math.max(dy, 0);
  const outside = Math.hypot(outX, outY);
  const inside = Math.min(Math.max(dx, dy), 0);
  return outside + inside - r;
}

/** Convex CRT glass height relative to the outer rubber gasket plane (z=0 at center -> negative at edge). */
export function glassSurfaceHeight(nx: number, ny: number, curvature = 1.0): number {
  const r2 = nx * nx * 0.78 + ny * ny * 0.78 + 0.14 * nx * nx * ny * ny;
  return -BEZEL_GEOMETRY.glassDomeHeight * curvature * Math.min(r2, 1.8) || 0;
}

/**
 * Normalizes UV coords from canonical screen coordinates [-1, 1] into texture UV [0, 1]
 * with subtle physically plausible radial barrel distortion matching the convex glass.
 */
export function applyBarrelDistortion(
  nx: number,
  ny: number,
  curvature = 1.0
): { u: number; v: number } {
  const r2 = nx * nx + ny * ny;
  const k1 = 0.048 * curvature;
  const k2 = 0.016 * curvature;
  const factor = 1 + k1 * r2 + k2 * r2 * r2;
  return {
    u: nx * factor * 0.5 + 0.5,
    v: ny * factor * 0.5 + 0.5,
  };
}
