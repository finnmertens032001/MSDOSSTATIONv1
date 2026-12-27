import type { MonsterTemplate, QuestDef } from './types';

export const MONSTER_TEMPLATES: Record<string, MonsterTemplate> = {
  // ---- Outside Lorencia (Lv 1-6) ----
  goblin: {
    id: 'goblin', name: 'Goblin', glyph: 'g', color: '#55FF66',
    level: 1, maxHp: 38, damage: 7, defense: 2, expReward: 28,
    zenMin: 12, zenMax: 32, speed: 1.15, aggroRange: 6, attackRange: 1,
    behavior: 'melee', fireRes: 0, iceRes: 0, dropChance: 0.34, jewelChance: 0.015,
  },
  spider: {
    id: 'spider', name: 'Spider', glyph: 's', color: '#BBAA55',
    level: 2, maxHp: 48, damage: 9, defense: 3, expReward: 38,
    zenMin: 16, zenMax: 42, speed: 1.35, aggroRange: 7, attackRange: 1,
    behavior: 'fast', fireRes: -10, iceRes: 0, dropChance: 0.36, jewelChance: 0.02,
  },
  wolf: {
    id: 'wolf', name: 'Budgie Wolf', glyph: 'o', color: '#CCCCCC',
    level: 4, maxHp: 78, damage: 14, defense: 5, expReward: 62,
    zenMin: 26, zenMax: 65, speed: 1.75, aggroRange: 8, attackRange: 1,
    behavior: 'fast', fireRes: 0, iceRes: 10, dropChance: 0.38, jewelChance: 0.03,
  },

  // ---- Dungeon (Lv 6-14) ----
  skeleton: {
    id: 'skeleton', name: 'Skeleton', glyph: 'S', color: '#EEEEEE',
    level: 7, maxHp: 135, damage: 22, defense: 9, expReward: 105,
    zenMin: 48, zenMax: 110, speed: 1.25, aggroRange: 7, attackRange: 1,
    behavior: 'melee', fireRes: 5, iceRes: 15, dropChance: 0.42, jewelChance: 0.045,
  },
  zombie: {
    id: 'zombie', name: 'Zombie', glyph: 'z', color: '#77AA55',
    level: 9, maxHp: 195, damage: 27, defense: 13, expReward: 135,
    zenMin: 65, zenMax: 140, speed: 0.85, aggroRange: 6, attackRange: 1,
    behavior: 'tank', fireRes: -10, iceRes: 10, dropChance: 0.42, jewelChance: 0.05,
  },
  ghost: {
    id: 'ghost', name: 'Ghost', glyph: 'h', color: '#77CCFF',
    level: 11, maxHp: 170, damage: 31, defense: 11, expReward: 165,
    zenMin: 75, zenMax: 165, speed: 1.55, aggroRange: 8, attackRange: 2,
    behavior: 'caster', fireRes: 10, iceRes: 25, dropChance: 0.45, jewelChance: 0.06,
  },
  'skeleton-lord': {
    id: 'skeleton-lord', name: 'Skeleton Lord', glyph: 'L', color: '#FFFF55',
    level: 14, maxHp: 460, damage: 44, defense: 18, expReward: 420,
    zenMin: 240, zenMax: 480, speed: 1.15, aggroRange: 9, attackRange: 2,
    behavior: 'boss', fireRes: 15, iceRes: 25, dropChance: 0.92, jewelChance: 0.30,
    isBoss: true,
  },

  // ---- Devias (Lv 14-22) ----
  yeti: {
    id: 'yeti', name: 'Snow Yeti', glyph: 'Y', color: '#CCEEFF',
    level: 15, maxHp: 320, damage: 42, defense: 18, expReward: 250,
    zenMin: 120, zenMax: 240, speed: 1.15, aggroRange: 7, attackRange: 1,
    behavior: 'tank', fireRes: -15, iceRes: 40, dropChance: 0.45, jewelChance: 0.07,
  },
  'ice-archer': {
    id: 'ice-archer', name: 'Frost Archer', glyph: 'f', color: '#55FFFF',
    level: 17, maxHp: 280, damage: 48, defense: 16, expReward: 295,
    zenMin: 140, zenMax: 290, speed: 1.4, aggroRange: 8, attackRange: 3,
    behavior: 'ranged', fireRes: -10, iceRes: 35, dropChance: 0.46, jewelChance: 0.08,
  },
  'ice-queen': {
    id: 'ice-queen', name: 'Ice Queen', glyph: 'Q', color: '#99FFFF',
    level: 21, maxHp: 780, damage: 66, defense: 26, expReward: 690,
    zenMin: 420, zenMax: 780, speed: 1.25, aggroRange: 9, attackRange: 3,
    behavior: 'boss', fireRes: -5, iceRes: 55, dropChance: 0.95, jewelChance: 0.38,
    isBoss: true,
  },

  // ---- Lost Tower (Lv 22-30) ----
  orc: {
    id: 'orc', name: 'Shadow Orc', glyph: 'O', color: '#FF8844',
    level: 23, maxHp: 510, damage: 62, defense: 28, expReward: 410,
    zenMin: 210, zenMax: 410, speed: 1.2, aggroRange: 7, attackRange: 1,
    behavior: 'tank', fireRes: 15, iceRes: 10, dropChance: 0.48, jewelChance: 0.09,
  },
  'dark-knight-mob': {
    id: 'dark-knight-mob', name: 'Death Knight', glyph: 'K', color: '#FF5555',
    level: 26, maxHp: 640, damage: 76, defense: 34, expReward: 520,
    zenMin: 260, zenMax: 520, speed: 1.45, aggroRange: 8, attackRange: 1,
    behavior: 'melee', fireRes: 20, iceRes: 15, dropChance: 0.52, jewelChance: 0.12,
  },
  balrog: {
    id: 'balrog', name: 'Balrog', glyph: 'B', color: '#FF3333',
    level: 29, maxHp: 1380, damage: 98, defense: 42, expReward: 1120,
    zenMin: 680, zenMax: 1200, speed: 1.25, aggroRange: 9, attackRange: 2,
    behavior: 'boss', fireRes: 55, iceRes: 0, dropChance: 1.0, jewelChance: 0.46,
    isBoss: true,
  },

  // ---- Atlans (Lv 30-38) ----
  bahamut: {
    id: 'bahamut', name: 'Bahamut', glyph: 'b', color: '#55AAFF',
    level: 31, maxHp: 820, damage: 88, defense: 42, expReward: 680,
    zenMin: 340, zenMax: 650, speed: 1.5, aggroRange: 8, attackRange: 1,
    behavior: 'fast', fireRes: 25, iceRes: 25, dropChance: 0.5, jewelChance: 0.12,
  },
  valkyrie: {
    id: 'valkyrie', name: 'Valkyrie', glyph: 'V', color: '#77EEFF',
    level: 34, maxHp: 940, damage: 102, defense: 46, expReward: 810,
    zenMin: 410, zenMax: 780, speed: 1.4, aggroRange: 8, attackRange: 3,
    behavior: 'ranged', fireRes: 20, iceRes: 35, dropChance: 0.52, jewelChance: 0.14,
  },
  hydra: {
    id: 'hydra', name: 'Sea Hydra', glyph: 'H', color: '#33FFFF',
    level: 37, maxHp: 2100, damage: 126, defense: 54, expReward: 1750,
    zenMin: 950, zenMax: 1700, speed: 1.2, aggroRange: 9, attackRange: 3,
    behavior: 'boss', fireRes: 30, iceRes: 50, dropChance: 1.0, jewelChance: 0.55,
    isBoss: true,
  },

  // ---- Tarkan (Lv 38-46) ----
  mutant: {
    id: 'mutant', name: 'Sand Mutant', glyph: 'M', color: '#EEAA44',
    level: 39, maxHp: 1250, damage: 118, defense: 58, expReward: 1020,
    zenMin: 520, zenMax: 980, speed: 1.3, aggroRange: 8, attackRange: 1,
    behavior: 'tank', fireRes: 35, iceRes: 10, dropChance: 0.54, jewelChance: 0.15,
  },
  tantallos: {
    id: 'tantallos', name: 'Tantallos', glyph: 'T', color: '#FF7733',
    level: 44, maxHp: 2950, damage: 154, defense: 68, expReward: 2450,
    zenMin: 1400, zenMax: 2400, speed: 1.3, aggroRange: 9, attackRange: 2,
    behavior: 'boss', fireRes: 60, iceRes: 10, dropChance: 1.0, jewelChance: 0.62,
    isBoss: true,
  },

  // ---- Icarus (Lv 46+) ----
  drake: {
    id: 'drake', name: 'Sky Drake', glyph: 'd', color: '#FF77FF',
    level: 47, maxHp: 1750, damage: 148, defense: 74, expReward: 1520,
    zenMin: 780, zenMax: 1450, speed: 1.65, aggroRange: 9, attackRange: 2,
    behavior: 'fast', fireRes: 40, iceRes: 30, dropChance: 0.58, jewelChance: 0.18,
  },
  'great-dragon': {
    id: 'great-dragon', name: 'Great Dragon', glyph: 'D', color: '#FF5555',
    level: 52, maxHp: 4600, damage: 196, defense: 88, expReward: 4200,
    zenMin: 2600, zenMax: 4400, speed: 1.4, aggroRange: 10, attackRange: 3,
    behavior: 'boss', fireRes: 65, iceRes: 35, dropChance: 1.0, jewelChance: 0.85,
    isBoss: true,
  },
};

