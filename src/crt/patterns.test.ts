import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getPatternByKey,
  isValidPatternId,
  parseInitialURLParams,
  stepMask,
  stepPattern,
  TEST_PATTERNS,
} from './patterns';

test('all requested evaluation test patterns are registered with unique keys', () => {
  const ids = new Set(TEST_PATTERNS.map((p) => p.id));
  const keys = new Set(TEST_PATTERNS.map((p) => p.key));
  assert.equal(ids.size, TEST_PATTERNS.length);
  assert.equal(keys.size, TEST_PATTERNS.length);

  for (const required of [
    'black',
    'white',
    'red',
    'green',
    'blue',
    'grayscale',
    'lines',
    'text',
    'pixelart',
    'checker',
    'geometry',
  ]) {
    assert.ok(isValidPatternId(required), `Missing required test pattern: ${required}`);
  }
});

test('stepPattern wraps cleanly forwards and backwards', () => {
  const first = TEST_PATTERNS[0].id;
  const last = TEST_PATTERNS[TEST_PATTERNS.length - 1].id;
  assert.equal(stepPattern(first, -1), last);
  assert.equal(stepPattern(last, 1), first);
});

test('getPatternByKey resolves digit and symbol shortcuts', () => {
  assert.equal(getPatternByKey('1'), 'pixelart');
  assert.equal(getPatternByKey('8'), 'white');
  assert.equal(getPatternByKey('='), 'black');
  assert.equal(getPatternByKey('Q'), null);
});

test('stepMask cycles aperture -> shadow -> slot -> aperture', () => {
  assert.equal(stepMask('aperture'), 'shadow');
  assert.equal(stepMask('shadow'), 'slot');
  assert.equal(stepMask('slot'), 'aperture');
});

test('parseInitialURLParams parses valid overrides and falls back safely', () => {
  const parsed = parseInitialURLParams('?pattern=text&mask=shadow&zoom=2.4&anim=0');
  assert.equal(parsed.pattern, 'text');
  assert.equal(parsed.mask, 'shadow');
  assert.equal(parsed.zoom, 2.4);
  assert.equal(parsed.animate, false);

  const invalid = parseInitialURLParams('?pattern=nope&mask=bad&zoom=999');
  assert.equal(invalid.pattern, 'pixelart');
  assert.equal(invalid.mask, 'aperture');
  assert.equal(invalid.zoom, 1.0);
  assert.equal(invalid.animate, null);
});
