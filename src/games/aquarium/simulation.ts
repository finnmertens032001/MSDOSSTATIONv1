import {
  DECORATION_DEFS,
  EQUIPMENT_CATALOG,
  FISH_NAME_POOL,
  FISH_SPECIES,
  FOOD_DEFS,
  getEquipmentDef,
  MEDICINE_PRICE,
  PERSONALITY_TRAITS,
  PLANT_DEFS,
  SUBSTRATE_DEFS,
  TANK_TIER_DEFS,
  THEME_DEFS,
} from './catalog';
import { getFishSpeciesWidth } from './fishArt';
import type {
  AquariumSaveData,
  AquariumState,
  AquariumThemeId,
  BubbleParticle,
  CareTask,
  DecorationTypeId,
  EquipmentSlot,
  FishBehaviorState,
  FishEntity,
  FishSpeciesId,
  FoodTypeId,
  PlantTypeId,
  ShopCategory,
  SubstrateId,
  TankTierId,
} from './types';

export const TANK_INTERIOR_W = 76;
export const TANK_INTERIOR_H = 19; // row 0 = surface, rows 1..16 = water, rows 17..18 = substrate
export const SWIM_MIN_Y = 1.1;
export const SWIM_MAX_Y = 14.8;
export const SAVE_STORAGE_KEY = 'diskdeck-ascii-aquarium-v1';
export const SAVE_VERSION = 1;
const MAX_OFFLINE_SEC = 7 * 24 * 3600; // 7 days max offline catch-up
const MIN_FISH_HEALTH = 5; // ABSOLUTE RULE: fish NEVER die or reach 0 health

function clamp(v: number, lo: number, hi: number): number {
  if (!Number.isFinite(v)) return lo;
  return Math.max(lo, Math.min(hi, v));
}

function clampHealth(v: number): number {
  return clamp(v, MIN_FISH_HEALTH, 100);
}

function getDayKey(nowMs: number): string {
  return new Date(nowMs).toISOString().slice(0, 10);
}