export const QUEST_DEFS: readonly QuestDef[] = [
  {
    id: 'kill-goblins',
    title: 'Clear Out Goblins',
    description: 'Defeat 8 Goblins outside Lorencia.',
    kind: 'kill',
    targetId: 'goblin',
    targetCount: 8,
    rewardExp: 240,
    rewardZen: 220,
    rewardItemTemplate: 'hp-potion',
  },
  {
    id: 'collect-potions',
    title: 'Stock Up Supplies',
    description: 'Hold at least 8 Health Potions.',
    kind: 'collect-potion',
    targetCount: 8,
    rewardExp: 120,
    rewardZen: 150,
  },
  {
    id: 'reach-lv10',
    title: 'Seasoned Adventurer',
    description: 'Reach character Level 10.',
    kind: 'level',
    targetCount: 10,
    rewardExp: 650,
    rewardZen: 600,
    rewardItemTemplate: 'jewel-bless',
  },
  {
    id: 'visit-dungeon',
    title: 'Enter the Dungeon',
    description: 'Descend into the stone Dungeon.',
    kind: 'visit-map',
    targetId: 'dungeon',
    targetCount: 1,
    rewardExp: 450,
    rewardZen: 400,
  },
  {
    id: 'find-rare',
    title: 'Treasure Hunter',
    description: 'Obtain a Rare or better item.',
    kind: 'find-rare',
    targetCount: 1,
    rewardExp: 500,
    rewardZen: 500,
    rewardItemTemplate: 'jewel-soul',
  },
  {
    id: 'slay-skel-lord',
    title: 'Bane of the Crypt',
    description: 'Defeat the Skeleton Lord boss.',
    kind: 'kill',
    targetId: 'skeleton-lord',
    targetCount: 1,
    rewardExp: 1200,
    rewardZen: 1500,
    rewardItemTemplate: 'dragon-sword',
  },
];
