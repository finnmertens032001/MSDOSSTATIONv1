import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyBarrelDistortion,
  BEZEL_GEOMETRY,
  computeCRTViewportFit,
  getOuterHousingBounds,
  glassSurfaceHeight,
  pixelToCanonical,
  roundedBoxSDF,
  SCREEN_ASPECT,
  SCREEN_HALF_H,
  SCREEN_HALF_W,
} from './geometry';

test('active screen geometry enforces genuine 4:3 aspect ratio', () => {
  assert.ok(Math.abs(SCREEN_HALF_W / SCREEN_HALF_H - 4 / 3) < 1e-6);
  assert.ok(Math.abs(SCREEN_ASPECT - 4 / 3) < 1e-6);
});

test('CRT maintains strict 4:3 screen aspect ratio across monitor ratios', () => {
  const viewports = [
    [1920, 1080], // 16:9
    [1440, 900],  // 16:10
    [2560, 1080], // 21:9 ultrawide
    [5120, 1440], // 32:9 super-ultrawide
    [1024, 768],  // 4:3
    [390, 844],   // portrait phone
  ];

  for (const [w, h] of viewports) {
    const fit = computeCRTViewportFit(w, h);
    assert.ok(
      Math.abs(fit.screenAspect - 4 / 3) < 1e-6,
      `Expected 4:3 at ${w}x${h}, got ${fit.screenAspect}`
    );
    assert.ok(fit.housingPixelWidth <= w + 0.01);
    assert.ok(fit.housingPixelHeight <= h + 0.01);
  }
});

test('widescreen monitors limit by height and portrait monitors limit by width', () => {
  assert.equal(computeCRTViewportFit(2560, 1080).limitedBy, 'height');
  assert.equal(computeCRTViewportFit(5120, 1440).limitedBy, 'height');
  assert.equal(computeCRTViewportFit(390, 844).limitedBy, 'width');
});

test('outer housing encloses screen with slightly deeper bottom chin', () => {
  const outer = getOuterHousingBounds();
  assert.ok(outer.left < -SCREEN_HALF_W);
  assert.ok(outer.right > SCREEN_HALF_W);
  assert.ok(outer.top > SCREEN_HALF_H);
  assert.ok(outer.bottom < -SCREEN_HALF_H);
  assert.ok(BEZEL_GEOMETRY.bottomHeight > BEZEL_GEOMETRY.topHeight);
  assert.ok(outer.centerY < 0);
});

test('roundedBoxSDF is negative inside, zero on boundary, positive outside', () => {
  assert.ok(roundedBoxSDF(0, 0, 1.0, 1.0, 0.2) < 0);
  assert.ok(Math.abs(roundedBoxSDF(1.0, 0.0, 1.0, 1.0, 0.2)) < 1e-6);
  assert.ok(roundedBoxSDF(1.5, 0.0, 1.0, 1.0, 0.2) > 0);
  assert.ok(roundedBoxSDF(0.95, 0.95, 1.0, 1.0, 0.2) > 0); // Outside rounded corner
});

test('glass dome curves smoothly down from center to edges', () => {
  const center = glassSurfaceHeight(0, 0, 1.0);
  const edge = glassSurfaceHeight(1.0, 0, 1.0);
  const corner = glassSurfaceHeight(1.0, 1.0, 1.0);
  assert.equal(center, 0);
  assert.ok(edge < center);
  assert.ok(corner < edge);
});

test('barrel distortion maps center unchanged and pulls outer corners slightly inward', () => {
  const c = applyBarrelDistortion(0, 0, 1.0);
  assert.equal(c.u, 0.5);
  assert.equal(c.v, 0.5);

  const corner = applyBarrelDistortion(1, 1, 1.0);
  assert.ok(corner.u > 1.0);
  assert.ok(corner.v > 1.0);
});

test('pixelToCanonical maps viewport center to outer housing center', () => {
  const outer = getOuterHousingBounds();
  const center = pixelToCanonical(720, 450, 1440, 900);
  assert.ok(Math.abs(center.x) < 1e-6);
  assert.ok(Math.abs(center.y - outer.centerY) < 1e-6);
});
