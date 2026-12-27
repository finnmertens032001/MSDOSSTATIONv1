import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCalibratedUniforms,
  computeDisplayInfo,
  DEFAULT_OSD_SETTINGS,
  getColorTempMultipliers,
  OSD_CATEGORIES,
  sanitizeOSDSettings,
} from './calibration';
import { createOSDState, getActiveCategoryId, osdReducer } from './state';

test('all 13 requested OSD categories are registered in order', () => {
  const ids = OSD_CATEGORIES.map((c) => c.id);
  assert.deepEqual(ids, [
    'brightness',
    'contrast',
    'color',
    'colorTemp',
    'hPos',
    'vPos',
    'hSize',
    'vSize',
    'geometry',
    'image',
    'info',
    'reset',
    'exit',
  ]);
});

test('CTRL+O toggle opens and closes cleanly, ESC backs out then closes', () => {
  let state = createOSDState(DEFAULT_OSD_SETTINGS, 0);
  assert.equal(state.isOpen, false);

  state = osdReducer(state, { type: 'TOGGLE_OPEN', nowMs: 100 });
  assert.equal(state.isOpen, true);
  assert.equal(state.focusMode, 'category');

  // Enter brightness panel
  state = osdReducer(state, { type: 'ENTER', nowMs: 150 });
  assert.equal(state.focusMode, 'panel');

  // ESC returns to category bar first
  state = osdReducer(state, { type: 'BACK_OR_CLOSE', nowMs: 200 });
  assert.equal(state.isOpen, true);
  assert.equal(state.focusMode, 'category');

  // Second ESC closes OSD completely
  state = osdReducer(state, { type: 'BACK_OR_CLOSE', nowMs: 250 });
  assert.equal(state.isOpen, false);
});

test('navigating categories wraps horizontally and moves rows vertically', () => {
  let state = osdReducer(createOSDState(), { type: 'OPEN', nowMs: 0 });
  assert.equal(getActiveCategoryId(state), 'brightness');

  state = osdReducer(state, { type: 'NAV_LEFT', nowMs: 10 });
  assert.equal(getActiveCategoryId(state), 'exit');

  state = osdReducer(state, { type: 'NAV_RIGHT', nowMs: 20 });
  assert.equal(getActiveCategoryId(state), 'brightness');

  // Move from row 0 col 0 (brightness) down to row 1 col 0 (vSize)
  state = osdReducer(state, { type: 'NAV_DOWN', nowMs: 30 });
  assert.equal(getActiveCategoryId(state), 'vSize');
});

test('adjusting RGB channels switches color temp preset to USER and updates shader gains', () => {
  let state = osdReducer(createOSDState(), {
    type: 'SELECT_CATEGORY',
    categoryId: 'color',
    enterPanel: true,
    nowMs: 0,
  });
  state = osdReducer(state, { type: 'NAV_RIGHT', nowMs: 10 });
  assert.equal(state.settings.red, 52);
  assert.equal(state.settings.colorTemp, 'USER');

  const gains = getColorTempMultipliers(state.settings);
  assert.ok(gains[0] > 1.0);
  assert.equal(gains[1], 1.0);
  assert.equal(gains[2], 1.0);
});

test('color temperature presets shift white balance cool (9300K) vs warm (5000K)', () => {
  const cool = getColorTempMultipliers({ ...DEFAULT_OSD_SETTINGS, colorTemp: '9300K' });
  const neutral = getColorTempMultipliers({ ...DEFAULT_OSD_SETTINGS, colorTemp: '6500K' });
  const warm = getColorTempMultipliers({ ...DEFAULT_OSD_SETTINGS, colorTemp: '5000K' });

  assert.ok(cool[2] > cool[0]);
  assert.equal(neutral[0], 1.0);
  assert.equal(neutral[1], 1.0);
  assert.equal(neutral[2], 1.0);
  assert.ok(warm[0] > warm[2]);
});

test('geometry controls affect calibrated uniforms and center restores defaults', () => {
  let state = osdReducer(createOSDState(), { type: 'UPDATE_SETTING', key: 'pincushion', value: 80, nowMs: 0 });
  state = osdReducer(state, { type: 'UPDATE_SETTING', key: 'rotation', value: 25, nowMs: 10 });

  const u = computeCalibratedUniforms(state.settings);
  assert.ok(u.pincushion > 0);
  assert.ok(u.rotationRad < 0);

  state = osdReducer(state, { type: 'CENTER_GEOMETRY', nowMs: 20 });
  assert.equal(state.settings.pincushion, 50);
  assert.equal(state.settings.rotation, 50);
});

test('reset requires explicit confirmation before restoring defaults', () => {
  let state = osdReducer(createOSDState(), { type: 'UPDATE_SETTING', key: 'brightness', value: 86, nowMs: 0 });
  state = osdReducer(state, { type: 'SELECT_CATEGORY', categoryId: 'reset', enterPanel: true, nowMs: 10 });

  // Default focus is CANCEL (index 0) -> pressing Enter keeps modified brightness
  state = osdReducer(state, { type: 'ENTER', nowMs: 20 });
  assert.equal(state.settings.brightness, 86);

  // Re-enter, move right to RESET (index 1), confirm -> restores factory default
  state = osdReducer(state, { type: 'SELECT_CATEGORY', categoryId: 'reset', enterPanel: true, nowMs: 30 });
  state = osdReducer(state, { type: 'NAV_RIGHT', nowMs: 40 });
  assert.equal(state.resetConfirmIndex, 1);
  state = osdReducer(state, { type: 'ENTER', nowMs: 50 });
  assert.equal(state.settings.brightness, DEFAULT_OSD_SETTINGS.brightness);
});

test('computeDisplayInfo calculates consistent CRT frequencies from active scanlines', () => {
  const info240 = computeDisplayInfo(640, 480, 240, DEFAULT_OSD_SETTINGS, 'aperture');
  assert.equal(info240.horizontalFreq, '15.8 KHZ');
  assert.equal(info240.verticalFreq, '60.0 HZ');
  assert.equal(info240.colorMode, '24-BIT RGB APERTURE');

  const info480 = computeDisplayInfo(640, 480, 480, DEFAULT_OSD_SETTINGS, 'shadow');
  assert.equal(info480.horizontalFreq, '31.5 KHZ');
  assert.equal(info480.colorMode, '24-BIT RGB DELTA');
});

test('sanitizeOSDSettings clamps out-of-range values and guards unknown presets', () => {
  const s = sanitizeOSDSettings({ brightness: 999, contrast: -20, colorTemp: 'BOGUS' });
  assert.equal(s.brightness, 100);
  assert.equal(s.contrast, 0);
  assert.equal(s.colorTemp, '6500K');
});