function seededRand(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function getFilterMultiplier(filterId: string): number {
  switch (filterId) {
    case 'canister-pro':
      return 2.6;
    case 'bio-hangon':
      return 1.7;
    default:
      return 1.0;
  }
}

export function getLightingPlantBonus(lightingId: string): number {
  switch (lightingId) {
    case 'reef-bright':
      return 2.0;
    case 'full-spectrum':
      return 1.5;
    default:
      return 1.0;
  }
}

export function getCleanerMultiplier(cleanerId: string): number {
  switch (cleanerId) {
    case 'vacuum-pro':
      return 2.2;
    case 'mag-scrubber':
      return 1.5;
    default:
      return 1.0;
  }
}

export function getAutoFeederCapacity(autoFeederId: string): number {
  switch (autoFeederId) {
    case 'deluxe-hopper':
      return 7;
    case 'basic-timer':
      return 3;
    default:
      return 0;
  }
}

export function getTargetWaterTemp(heaterId: string, nowMs: number): number {
  if (heaterId === 'precision-heater') return 25.0;
  if (heaterId === 'heater-50w') return 24.8;
  // Ambient room drift gently around 21.5 - 23.2 C
  const wave = Math.sin(nowMs / 3600000) * 0.8;
  return Math.round((22.2 + wave) * 10) / 10;
}

function createDailyTasks(): CareTask[] {
  return [
    { id: 'feed-today', label: 'Feed your fish once today', rewardCoins: 18, completed: false, claimed: false },
    { id: 'clean-today', label: 'Perform tank maintenance', rewardCoins: 16, completed: false, claimed: false },
    { id: 'inspect-today', label: 'Check on a fish (I key)', rewardCoins: 10, completed: false, claimed: false },
    { id: 'water-good', label: 'Keep water quality >= 80%', rewardCoins: 20, completed: false, claimed: false },
  ];
}

export function pickNextFishName(existing: readonly FishEntity[], seedNum: number): string {
  const used = new Set(existing.map((f) => f.name.toLowerCase()));
  for (const name of FISH_NAME_POOL) {
    if (!used.has(name.toLowerCase())) return name;
  }
  return `Finley-${seedNum}`;
}

export function createFishEntity(
  id: string,
  name: string,
  species: FishSpeciesId,
  seed: number,
  nowMs: number,
  ageDays = 1
): FishEntity {
  const def = FISH_SPECIES[species];
  const minY = SWIM_MIN_Y + def.preferredDepthMin * (SWIM_MAX_Y - SWIM_MIN_Y);
  const maxY = SWIM_MIN_Y + def.preferredDepthMax * (SWIM_MAX_Y - SWIM_MIN_Y);
  const r1 = seededRand(seed);
  const r2 = seededRand(seed + 11);
  const r3 = seededRand(seed + 23);
  const spriteW = getFishSpeciesWidth(species);
  const x = clamp(4 + r1 * (TANK_INTERIOR_W - spriteW - 8), 2, TANK_INTERIOR_W - spriteW - 2);
  const y = clamp(minY + r2 * Math.max(1, maxY - minY), SWIM_MIN_Y, SWIM_MAX_Y - 1);
  const facing: 1 | -1 = r3 >= 0.5 ? 1 : -1;
  const personality = PERSONALITY_TRAITS[Math.floor(seededRand(seed + 37) * PERSONALITY_TRAITS.length)];

  return {
    id,
    name,
    species,
    ageDays,
    size: 0.9 + r1 * 0.25,
    hunger: 84,
    health: 96,
    happiness: 86,
    energy: 88,
    isSick: false,
    refusesFood: false,
    personality,
    x,
    y,
    vx: facing * def.baseSpeed * 0.55,
    vy: 0,
    facing,
    behavior: 'explore',
    behaviorTimer: 2 + r2 * 4,
    targetX: clamp(TANK_INTERIOR_W * (0.2 + r3 * 0.6), 4, TANK_INTERIOR_W - spriteW - 4),
    targetY: y,
    animPhase: r1 * 10,
    targetFoodId: null,
    eatCooldown: 0,
    lastFedTimestampMs: nowMs,
    coinsEarnedBonus: 0,
  };
}

export function createInitialSaveData(nowMs = Date.now()): AquariumSaveData {
  const fish: FishEntity[] = [
    createFishEntity('fish-1', 'Bubbles', 'guppy', 1, nowMs, 4),
    createFishEntity('fish-2', 'Pip', 'neon-tetra', 2, nowMs, 2),
    createFishEntity('fish-3', 'Sunny', 'goldfish', 3, nowMs, 5),
  ];

  // Give starter trio nice balanced positions across the tank
  fish[0].x = 14; fish[0].y = 5.2; fish[0].facing = 1;
  fish[1].x = 50; fish[1].y = 7.4; fish[1].facing = -1;
  fish[2].x = 28; fish[2].y = 11.4; fish[2].facing = 1;

  return {
    version: SAVE_VERSION,
    coins: 65,
    totalCoinsEarned: 65,
    tankTier: 'starter-15',
    substrate: 'river-gravel',
    theme: 'freshwater',
    ownedThemes: ['freshwater'],
    ownedSubstrates: ['river-gravel'],
    ownedEquipment: {
      filter: ['basic-sponge'],
      lighting: ['basic-bulb'],
      heater: ['none'],
      thermometer: ['none'],
      testKit: ['none'],
      autoFeeder: ['none'],
      cleaner: ['sponge-pad'],
    },
    foodInventory: {
      'basic-flakes': 16,
      'tropical-pellets': 0,
      spirulina: 0,
      'premium-feast': 0,
      'bottom-wafers': 0,
    },
    medicineCount: 2,
    fish,
    plants: [
      { id: 'plant-1', type: 'tall-val', x: 7, height: 8, maxHeight: 11, swayPhase: 0.4, layer: 'back' },
      { id: 'plant-2', type: 'short-grass', x: 20, height: 3, maxHeight: 4, swayPhase: 1.5, layer: 'front' },
      { id: 'plant-3', type: 'amazon-sword', x: 64, height: 6, maxHeight: 8, swayPhase: 2.3, layer: 'back' },
    ],
    decorations: [
      { id: 'decor-1', type: 'river-rocks', x: 46, enabled: true },
    ],
    water: {
      cleanliness: 92,
      waste: 8,
      algae: 5,
      filterCondition: 95,
      clarity: 94,
      temperatureC: 22.8,
      ph: 7.0,
      ammoniaPpm: 0.0,
    },
    equipment: {
      filter: 'basic-sponge',
      lighting: 'basic-bulb',
      heater: 'none',
      thermometer: 'none',
      testKit: 'none',
      autoFeeder: 'none',
      autoFeederCharges: 0,
      autoFeederMaxCharges: 0,
      cleaner: 'sponge-pad',
    },
    daily: {
      dayKey: getDayKey(nowMs),
      fedCountToday: 0,
      cleanedCountToday: 0,
      inspectedFishToday: false,
      tasks: createDailyTasks(),
      lastPassiveRewardMs: nowMs,
    },
    lastFedTimestampMs: nowMs,
    lastSimTimestampMs: nowMs,
    nextEntityId: 10,
    paused: false,
    careStreakDays: 1,
  };
}

export function createInitialAquariumState(saveData?: AquariumSaveData, nowMs = Date.now()): AquariumState {
  const data = saveData ? sanitizeSaveData(saveData, nowMs) : createInitialSaveData(nowMs);
  const state: AquariumState = {
    data,
    ui: {
      panel: 'none',
      selectedFishIndex: 0,
      feedFoodIndex: 0,
      feedQtyIndex: 1,
      cleanCursor: 0,
      shopCategory: 'fish',
      shopCursor: 0,
      shopScroll: 0,
      equipCursor: 0,
      decorCursor: 0,
      settingsCursor: 0,
      resetConfirmArmed: false,
      statusMessage: null,
      statusUntilMs: 0,
      offlineSummary: null,
    },
    foodParticles: [],
    bubbles: createInitialBubbles(),
    ambientParticles: createInitialAmbient(data.water.waste),
    simTimeSec: 0,
    bubbleCooldown: 0.4,
  };
  return state;
}

function createInitialBubbles(): BubbleParticle[] {
  const arr: BubbleParticle[] = [];
  for (let i = 0; i < 6; i++) {
    arr.push({
      x: 4 + ((i * 13) % (TANK_INTERIOR_W - 8)),
      y: 2 + ((i * 3) % (TANK_INTERIOR_H - 4)),
      vy: 2.2 + (i % 3) * 0.7,
      phase: i * 1.1,
      ch: i % 2 === 0 ? 'o' : '.',
    });
  }
  return arr;
}

function createInitialAmbient(waste: number) {
  const count = Math.min(18, Math.max(4, Math.round(4 + waste * 0.14)));
  const arr = [];
  for (let i = 0; i < count; i++) {
    arr.push({
      x: 2 + ((i * 17) % (TANK_INTERIOR_W - 4)),
      y: 2 + ((i * 5) % (TANK_INTERIOR_H - 5)),
      vx: (i % 2 === 0 ? 1 : -1) * (0.25 + (i % 3) * 0.12),
      vy: 0.08 + (i % 2) * 0.06,
      kind: i < waste / 8 ? ('waste' as const) : ('mote' as const),
    });
  }
  return arr;
}

function setStatus(state: AquariumState, msg: string, nowMs: number, durationMs = 3000): void {
  state.ui.statusMessage = msg;
  state.ui.statusUntilMs = nowMs + durationMs;
}

function awardCoins(state: AquariumState, amount: number): void {
  const gain = Math.max(0, Math.round(amount));
  if (gain <= 0) return;
  state.data.coins += gain;
  state.data.totalCoinsEarned += gain;
}

function refreshDailyIfNeeded(state: AquariumState, nowMs: number): void {
  const key = getDayKey(nowMs);
  if (state.data.daily.dayKey !== key) {
    const fedYesterday = state.data.daily.fedCountToday > 0;
    state.data.careStreakDays = fedYesterday ? state.data.careStreakDays + 1 : 1;
    state.data.daily = {
      dayKey: key,
      fedCountToday: 0,
      cleanedCountToday: 0,
      inspectedFishToday: false,
      tasks: createDailyTasks(),
      lastPassiveRewardMs: nowMs,
    };
  }
}

function evaluateTaskCompletions(state: AquariumState, nowMs: number): void {
  refreshDailyIfNeeded(state, nowMs);
  for (const task of state.data.daily.tasks) {
    if (task.claimed) continue;
    if (task.id === 'feed-today' && state.data.daily.fedCountToday > 0) task.completed = true;
    if (task.id === 'clean-today' && state.data.daily.cleanedCountToday > 0) task.completed = true;
    if (task.id === 'inspect-today' && state.data.daily.inspectedFishToday) task.completed = true;
    if (task.id === 'water-good' && state.data.water.cleanliness >= 80) task.completed = true;
    if (task.completed && !task.claimed) {
      task.claimed = true;
      awardCoins(state, task.rewardCoins);
      setStatus(state, `Task done: ${task.label} (+${task.rewardCoins}c)`, nowMs, 3600);
    }
  }
}

function recomputeWaterDerived(state: AquariumState, nowMs: number): void {
  const w = state.data.water;
  const filterMult = getFilterMultiplier(state.data.equipment.filter);
  w.waste = clamp(w.waste, 0, 100);
  w.algae = clamp(w.algae, 0, 100);
  w.filterCondition = clamp(w.filterCondition, 5, 100);
  const filterPenalty = (100 - w.filterCondition) * (0.2 / filterMult);
  w.cleanliness = clamp(100 - w.waste * 0.62 - w.algae * 0.38 - filterPenalty, 5, 100);
  w.clarity = clamp(100 - w.algae * 0.55 - w.waste * 0.42, 8, 100);
  w.temperatureC = getTargetWaterTemp(state.data.equipment.heater, nowMs);
  w.ammoniaPpm = Math.round(clamp((w.waste / 100) * 1.6 / filterMult, 0, 2.5) * 100) / 100;
  w.ph = Math.round(clamp(7.0 + (w.algae - w.waste) * 0.008, 6.2, 8.2) * 10) / 10;
}

/**
 * Applies real-world elapsed time safely on load / resume.
 * - Never applies negative elapsed time (handles clock rollbacks).
 * - Advances lastSimTimestampMs atomically (never double-applies).
 * - Caps catch-up at 7 days.
 * - ABSOLUTE RULE: Fish NEVER die; severe neglect causes treatable sickness only.
 */
export function applyOfflineProgression(state: AquariumState, nowMs: number): string | null {
  const prev = state.data.lastSimTimestampMs;
  if (!Number.isFinite(prev) || nowMs <= prev) {
    state.data.lastSimTimestampMs = nowMs;
    return null;
  }

  const rawSec = (nowMs - prev) / 1000;
  const elapsedSec = Math.min(MAX_OFFLINE_SEC, rawSec);
  const elapsedHours = elapsedSec / 3600;
  const elapsedDays = elapsedSec / 86400;
  state.data.lastSimTimestampMs = nowMs;

  if (elapsedSec < 60) {
    recomputeWaterDerived(state, nowMs);
    return null;
  }

  refreshDailyIfNeeded(state, nowMs);

  // Auto-feeder dispenses meals during long absences if charged
  let autoMeals = 0;
  if (state.data.equipment.autoFeeder !== 'none' && state.data.equipment.autoFeederCharges > 0 && elapsedHours >= 18) {
    const neededMeals = Math.min(
      Math.floor(elapsedHours / 20),
      state.data.equipment.autoFeederCharges
    );
    autoMeals = neededMeals;
    state.data.equipment.autoFeederCharges -= neededMeals;
  }

  const fishCount = Math.max(1, state.data.fish.length);
  const filterMult = getFilterMultiplier(state.data.equipment.filter);
  const plantBenefit = Math.min(0.45, state.data.plants.length * 0.05);

  // Water degrades gradually with time & fish bioload
  const wasteGain = elapsedDays * (8 + fishCount * 2.1) * (1 - plantBenefit) / filterMult;
  const algaeGain = elapsedDays * (6.5 + fishCount * 0.9) * (1 - plantBenefit * 0.6) / filterMult;
  const filterWear = elapsedDays * (5.2 + fishCount * 0.6) / filterMult;

  state.data.water.waste = clamp(state.data.water.waste + wasteGain, 0, 100);
  state.data.water.algae = clamp(state.data.water.algae + algaeGain, 0, 100);
  state.data.water.filterCondition = clamp(state.data.water.filterCondition - filterWear, 5, 100);
  recomputeWaterDerived(state, nowMs);

  // Plants grow slightly when lighting is good
  const lightBonus = getLightingPlantBonus(state.data.equipment.lighting);
  for (const plant of state.data.plants) {
    const def = PLANT_DEFS[plant.type];
    plant.height = clamp(plant.height + elapsedDays * 0.45 * lightBonus, def.minHeight, plant.maxHeight);
  }

  // Fish hunger, age, health, happiness, energy progression (NO DEATHS EVER)
  const netHungerDrop = Math.max(0, elapsedDays * 52 - autoMeals * 36);
  let newlySick = 0;

  for (const fish of state.data.fish) {
    const def = FISH_SPECIES[fish.species];
    fish.ageDays = Math.round((fish.ageDays + elapsedDays) * 10) / 10;
    fish.hunger = clamp(fish.hunger - netHungerDrop, 0, 100);

    if (autoMeals > 0) {
      fish.lastFedTimestampMs = nowMs;
      state.data.lastFedTimestampMs = nowMs;
    }

    const tempOk =
      state.data.water.temperatureC >= def.preferredTempMinC - 1 &&
      state.data.water.temperatureC <= def.preferredTempMaxC + 1;

    let healthDelta = 0;
    if (fish.hunger <= 15) healthDelta -= (elapsedDays * 22) / def.hardiness;
    else if (fish.hunger >= 60 && state.data.water.cleanliness >= 65) healthDelta += elapsedDays * 10;

    if (state.data.water.cleanliness < 40) healthDelta -= (elapsedDays * 18) / def.hardiness;
    if (!tempOk) healthDelta -= elapsedDays * 5;

    fish.health = clampHealth(fish.health + healthDelta);

    const happyDelta =
      (fish.hunger < 30 ? -elapsedDays * 24 : elapsedDays * 6) +
      (state.data.water.cleanliness < 50 ? -elapsedDays * 18 : 0) +
      (state.data.equipment.lighting === 'reef-bright' ? elapsedDays * 4 : 0);
    fish.happiness = clamp(fish.happiness + happyDelta, 5, 100);
    fish.energy = clamp(fish.energy + (fish.hunger < 25 ? -elapsedDays * 18 : elapsedDays * 8), 12, 100);

    if ((fish.hunger <= 10 || state.data.water.cleanliness <= 28 || fish.health < 45) && !fish.isSick) {
      fish.isSick = true;
      newlySick++;
    }
    if (fish.isSick && fish.health <= 32) {
      fish.refusesFood = true;
    } else if (fish.health >= 55 && state.data.water.cleanliness >= 50) {
      fish.refusesFood = false;
      if (fish.health >= 72 && state.data.water.cleanliness >= 60) {
        fish.isSick = false;
      }
    }
  }

  // Reward steady healthy aquarium care across elapsed days
  if (elapsedHours >= 6 && state.data.water.cleanliness >= 65 && newlySick === 0) {
    const bonus = Math.min(45, Math.max(4, Math.round(elapsedDays * (6 + state.data.fish.length * 1.5))));
    awardCoins(state, bonus);
  }

  const hrsLabel = elapsedHours >= 24 ? `${elapsedDays.toFixed(1)}d` : `${Math.round(elapsedHours * 10) / 10}h`;
  const parts = [`Away ${hrsLabel}`];
  if (autoMeals > 0) parts.push(`auto-fed ${autoMeals}x`);
  if (newlySick > 0) parts.push(`${newlySick} fish need tonic`);
  else if (state.data.water.cleanliness < 55) parts.push('water needs cleaning');
  const summary = parts.join(' | ');
  state.ui.offlineSummary = summary;
  setStatus(state, summary, nowMs, 4800);
  return summary;
}

export function feedAquarium(
  state: AquariumState,
  foodType: FoodTypeId,
  quantityIndex: number,
  nowMs: number
): boolean {
  const def = FOOD_DEFS[foodType];
  const qty = quantityIndex === 0 ? 3 : quantityIndex === 1 ? 5 : 8;
  const available = state.data.foodInventory[foodType] ?? 0;
  if (available <= 0) {
    setStatus(state, `Out of ${def.name}! Visit Shop (S).`, nowMs);
    return false;
  }

  const portionsUsed = 1;
  state.data.foodInventory[foodType] = Math.max(0, available - portionsUsed);

  // Drop food particles distributed across top surface
  const spawnCount = Math.min(qty, 10);
  for (let i = 0; i < spawnCount; i++) {
    const spread = 8 + ((i * 11 + state.simTimeSec * 7) % (TANK_INTERIOR_W - 16));
    state.foodParticles.push({
      id: `food-${state.data.nextEntityId++}`,
      type: foodType,
      x: clamp(spread, 4, TANK_INTERIOR_W - 4),
      y: 0.9 + (i % 2) * 0.4,
      vy: def.sinksToBottom ? 1.55 + (i % 3) * 0.25 : 0.7 + (i % 3) * 0.2,
      nutrition: def.nutrition * (quantityIndex === 2 ? 1.2 : quantityIndex === 0 ? 0.8 : 1.0),
      ageSec: 0,
      maxAgeSec: 28,
      sinksToBottom: def.sinksToBottom,
    });
  }

  // Only award small coin reward if fish actually needed feeding
  const hungryCount = state.data.fish.filter((f) => f.hunger < 82).length;
  if (hungryCount > 0) {
    awardCoins(state, Math.min(10, 2 + hungryCount * 2));
  }

  state.data.lastFedTimestampMs = nowMs;
  state.data.daily.fedCountToday++;
  evaluateTaskCompletions(state, nowMs);

  // Excess generous feeding adds tiny extra waste
  if (quantityIndex === 2 && state.data.fish.length <= 4) {
    state.data.water.waste = clamp(state.data.water.waste + 2.5, 0, 100);
    recomputeWaterDerived(state, nowMs);
  }

  setStatus(state, `Fed ${def.name} (${spawnCount} pieces)`, nowMs);
  return true;
}

export function cleanGlassAction(state: AquariumState, nowMs: number): void {
  const mult = getCleanerMultiplier(state.data.equipment.cleaner);
  const hadAlgae = state.data.water.algae > 6;
  state.data.water.algae = clamp(state.data.water.algae - 28 * mult, 0, 100);
  recomputeWaterDerived(state, nowMs);
  state.data.daily.cleanedCountToday++;
  if (hadAlgae) awardCoins(state, 6);
  evaluateTaskCompletions(state, nowMs);
  setStatus(state, `Scrubbed glass (clarity ${Math.round(state.data.water.clarity)}%)`, nowMs);
}

export function vacuumWasteAction(state: AquariumState, nowMs: number): void {
  const mult = getCleanerMultiplier(state.data.equipment.cleaner);
  const hadWaste = state.data.water.waste > 6;
  state.data.water.waste = clamp(state.data.water.waste - 32 * mult, 0, 100);
  recomputeWaterDerived(state, nowMs);
  state.data.daily.cleanedCountToday++;
  if (hadWaste) awardCoins(state, 7);
  evaluateTaskCompletions(state, nowMs);
  setStatus(state, `Vacuumed waste (water ${Math.round(state.data.water.cleanliness)}%)`, nowMs);
}

export function waterChangeAction(state: AquariumState, nowMs: number): void {
  const needed = state.data.water.cleanliness < 88;
  state.data.water.waste = clamp(state.data.water.waste * 0.52, 0, 100);
  state.data.water.algae = clamp(state.data.water.algae * 0.65, 0, 100);
  recomputeWaterDerived(state, nowMs);
  for (const fish of state.data.fish) {
    fish.happiness = clamp(fish.happiness + 6, 0, 100);
    if (fish.isSick && state.data.water.cleanliness >= 75) {
      fish.health = clampHealth(fish.health + 8);
      fish.refusesFood = false;
    }
  }
  state.data.daily.cleanedCountToday++;
  if (needed) awardCoins(state, 9);
  evaluateTaskCompletions(state, nowMs);
  setStatus(state, `30% water change done (${Math.round(state.data.water.cleanliness)}%)`, nowMs);
}

export function cleanFilterAction(state: AquariumState, nowMs: number): void {
  const needed = state.data.water.filterCondition < 85;
  state.data.water.filterCondition = 100;
  recomputeWaterDerived(state, nowMs);
  state.data.daily.cleanedCountToday++;
  if (needed) awardCoins(state, 6);
  evaluateTaskCompletions(state, nowMs);
  setStatus(state, 'Filter rinsed & restored to 100%', nowMs);
}

export function administerMedicineAction(state: AquariumState, nowMs: number): boolean {
  if (state.data.medicineCount <= 0) {
    setStatus(state, 'No Fish Tonic left! Buy in Shop (S).', nowMs);
    return false;
  }
  const sickFish = state.data.fish.filter((f) => f.isSick || f.health < 75 || f.refusesFood);
  if (sickFish.length === 0) {
    setStatus(state, 'All fish are already healthy!', nowMs);
    return false;
  }
  state.data.medicineCount--;
  for (const fish of sickFish) {
    fish.isSick = false;
    fish.refusesFood = false;
    fish.health = clampHealth(fish.health + 35);
    fish.happiness = clamp(fish.happiness + 18, 0, 100);
    fish.energy = clamp(fish.energy + 20, 0, 100);
  }
  setStatus(state, `Treated ${sickFish.length} fish with Fish Tonic!`, nowMs);
  return true;
}

export function refillAutoFeederAction(state: AquariumState, nowMs: number): boolean {
  const cap = getAutoFeederCapacity(state.data.equipment.autoFeeder);
  if (cap <= 0) {
    setStatus(state, 'Install an Auto-Feeder first (Shop).', nowMs);
    return false;
  }
  const needed = cap - state.data.equipment.autoFeederCharges;
  if (needed <= 0) {
    setStatus(state, 'Auto-Feeder is already full.', nowMs);
    return false;
  }
  if ((state.data.foodInventory['basic-flakes'] ?? 0) < 1) {
    setStatus(state, 'Need Basic Flakes to refill hopper.', nowMs);
    return false;
  }
  const add = Math.min(needed, state.data.foodInventory['basic-flakes']);
  state.data.foodInventory['basic-flakes'] -= add;
  state.data.equipment.autoFeederCharges += add;
  setStatus(state, `Auto-Feeder refilled (${state.data.equipment.autoFeederCharges}/${cap})`, nowMs);
  return true;
}

export function markFishInspected(state: AquariumState, nowMs: number): void {
  state.data.daily.inspectedFishToday = true;
  evaluateTaskCompletions(state, nowMs);
}

export interface ShopEntry {
  key: string;
  name: string;
  price: number;
  detail: string;
  owned: boolean;
  equipped: boolean;
  canBuy: boolean;
  buyAction: () => boolean;
}

export function getShopEntries(state: AquariumState, category: ShopCategory, nowMs: number): ShopEntry[] {
  const tier = TANK_TIER_DEFS[state.data.tankTier];

  switch (category) {
    case 'fish':
      return Object.values(FISH_SPECIES).map((sp) => ({
        key: sp.id,
        name: sp.name,
        price: sp.price,
        detail: `${sp.sizeLabel} | ${sp.temperament}`,
        owned: false,
        equipped: false,
        canBuy: state.data.fish.length < tier.maxFish && state.data.coins >= sp.price,
        buyAction: () => buyFish(state, sp.id, nowMs),
      }));

    case 'food': {
      const entries: ShopEntry[] = Object.values(FOOD_DEFS).map((food) => ({
        key: food.id,
        name: `${food.name} x${food.packSize}`,
        price: food.price,
        detail: `${food.description} (Have: ${state.data.foodInventory[food.id] ?? 0})`,
        owned: false,
        equipped: false,
        canBuy: state.data.coins >= food.price,
        buyAction: () => {
          if (state.data.coins < food.price) {
            setStatus(state, `Need ${food.price}c for ${food.name}`, nowMs);
            return false;
          }
          state.data.coins -= food.price;
          state.data.foodInventory[food.id] = (state.data.foodInventory[food.id] ?? 0) + food.packSize;
          setStatus(state, `Bought ${food.name} +${food.packSize}`, nowMs);
          return true;
        },
      }));
      entries.push({
        key: 'medicine-tonic',
        name: 'Fish Tonic (Medicine)',
        price: MEDICINE_PRICE,
        detail: `Cures sick fish & restores health. (Have: ${state.data.medicineCount})`,
        owned: false,
        equipped: false,
        canBuy: state.data.coins >= MEDICINE_PRICE,
        buyAction: () => {
          if (state.data.coins < MEDICINE_PRICE) {
            setStatus(state, `Need ${MEDICINE_PRICE}c for Fish Tonic`, nowMs);
            return false;
          }
          state.data.coins -= MEDICINE_PRICE;
          state.data.medicineCount++;
          setStatus(state, 'Bought 1 dose of Fish Tonic', nowMs);
          return true;
        },
      });
      return entries;
    }

    case 'equip':
      return EQUIPMENT_CATALOG.filter((e) => e.price > 0).map((eq) => {
        const owned = (state.data.ownedEquipment[eq.slot] ?? []).includes(eq.id);
        const equipped = state.data.equipment[eq.slot] === eq.id;
        return {
          key: `${eq.slot}:${eq.id}`,
          name: eq.name,
          price: eq.price,
          detail: `${eq.benefitLabel} - ${eq.description}`,
          owned,
          equipped,
          canBuy: owned ? !equipped : state.data.coins >= eq.price,
          buyAction: () => buyOrEquipEquipment(state, eq.slot, eq.id, nowMs),
        };
      });

    case 'plants':
      return Object.values(PLANT_DEFS).map((plant) => ({
        key: plant.id,
        name: plant.name,
        price: plant.price,
        detail: `${plant.description} (${state.data.plants.length}/${tier.maxPlants})`,
        owned: false,
        equipped: false,
        canBuy: state.data.plants.length < tier.maxPlants && state.data.coins >= plant.price,
        buyAction: () => buyPlant(state, plant.id, nowMs),
      }));

    case 'decor':
      return Object.values(DECORATION_DEFS).map((dec) => ({
        key: dec.id,
        name: dec.name,
        price: dec.price,
        detail: `${dec.description} (${state.data.decorations.length}/${tier.maxDecorations})`,
        owned: false,
        equipped: false,
        canBuy: state.data.decorations.length < tier.maxDecorations && state.data.coins >= dec.price,
        buyAction: () => buyDecoration(state, dec.id, nowMs),
      }));

    case 'substrate':
      return Object.values(SUBSTRATE_DEFS).map((sub) => {
        const owned = state.data.ownedSubstrates.includes(sub.id);
        const equipped = state.data.substrate === sub.id;
        return {
          key: sub.id,
          name: sub.name,
          price: sub.price,
          detail: sub.description,
          owned,
          equipped,
          canBuy: owned ? !equipped : state.data.coins >= sub.price,
          buyAction: () => buyOrEquipSubstrate(state, sub.id, nowMs),
        };
      });

    case 'tanks': {
      const order: TankTierId[] = ['starter-15', 'standard-30', 'deluxe-55', 'grand-90'];
      const curIdx = order.indexOf(state.data.tankTier);
      return Object.values(TANK_TIER_DEFS).map((t, idx) => ({
        key: t.id,
        name: t.name,
        price: t.price,
        detail: `Max ${t.maxFish} fish, ${t.maxPlants} plants, ${t.maxDecorations} decor`,
        owned: idx <= curIdx,
        equipped: state.data.tankTier === t.id,
        canBuy: idx > curIdx && state.data.coins >= t.price,
        buyAction: () => buyTankUpgrade(state, t.id, nowMs),
      }));
    }

    case 'themes':
      return Object.values(THEME_DEFS).map((theme) => {
        const owned = state.data.ownedThemes.includes(theme.id);
        const equipped = state.data.theme === theme.id;
        return {
          key: theme.id,
          name: theme.name,
          price: theme.price,
          detail: theme.description,
          owned,
          equipped,
          canBuy: owned ? !equipped : state.data.coins >= theme.price,
          buyAction: () => buyOrEquipTheme(state, theme.id, nowMs),
        };
      });
  }
}

export function buyFish(state: AquariumState, species: FishSpeciesId, nowMs: number): boolean {
  const sp = FISH_SPECIES[species];
  const tier = TANK_TIER_DEFS[state.data.tankTier];
  if (state.data.fish.length >= tier.maxFish) {
    setStatus(state, `Tank full (${tier.maxFish} fish max). Upgrade tank!`, nowMs);
    return false;
  }
  if (state.data.coins < sp.price) {
    setStatus(state, `Need ${sp.price}c for ${sp.name}`, nowMs);
    return false;
  }
  state.data.coins -= sp.price;
  const idNum = state.data.nextEntityId++;
  const name = pickNextFishName(state.data.fish, idNum);
  const fish = createFishEntity(`fish-${idNum}`, name, species, idNum * 13 + 7, nowMs, 1);
  state.data.fish.push(fish);
  setStatus(state, `Welcome ${name} the ${sp.name}!`, nowMs);
  return true;
}

export function buyOrEquipEquipment(
  state: AquariumState,
  slot: EquipmentSlot,
  id: string,
  nowMs: number
): boolean {
  const def = getEquipmentDef(slot, id);
  if (!def) return false;
  const ownedList = state.data.ownedEquipment[slot] ?? [];
  if (!ownedList.includes(id)) {
    if (state.data.coins < def.price) {
      setStatus(state, `Need ${def.price}c for ${def.name}`, nowMs);
      return false;
    }
    state.data.coins -= def.price;
    state.data.ownedEquipment[slot] = [...ownedList, id];
  }
  (state.data.equipment as unknown as Record<string, string | number>)[slot] = id;
  if (slot === 'filter') state.data.water.filterCondition = 100;
  if (slot === 'autoFeeder') {
    const cap = getAutoFeederCapacity(id);
    state.data.equipment.autoFeederMaxCharges = cap;
    state.data.equipment.autoFeederCharges = Math.max(state.data.equipment.autoFeederCharges, cap);
  }
  recomputeWaterDerived(state, nowMs);
  setStatus(state, `Installed ${def.name}`, nowMs);
  return true;
}

export function buyPlant(state: AquariumState, type: PlantTypeId, nowMs: number): boolean {
  const def = PLANT_DEFS[type];
  const tier = TANK_TIER_DEFS[state.data.tankTier];
  if (state.data.plants.length >= tier.maxPlants) {
    setStatus(state, `Plant slots full (${tier.maxPlants} max). Upgrade tank!`, nowMs);
    return false;
  }
  if (state.data.coins < def.price) {
    setStatus(state, `Need ${def.price}c for ${def.name}`, nowMs);
    return false;
  }
  state.data.coins -= def.price;
  const idNum = state.data.nextEntityId++;
  const x = Math.round(5 + seededRand(idNum * 19) * (TANK_INTERIOR_W - 10));
  state.data.plants.push({
    id: `plant-${idNum}`,
    type,
    x,
    height: Math.round((def.minHeight + def.maxHeight) * 0.5),
    maxHeight: def.maxHeight,
    swayPhase: idNum * 0.7,
    layer: def.layer,
  });
  setStatus(state, `Planted ${def.name}!`, nowMs);
  return true;
}

export function buyDecoration(state: AquariumState, type: DecorationTypeId, nowMs: number): boolean {
  const def = DECORATION_DEFS[type];
  const tier = TANK_TIER_DEFS[state.data.tankTier];
  if (state.data.decorations.length >= tier.maxDecorations) {
    setStatus(state, `Decor slots full (${tier.maxDecorations} max). Upgrade tank!`, nowMs);
    return false;
  }
  if (state.data.coins < def.price) {
    setStatus(state, `Need ${def.price}c for ${def.name}`, nowMs);
    return false;
  }
  state.data.coins -= def.price;
  const idNum = state.data.nextEntityId++;
  const maxX = Math.max(2, TANK_INTERIOR_W - def.width - 2);
  const x = Math.round(2 + seededRand(idNum * 29) * maxX);
  state.data.decorations.push({
    id: `decor-${idNum}`,
    type,
    x,
    enabled: true,
  });
  setStatus(state, `Placed ${def.name}!`, nowMs);
  return true;
}

export function buyOrEquipSubstrate(state: AquariumState, id: SubstrateId, nowMs: number): boolean {
  const def = SUBSTRATE_DEFS[id];
  if (!state.data.ownedSubstrates.includes(id)) {
    if (state.data.coins < def.price) {
      setStatus(state, `Need ${def.price}c for ${def.name}`, nowMs);
      return false;
    }
    state.data.coins -= def.price;
    state.data.ownedSubstrates.push(id);
  }
  state.data.substrate = id;
  setStatus(state, `Switched substrate to ${def.name}`, nowMs);
  return true;
}

export function buyOrEquipTheme(state: AquariumState, id: AquariumThemeId, nowMs: number): boolean {
  const def = THEME_DEFS[id];
  if (!state.data.ownedThemes.includes(id)) {
    if (state.data.coins < def.price) {
      setStatus(state, `Need ${def.price}c for ${def.name}`, nowMs);
      return false;
    }
    state.data.coins -= def.price;
    state.data.ownedThemes.push(id);
  }
  state.data.theme = id;
  setStatus(state, `Theme set: ${def.name}`, nowMs);
  return true;
}

export function buyTankUpgrade(state: AquariumState, tierId: TankTierId, nowMs: number): boolean {
  const order: TankTierId[] = ['starter-15', 'standard-30', 'deluxe-55', 'grand-90'];
  if (order.indexOf(tierId) <= order.indexOf(state.data.tankTier)) return false;
  const def = TANK_TIER_DEFS[tierId];
  if (state.data.coins < def.price) {
    setStatus(state, `Need ${def.price}c for ${def.name}`, nowMs);
    return false;
  }
  state.data.coins -= def.price;
  state.data.tankTier = tierId;
  state.data.water.cleanliness = clamp(state.data.water.cleanliness + 18, 0, 100);
  state.data.water.waste = clamp(state.data.water.waste * 0.7, 0, 100);
  recomputeWaterDerived(state, nowMs);
  setStatus(state, `Upgraded to ${def.name}!`, nowMs);
  return true;
}

/**
 * Advances live real-time aquarium animation, fish AI, food consumption, bubbles, and slow water drift.
 */
export function stepAquariumSimulation(
  state: AquariumState,
  dtSec: number,
  nowMs: number
): void {
  const dt = clamp(dtSec, 0, 0.5);
  if (dt <= 0 || state.data.paused) return;

  state.simTimeSec += dt;
  state.data.lastSimTimestampMs = nowMs;

  // Periodic passive wellness stipend (every 90s when fish are happy & water is clean)
  if (
    nowMs - state.data.daily.lastPassiveRewardMs >= 90000 &&
    state.data.water.cleanliness >= 70 &&
    state.data.fish.every((f) => !f.isSick)
  ) {
    state.data.daily.lastPassiveRewardMs = nowMs;
    awardCoins(state, Math.min(12, 3 + state.data.fish.length));
  }

  // Gentle real-time drift (1x real time; noticeable across hours/days)
  const filterMult = getFilterMultiplier(state.data.equipment.filter);
  const fishCount = Math.max(1, state.data.fish.length);
  const hours = dt / 3600;
  state.data.water.waste = clamp(state.data.water.waste + hours * (0.4 + fishCount * 0.12) / filterMult, 0, 100);
  state.data.water.algae = clamp(state.data.water.algae + hours * 0.35 / filterMult, 0, 100);
  state.data.water.filterCondition = clamp(state.data.water.filterCondition - hours * 0.25 / filterMult, 5, 100);
  recomputeWaterDerived(state, nowMs);

  // Food particle sinking & expiry
  for (let i = state.foodParticles.length - 1; i >= 0; i--) {
    const food = state.foodParticles[i];
    food.ageSec += dt;
    const maxBottomY = food.sinksToBottom ? 15.8 : 13.5;
    food.y = Math.min(maxBottomY, food.y + food.vy * dt);
    food.x = clamp(food.x + Math.sin(state.simTimeSec * 1.4 + i) * 0.25 * dt, 2, TANK_INTERIOR_W - 2);
    if (food.ageSec >= food.maxAgeSec) {
      // Uneaten food slightly increases tank waste
      state.data.water.waste = clamp(state.data.water.waste + 0.8, 0, 100);
      state.foodParticles.splice(i, 1);
    }
  }

  // Spawn & float bubbles
  state.bubbleCooldown -= dt;
  if (state.bubbleCooldown <= 0 && state.bubbles.length < 12) {
    state.bubbleCooldown = 0.75 + seededRand(state.simTimeSec * 13) * 1.1;
    // Favor rising from sponge filter / treasure chest / random rock
    const srcX =
      state.bubbles.length % 3 === 0
        ? 4
        : 6 + seededRand(state.simTimeSec * 31) * (TANK_INTERIOR_W - 12);
    state.bubbles.push({
      x: srcX,
      y: 15.5,
      vy: 2.0 + seededRand(state.simTimeSec * 17) * 1.2,
      phase: state.simTimeSec * 2,
      ch: seededRand(state.simTimeSec * 7) > 0.45 ? 'o' : '.',
    });
  }
  for (let i = state.bubbles.length - 1; i >= 0; i--) {
    const b = state.bubbles[i];
    b.y -= b.vy * dt;
    b.x = clamp(b.x + Math.sin(state.simTimeSec * 2.5 + b.phase) * 0.45 * dt, 1, TANK_INTERIOR_W - 2);
    if (b.y < 1.0) state.bubbles.splice(i, 1);
  }

  // Ambient water motes & waste flecks
  const desiredAmbient = Math.min(20, Math.max(4, Math.round(4 + state.data.water.waste * 0.16)));
  while (state.ambientParticles.length < desiredAmbient) {
    const idx = state.ambientParticles.length;
    state.ambientParticles.push({
      x: 2 + seededRand(state.simTimeSec * 5 + idx) * (TANK_INTERIOR_W - 4),
      y: 2 + seededRand(state.simTimeSec * 9 + idx) * 13,
      vx: (idx % 2 === 0 ? 1 : -1) * 0.35,
      vy: 0.08,
      kind: state.data.water.waste > 35 && idx % 2 === 0 ? 'waste' : 'mote',
    });
  }
  if (state.ambientParticles.length > desiredAmbient) {
    state.ambientParticles.length = desiredAmbient;
  }
  for (const m of state.ambientParticles) {
    m.x += m.vx * dt;
    m.y += Math.sin(state.simTimeSec + m.x * 0.2) * 0.12 * dt;
    if (m.x < 1) { m.x = 1; m.vx = Math.abs(m.vx); }
    if (m.x > TANK_INTERIOR_W - 2) { m.x = TANK_INTERIOR_W - 2; m.vx = -Math.abs(m.vx); }
    if (m.y < 1.5) m.y = 1.5;
    if (m.y > 15.8) m.y = 15.8;
  }

  // Fish individual AI & animation
  for (let i = 0; i < state.data.fish.length; i++) {
    stepFish(state, state.data.fish[i], i, dt, nowMs);
  }
}

function stepFish(
  state: AquariumState,
  fish: FishEntity,
  index: number,
  dt: number,
  nowMs: number
): void {
  const def = FISH_SPECIES[fish.species];
  const spriteW = getFishSpeciesWidth(fish.species);
  const maxX = Math.max(2, TANK_INTERIOR_W - spriteW - 2);
  const minDepthY = SWIM_MIN_Y + def.preferredDepthMin * (SWIM_MAX_Y - SWIM_MIN_Y);
  const maxDepthY = SWIM_MIN_Y + def.preferredDepthMax * (SWIM_MAX_Y - SWIM_MIN_Y);

  // Subtle live hunger/energy decay
  fish.hunger = clamp(fish.hunger - (dt / 3600) * 1.9, 0, 100);
  fish.eatCooldown = Math.max(0, fish.eatCooldown - dt);

  // Seek nearest food particle if willing to eat
  let chosenFood = null;
  if (!fish.refusesFood && state.foodParticles.length > 0 && fish.hunger < 98) {
    let bestDist = Infinity;
    for (const fp of state.foodParticles) {
      const dx = fp.x - (fish.x + spriteW * 0.5);
      const dy = fp.y - fish.y;
      const dist = Math.hypot(dx, dy);
      if (dist < bestDist) {
        bestDist = dist;
        chosenFood = fp;
      }
    }
  }

  if (chosenFood) {
    fish.behavior = 'chase-food';
    fish.targetFoodId = chosenFood.id;
    fish.targetX = clamp(chosenFood.x - spriteW * 0.5, 1, maxX);
    fish.targetY = clamp(chosenFood.y, SWIM_MIN_Y, SWIM_MAX_Y);
  } else {
    fish.targetFoodId = null;
    fish.behaviorTimer -= dt;
    if (fish.behaviorTimer <= 0) {
      pickNextBehavior(state, fish, index, maxX, minDepthY, maxDepthY);
    }
  }

  // Compute desired velocity
  const dx = fish.targetX - fish.x;
  const dy = fish.targetY - fish.y;
  const dist = Math.hypot(dx, dy);

  let speedMult = 1.0;
  if (fish.behavior === 'fast' || fish.behavior === 'chase-food') speedMult = 1.55;
  else if (fish.behavior === 'resting') speedMult = 0.25;
  else if (fish.behavior === 'slow' || fish.behavior === 'near-plant') speedMult = 0.55;
  if (fish.isSick) speedMult *= 0.48;

  const targetSpeed = def.baseSpeed * speedMult;
  if (dist > 0.6) {
    const desVx = (dx / dist) * targetSpeed;
    const desVy = (dy / dist) * targetSpeed * 0.6;
    const blend = Math.min(1, dt * 2.8);
    fish.vx += (desVx - fish.vx) * blend;
    fish.vy += (desVy - fish.vy) * blend;
  } else {
    fish.vx *= 1 - Math.min(1, dt * 2.0);
    fish.vy *= 1 - Math.min(1, dt * 2.0);
  }

  if (Math.abs(fish.vx) > 0.45) {
    fish.facing = fish.vx >= 0 ? 1 : -1;
  }

  fish.x = clamp(fish.x + fish.vx * dt, 1, maxX);
  const bob = Math.sin(state.simTimeSec * 1.9 + index * 1.7) * 0.18 * dt;
  fish.y = clamp(fish.y + fish.vy * dt + bob, SWIM_MIN_Y, SWIM_MAX_Y);

  // Tail animation phase driven by swim speed
  const moveSpeed = Math.hypot(fish.vx, fish.vy);
  fish.animPhase += dt * (2.6 + moveSpeed * 0.85);

  // Eat food when close!
  if (chosenFood && fish.eatCooldown <= 0) {
    const fdx = chosenFood.x - (fish.x + (fish.facing === 1 ? spriteW * 0.85 : spriteW * 0.15));
    const fdy = chosenFood.y - fish.y;
    if (Math.hypot(fdx, fdy) < 2.9) {
      const foodDef = FOOD_DEFS[chosenFood.type];
      const preferred = def.preferredFoods.includes(chosenFood.type) ? 1.25 : 1.0;
      fish.hunger = clamp(fish.hunger + chosenFood.nutrition * preferred, 0, 100);
      fish.health = clampHealth(fish.health + foodDef.healthBonus * preferred);
      fish.happiness = clamp(fish.happiness + foodDef.happinessBonus * preferred, 0, 100);
      fish.energy = clamp(fish.energy + 8, 0, 100);
      fish.lastFedTimestampMs = nowMs;
      fish.eatCooldown = 0.65;
      if (fish.isSick && fish.health >= 72) fish.isSick = false;
      const rmIdx = state.foodParticles.findIndex((p) => p.id === chosenFood!.id);
      if (rmIdx !== -1) state.foodParticles.splice(rmIdx, 1);
      fish.targetFoodId = null;
      fish.behavior = 'explore';
      fish.behaviorTimer = 2.5;
    }
  }
}

function pickNextBehavior(
  state: AquariumState,
  fish: FishEntity,
  index: number,
  maxX: number,
  minY: number,
  maxY: number
): void {
  const r = seededRand(state.simTimeSec * 19.3 + index * 31.7 + fish.x);
  const r2 = seededRand(state.simTimeSec * 7.1 + index * 13.3 + fish.y);
  const options: FishBehaviorState[] =
    fish.energy < 35 || fish.isSick
      ? ['resting', 'slow', 'near-plant']
      : ['slow', 'fast', 'explore', 'near-plant', 'glass-visit', 'social', 'resting', 'turn'];
  const next = options[Math.floor(r * options.length)];
  fish.behavior = next;
  fish.behaviorTimer = 2.5 + r2 * 4.5;

  if (next === 'near-plant' && state.data.plants.length > 0) {
    const plant = state.data.plants[Math.floor(r2 * state.data.plants.length)];
    fish.targetX = clamp(plant.x - 3, 1, maxX);
    fish.targetY = clamp(SWIM_MAX_Y - 1.5 - r * 3, minY, maxY);
  } else if (next === 'social' && state.data.fish.length > 1) {
    const other = state.data.fish[(index + 1) % state.data.fish.length];
    fish.targetX = clamp(other.x + (r2 > 0.5 ? 5 : -5), 1, maxX);
    fish.targetY = clamp(other.y + (r - 0.5) * 2, minY, maxY);
  } else if (next === 'glass-visit') {
    fish.targetX = clamp(TANK_INTERIOR_W * 0.5 - 4 + (r - 0.5) * 14, 1, maxX);
    fish.targetY = clamp(6.5 + (r2 - 0.5) * 4, minY, maxY);
  } else if (next === 'turn') {
    fish.targetX = clamp(fish.x - fish.facing * (8 + r * 12), 1, maxX);
    fish.targetY = clamp(minY + r2 * Math.max(1, maxY - minY), SWIM_MIN_Y, SWIM_MAX_Y);
  } else {
    fish.targetX = clamp(2 + r * (maxX - 2), 1, maxX);
    fish.targetY = clamp(minY + r2 * Math.max(1, maxY - minY), SWIM_MIN_Y, SWIM_MAX_Y);
  }
}

export function sanitizeSaveData(raw: Partial<AquariumSaveData>, nowMs: number): AquariumSaveData {
  const base = createInitialSaveData(nowMs);
  const validTier = raw.tankTier && raw.tankTier in TANK_TIER_DEFS ? raw.tankTier : base.tankTier;
  const validSub = raw.substrate && raw.substrate in SUBSTRATE_DEFS ? raw.substrate : base.substrate;
  const validTheme = raw.theme && raw.theme in THEME_DEFS ? raw.theme : base.theme;

  const fish: FishEntity[] = Array.isArray(raw.fish) && raw.fish.length > 0
    ? raw.fish.map((f, i) => {
        const sp = f.species && f.species in FISH_SPECIES ? f.species : 'guppy';
        const fallback = createFishEntity(f.id || `fish-${i + 1}`, f.name || `Fish ${i + 1}`, sp, i + 1, nowMs);
        return {
          ...fallback,
          ...f,
          species: sp,
          hunger: clamp(f.hunger ?? fallback.hunger, 0, 100),
          health: clampHealth(f.health ?? fallback.health), // ABSOLUTE NO-DEATH GUARANTEE
          happiness: clamp(f.happiness ?? fallback.happiness, 0, 100),
          energy: clamp(f.energy ?? fallback.energy, 0, 100),
          x: clamp(f.x ?? fallback.x, 1, TANK_INTERIOR_W - 6),
          y: clamp(f.y ?? fallback.y, SWIM_MIN_Y, SWIM_MAX_Y),
        };
      })
    : base.fish;

  return {
    ...base,
    ...raw,
    version: SAVE_VERSION,
    coins: Math.max(0, Math.round(raw.coins ?? base.coins)),
    totalCoinsEarned: Math.max(0, Math.round(raw.totalCoinsEarned ?? base.totalCoinsEarned)),
    tankTier: validTier,
    substrate: validSub,
    theme: validTheme,
    ownedThemes: Array.isArray(raw.ownedThemes) && raw.ownedThemes.length > 0 ? raw.ownedThemes : base.ownedThemes,
    ownedSubstrates: Array.isArray(raw.ownedSubstrates) && raw.ownedSubstrates.length > 0 ? raw.ownedSubstrates : base.ownedSubstrates,
    ownedEquipment: raw.ownedEquipment ? { ...base.ownedEquipment, ...raw.ownedEquipment } : base.ownedEquipment,
    foodInventory: raw.foodInventory ? { ...base.foodInventory, ...raw.foodInventory } : base.foodInventory,
    medicineCount: Math.max(0, Math.round(raw.medicineCount ?? base.medicineCount)),
    fish,
    plants: Array.isArray(raw.plants) ? raw.plants : base.plants,
    decorations: Array.isArray(raw.decorations) ? raw.decorations : base.decorations,
    water: raw.water ? { ...base.water, ...raw.water } : base.water,
    equipment: raw.equipment ? { ...base.equipment, ...raw.equipment } : base.equipment,
    daily: raw.daily ? { ...base.daily, ...raw.daily } : base.daily,
    lastSimTimestampMs: Number.isFinite(raw.lastSimTimestampMs) ? raw.lastSimTimestampMs! : nowMs,
    lastFedTimestampMs: Number.isFinite(raw.lastFedTimestampMs) ? raw.lastFedTimestampMs! : nowMs,
    nextEntityId: Math.max(10, Math.round(raw.nextEntityId ?? base.nextEntityId)),
    paused: Boolean(raw.paused),
    careStreakDays: Math.max(1, Math.round(raw.careStreakDays ?? 1)),
  };
}

export function loadAquariumSave(nowMs = Date.now()): AquariumSaveData | null {
  try {
    const raw = window.localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AquariumSaveData>;
    if (!parsed || typeof parsed !== 'object') return null;
    return sanitizeSaveData(parsed, nowMs);
  } catch {
    return null;
  }
}

export function saveAquariumData(data: AquariumSaveData): void {
  try {
    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota / restriction errors
  }
}

export function clearAquariumSave(): void {
  try {
    window.localStorage.removeItem(SAVE_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function formatTimeSince(timestampMs: number, nowMs: number): string {
  const diffSec = Math.max(0, Math.round((nowMs - timestampMs) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return `${Math.floor(diffSec / 86400)}d ago`;
}

export function getAquariumConditionLabel(state: AquariumState): string {
  const sick = state.data.fish.some((f) => f.isSick);
  if (sick) return 'NEEDS CARE';
  const w = state.data.water.cleanliness;
  if (w >= 82) return 'EXCELLENT';
  if (w >= 62) return 'GOOD';
  if (w >= 40) return 'FAIR';
  return 'DIRTY';
}

export function getDecorPlacementMaxX(width: number): number {
  return Math.max(3, TANK_INTERIOR_W - Math.max(1, width));
}

export function moveDecorOrPlantAtCursor(
  state: AquariumState,
  delta: number,
  decorWidth: number
): boolean {
  const decorCount = state.data.decorations.length;
  const plantCount = state.data.plants.length;
  const total = decorCount + plantCount;
  if (total === 0 || delta === 0) return false;

  const cursor = ((state.ui.decorCursor % total) + total) % total;
  state.ui.decorCursor = cursor;

  if (cursor < decorCount) {
    const dec = state.data.decorations[cursor];
    const width = Math.max(1, decorWidth || DECORATION_DEFS[dec.type].width);
    const maxX = getDecorPlacementMaxX(width);
    const nextX = Math.max(3, Math.min(maxX, dec.x + delta));
    if (nextX === dec.x) return false;
    dec.x = nextX;
    return true;
  }

  const plant = state.data.plants[cursor - decorCount];
  if (!plant) return false;
  const nextX = Math.max(3, Math.min(TANK_INTERIOR_W - 2, plant.x + delta));
  if (nextX === plant.x) return false;
  plant.x = nextX;
  return true;
}

export function toggleDecorAtCursor(state: AquariumState, nowMs: number): boolean {
  const decorCount = state.data.decorations.length;
  if (state.ui.decorCursor < 0 || state.ui.decorCursor >= decorCount) return false;
  const dec = state.data.decorations[state.ui.decorCursor];
  dec.enabled = !dec.enabled;
  setStatus(
    state,
    `${DECORATION_DEFS[dec.type].name}: ${dec.enabled ? 'Visible' : 'Hidden'}`,
    nowMs
  );
  return true;
}

