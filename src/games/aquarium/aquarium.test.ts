import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DECORATION_LIST,
  FISH_SPECIES_LIST,
  PLANT_LIST,
} from './catalog';
import {
  buildPlantCells,
  getDecorationArt,
  getFishFrame,
} from './fishArt';
import {
  administerMedicineAction,
  applyOfflineProgression,
  buyDecoration,
  buyFish,
  buyOrEquipEquipment,
  buyOrEquipTheme,
  buyPlant,
  buyTankUpgrade,
  cleanFilterAction,
  cleanGlassAction,
  createInitialAquariumState,
  feedAquarium,
  getDecorPlacementMaxX,
  markFishInspected,
  moveDecorOrPlantAtCursor,
  refillAutoFeederAction,
  sanitizeSaveData,
  stepAquariumSimulation,
  toggleDecorAtCursor,
  vacuumWasteAction,
  waterChangeAction,
} from './simulation';
import { hasGlyph } from '../../launcher/vgaFont';

test('starter aquarium begins with 3 named hardy fish, basic equipment, plants, and coins', () => {
  const now = 1_700_000_000_000;
  const st = createInitialAquariumState(undefined, now);
  assert.equal(st.data.fish.length, 3);
  assert.ok(st.data.fish.every((f) => f.name.length > 0 && f.health >= 90));
  assert.equal(st.data.tankTier, 'starter-15');
  assert.equal(st.data.equipment.filter, 'basic-sponge');
  assert.ok(st.data.plants.length >= 2);
  assert.ok(st.data.coins > 0);
  assert.ok(st.data.foodInventory['basic-flakes'] > 0);
});

test('feeding spawns food, fish chase and eat it, hunger & coins improve', () => {
  const now = 1_700_000_000_000;
  const st = createInitialAquariumState(undefined, now);
  st.data.fish[0].hunger = 40;
  const startCoins = st.data.coins;
  const ok = feedAquarium(st, 'basic-flakes', 1, now);
  assert.equal(ok, true);
  assert.ok(st.foodParticles.length > 0);
  assert.ok(st.data.coins > startCoins, 'feeding hungry fish + daily task awards coins');

  // Place first food right next to Bubbles and step simulation
  st.foodParticles[0].x = st.data.fish[0].x + 3;
  st.foodParticles[0].y = st.data.fish[0].y;
  const beforeFoodCount = st.foodParticles.length;
  for (let i = 0; i < 40; i++) {
    stepAquariumSimulation(st, 0.1, now + i * 100);
  }
  assert.ok(st.data.fish[0].hunger > 40, 'fish hunger increased after eating');
  assert.ok(st.foodParticles.length < beforeFoodCount, 'consumed food disappears');
});

test('ABSOLUTE NO-DEATH RULE: fish NEVER die even after 30 days of total neglect', () => {
  const start = 1_700_000_000_000;
  const st = createInitialAquariumState(undefined, start);
  const initialCount = st.data.fish.length;

  // Simulate four separate 10-day neglected absences
  for (let chunk = 1; chunk <= 4; chunk++) {
    applyOfflineProgression(st, start + chunk * 10 * 86_400_000);
    assert.equal(st.data.fish.length, initialCount, 'no fish may ever disappear');
    for (const fish of st.data.fish) {
      assert.ok(fish.health >= 5, `fish ${fish.name} health must stay >= 5, got ${fish.health}`);
      assert.ok(Number.isFinite(fish.health));
    }
  }

  // Verify neglected fish became sick and can be fully nursed back to health!
  assert.ok(st.data.fish.some((f) => f.isSick), 'neglected fish become visibly sick');
  cleanGlassAction(st, start + 41 * 86_400_000);
  vacuumWasteAction(st, start + 41 * 86_400_000);
  waterChangeAction(st, start + 41 * 86_400_000);
  cleanFilterAction(st, start + 41 * 86_400_000);
  const cured = administerMedicineAction(st, start + 41 * 86_400_000);
  assert.equal(cured, true);
  assert.ok(st.data.fish.every((f) => !f.isSick && !f.refusesFood && f.health > 30));
});

test('offline progression guards negative clock jumps and never double-applies', () => {
  const now = 1_700_000_000_000;
  const st = createInitialAquariumState(undefined, now);
  const hungerBefore = st.data.fish[0].hunger;

  // Clock jump backwards by 5 days
  applyOfflineProgression(st, now - 5 * 86_400_000);
  assert.equal(st.data.fish[0].hunger, hungerBefore, 'negative time delta must not mutate hunger');

  // Advance forward 24h once
  const later = now + 86_400_000;
  applyOfflineProgression(st, later);
  const hungerAfter24h = st.data.fish[0].hunger;
  assert.ok(hungerAfter24h < hungerBefore, '24h away increases hunger');

  // Call again at same timestamp — zero double-application
  applyOfflineProgression(st, later);
  assert.equal(st.data.fish[0].hunger, hungerAfter24h);
});

test('cleaning actions restore water quality, clarity, and filter condition', () => {
  const now = 1_700_000_000_000;
  const st = createInitialAquariumState(undefined, now);
  st.data.water.algae = 70;
  st.data.water.waste = 75;
  st.data.water.filterCondition = 30;
  st.data.water.cleanliness = 25;

  cleanGlassAction(st, now);
  assert.ok(st.data.water.algae < 70);
  vacuumWasteAction(st, now);
  assert.ok(st.data.water.waste < 75);
  cleanFilterAction(st, now);
  assert.equal(st.data.water.filterCondition, 100);
  waterChangeAction(st, now);
  assert.ok(st.data.water.cleanliness > 50);
});

test('shop purchases fish, plants, decor, equipment, tank upgrade, themes, and auto-feeder works offline', () => {
  const now = 1_700_000_000_000;
  const st = createInitialAquariumState(undefined, now);
  st.data.coins = 1000;

  assert.equal(buyFish(st, 'angelfish', now), true);
  assert.equal(st.data.fish.length, 4);

  assert.equal(buyPlant(st, 'red-ludwigia', now), true);
  assert.equal(st.data.plants.length, 4);

  assert.equal(buyDecoration(st, 'castle', now), true);
  assert.equal(st.data.decorations.length, 2);

  assert.equal(buyOrEquipEquipment(st, 'filter', 'canister-pro', now), true);
  assert.equal(st.data.equipment.filter, 'canister-pro');

  assert.equal(buyOrEquipEquipment(st, 'autoFeeder', 'basic-timer', now), true);
  assert.equal(st.data.equipment.autoFeederCharges, 3);

  assert.equal(buyTankUpgrade(st, 'standard-30', now), true);
  assert.equal(st.data.tankTier, 'standard-30');

  assert.equal(buyOrEquipTheme(st, 'retro-neon', now), true);
  assert.equal(st.data.theme, 'retro-neon');

  // Auto-feeder dispenses meals across 2-day absence
  const chargesBefore = st.data.equipment.autoFeederCharges;
  applyOfflineProgression(st, now + 2 * 86_400_000);
  assert.ok(st.data.equipment.autoFeederCharges < chargesBefore);

  st.data.foodInventory['basic-flakes'] = 5;
  assert.equal(refillAutoFeederAction(st, now + 2 * 86_400_000), true);
  assert.equal(st.data.equipment.autoFeederCharges, 3);
});

test('daily inspect task rewards coins once and save sanitization clamps zero health to >= 5', () => {
  const now = 1_700_000_000_000;
  const st = createInitialAquariumState(undefined, now);
  const startCoins = st.data.coins;
  markFishInspected(st, now);
  const afterFirst = st.data.coins;
  assert.ok(afterFirst > startCoins);
  markFishInspected(st, now);
  assert.equal(st.data.coins, afterFirst, 'task cannot be claimed twice');

  // Corrupted save with health = 0 must sanitize cleanly to >= 5
  const sanitized = sanitizeSaveData(
    {
      ...st.data,
      fish: [{ ...st.data.fish[0], health: 0 }],
    },
    now
  );
  assert.ok(sanitized.fish[0].health >= 5);
});

test('large aquarium with 24 fish stays finite and within bounds across many frames', () => {
  const now = 1_700_000_000_000;
  const st = createInitialAquariumState(undefined, now);
  st.data.coins = 5000;
  buyTankUpgrade(st, 'grand-90', now);
  while (st.data.fish.length < 24) {
    const sp = FISH_SPECIES_LIST[st.data.fish.length % FISH_SPECIES_LIST.length].id;
    assert.equal(buyFish(st, sp, now), true);
  }
  for (let i = 0; i < 200; i++) {
    stepAquariumSimulation(st, 0.1, now + i * 100);
  }
  for (const fish of st.data.fish) {
    assert.ok(Number.isFinite(fish.x) && Number.isFinite(fish.y));
    assert.ok(fish.x >= 0 && fish.x < 76);
    assert.ok(fish.y >= 0 && fish.y < 19);
  }
});

test('all ASCII art fish, plant, and decoration characters exist in VGA bitmap font', () => {
  for (const sp of FISH_SPECIES_LIST) {
    for (const facing of [1, -1] as const) {
      for (let f = 0; f < 3; f++) {
        const frame = getFishFrame(sp.id, facing, f);
        for (const line of frame.lines) {
          for (const ch of line.chars) {
            assert.equal(hasGlyph(ch), true, `Missing fish glyph '${ch}' in ${sp.id}`);
          }
        }
      }
    }
  }
  for (const dec of DECORATION_LIST) {
    for (const row of getDecorationArt(dec.id)) {
      for (const ch of row.chars) {
        assert.equal(hasGlyph(ch), true, `Missing decor glyph '${ch}' in ${dec.id}`);
      }
    }
  }
  for (const plant of PLANT_LIST) {
    for (const cell of buildPlantCells(plant.id, plant.maxHeight, 1.2, 0.5)) {
      assert.equal(hasGlyph(cell.ch), true, `Missing plant glyph '${cell.ch}' in ${plant.id}`);
    }
  }
});

test('decor placement clamps cleanly inside tank walls and toggles visibility', () => {
  const now = 1_700_000_000_000;
  const st = createInitialAquariumState(undefined, now);
  assert.ok(st.data.decorations.length >= 1);
  assert.ok(st.data.plants.length >= 1);

  const dec = st.data.decorations[0];
  const artW = getDecorationArt(dec.type)[0]?.chars.length ?? 12;
  st.ui.decorCursor = 0;

  assert.equal(moveDecorOrPlantAtCursor(st, -200, artW), true);
  assert.equal(dec.x, 3);
  assert.equal(moveDecorOrPlantAtCursor(st, -1, artW), false);

  assert.equal(moveDecorOrPlantAtCursor(st, 200, artW), true);
  assert.equal(dec.x, getDecorPlacementMaxX(artW));

  assert.equal(dec.enabled, true);
  assert.equal(toggleDecorAtCursor(st, now), true);
  assert.equal(dec.enabled, false);
  assert.equal(toggleDecorAtCursor(st, now), true);
  assert.equal(dec.enabled, true);

  // Moving a plant via cursor past decorations
  st.ui.decorCursor = st.data.decorations.length;
  const plant = st.data.plants[0];
  const oldX = plant.x;
  assert.equal(moveDecorOrPlantAtCursor(st, 2, 1), true);
  assert.equal(plant.x, oldX + 2);
});

