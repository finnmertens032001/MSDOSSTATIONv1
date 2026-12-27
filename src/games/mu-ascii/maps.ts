import type { MapDefinition, MapId, TileDef, TileKind } from './types';

export const TILE_CHAR_TO_KIND: Record<string, TileKind> = {
  ' ': 'void',
  '.': 'grass',
  ',': 'road',
  '_': 'stone-floor',
  '*': 'snow',
  ':': 'sand',
  ';': 'reef',
  '~': 'water',
  '=': 'ice',
  '-': 'cloud',
  '#': 'wall',
  'B': 'building',
  'T': 'tree',
  '^': 'rock',
  '+': 'door',
  'O': 'pillar',
  'F': 'fountain',
  'x': 'trap',
  'P': 'portal',
  '>': 'stairs-down',
  '<': 'stairs-up',
};

export const TILE_DEFS: Record<TileKind, TileDef> = {
  void:          { ch: ' ', fg: '#000000', bg: '#000000', walkable: false, transparent: false },
  grass:         { ch: '.', fg: '#2D6B33', bg: '#000000', walkable: true,  transparent: true },
  road:          { ch: '.', fg: '#998866', bg: '#000000', walkable: true,  transparent: true },
  'stone-floor': { ch: '.', fg: '#555A66', bg: '#000000', walkable: true,  transparent: true },
  snow:          { ch: '.', fg: '#99CCEE', bg: '#000000', walkable: true,  transparent: true },
  sand:          { ch: '.', fg: '#CC9944', bg: '#000000', walkable: true,  transparent: true },
  reef:          { ch: '.', fg: '#2288AA', bg: '#000000', walkable: true,  transparent: true },
  cloud:         { ch: '-', fg: '#8899BB', bg: '#000000', walkable: true,  transparent: true },
  wall:          { ch: '#', fg: '#888899', bg: '#000000', walkable: false, transparent: false },
  building:      { ch: '#', fg: '#AA6633', bg: '#000000', walkable: false, transparent: false },
  tree:          { ch: 'T', fg: '#33AA44', bg: '#000000', walkable: false, transparent: false },
  rock:          { ch: '^', fg: '#777777', bg: '#000000', walkable: false, transparent: false },
  water:         { ch: '~', fg: '#3388FF', bg: '#000000', walkable: false, transparent: true },
  ice:           { ch: '=', fg: '#66DDFF', bg: '#000000', walkable: true,  transparent: true },
  door:          { ch: '+', fg: '#CCAA55', bg: '#000000', walkable: true,  transparent: true },
  pillar:        { ch: 'O', fg: '#AAAAAA', bg: '#000000', walkable: false, transparent: false },
  fountain:      { ch: 'O', fg: '#55FFFF', bg: '#000000', walkable: false, transparent: true },
  trap:          { ch: '^', fg: '#FF5555', bg: '#000000', walkable: true,  transparent: true },
  portal:        { ch: '@', fg: '#FF55FF', bg: '#000000', walkable: true,  transparent: true },
  'stairs-down': { ch: '>', fg: '#FFFF55', bg: '#000000', walkable: true,  transparent: true },
  'stairs-up':   { ch: '<', fg: '#FFFF55', bg: '#000000', walkable: true,  transparent: true },
};

function makeGrid(w: number, h: number, fill: string): string[][] {
  return Array.from({ length: h }, () => Array.from({ length: w }, () => fill));
}

function rectFill(grid: string[][], x: number, y: number, w: number, h: number, ch: string): void {
  for (let ry = y; ry < y + h; ry++) {
    if (ry < 0 || ry >= grid.length) continue;
    for (let rx = x; rx < x + w; rx++) {
      if (rx < 0 || rx >= grid[0].length) continue;
      grid[ry][rx] = ch;
    }
  }
}

function rectBorder(grid: string[][], x: number, y: number, w: number, h: number, ch: string): void {
  for (let rx = x; rx < x + w; rx++) {
    if (y >= 0 && y < grid.length && rx >= 0 && rx < grid[0].length) grid[y][rx] = ch;
    if (y + h - 1 >= 0 && y + h - 1 < grid.length && rx >= 0 && rx < grid[0].length) grid[y + h - 1][rx] = ch;
  }
  for (let ry = y; ry < y + h; ry++) {
    if (ry >= 0 && ry < grid.length) {
      if (x >= 0 && x < grid[0].length) grid[ry][x] = ch;
      if (x + w - 1 >= 0 && x + w - 1 < grid[0].length) grid[ry][x + w - 1] = ch;
    }
  }
}

function toStrings(grid: string[][]): string[] {
  return grid.map((r) => r.join(''));
}

function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function buildLorencia(): MapDefinition {
  const w = 46;
  const h = 19;
  const g = makeGrid(w, h, '.');
  rectBorder(g, 0, 0, w, h, '#');

  // Cobble main square & cross roads
  rectFill(g, 4, 8, 38, 3, ',');
  rectFill(g, 20, 2, 6, 15, ',');
  rectFill(g, 15, 6, 16, 7, ',');

  // Central town fountain
  rectFill(g, 21, 8, 4, 3, '~');
  g[9][22] = 'F';
  g[9][23] = 'F';

  // NW: Blacksmith (Weapon & Armor)
  rectBorder(g, 4, 1, 11, 5, 'B');
  rectFill(g, 5, 2, 9, 3, '_');
  g[5][9] = '+';

  // NE: Potion & General Shop
  rectBorder(g, 31, 1, 11, 5, 'B');
  rectFill(g, 32, 2, 9, 3, '_');
  g[5][36] = '+';

  // SW: Vault & Upgrade Forge
  rectBorder(g, 4, 12, 11, 5, 'B');
  rectFill(g, 5, 13, 9, 3, '_');
  g[12][9] = '+';

  // SE: Tavern / Quest Hall
  rectBorder(g, 31, 12, 11, 5, 'B');
  rectFill(g, 32, 13, 9, 3, '_');
  g[12][36] = '+';

  // Decorative trees around outer lawns
  const trees: [number, number][] = [
    [2, 2], [2, 5], [16, 2], [29, 2], [43, 2], [43, 5],
    [2, 15], [16, 16], [29, 16], [43, 14], [43, 16],
  ];
  for (const [tx, ty] of trees) g[ty][tx] = 'T';

  // Southern gate opening to Outside Lorencia
  rectFill(g, 21, 17, 4, 2, ',');
  g[17][22] = '>';
  g[17][23] = '>';

  return {
    id: 'lorencia',
    name: 'Lorencia',
    subtitle: 'Safe Town',
    width: w,
    height: h,
    isSafeTown: true,
    minLevel: 1,
    teleportCost: 0,
    lootTier: 1,
    spawnX: 22,
    spawnY: 12,
    ambientFg: '#998866',
    borderColor: '#FFFF55',
    monsterPool: [],
    tiles: toStrings(g),
    portals: [
      { x: 22, y: 17, targetMap: 'outside-lorencia', targetX: 28, targetY: 4, label: 'Outside Lorencia', minLevel: 1 },
      { x: 23, y: 17, targetMap: 'outside-lorencia', targetX: 28, targetY: 4, label: 'Outside Lorencia', minLevel: 1 },
    ],
    npcs: [
      {
        id: 'hanzo', name: 'Hanzo', title: 'Weapon Merchant', role: 'weapon',
        glyph: 'W', color: '#FF7755', x: 7, y: 3,
        greeting: 'Fine steel forged for warriors, wizards, and elves.',
      },
      {
        id: 'pasi', name: 'Pasi', title: 'Armor Merchant', role: 'armor',
        glyph: 'A', color: '#55AAFF', x: 11, y: 3,
        greeting: 'Sturdy shields and armor keep you breathing out there.',
      },
      {
        id: 'amy', name: 'Amy', title: 'Potion Merchant', role: 'potion',
        glyph: 'P', color: '#55FF66', x: 34, y: 3,
        greeting: 'Stock up on healing and mana potions before you hunt!',
      },
      {
        id: 'liam', name: 'Liam', title: 'General Merchant', role: 'general',
        glyph: 'G', color: '#FFFF55', x: 38, y: 3,
        greeting: 'I buy all unwanted loot and stock rare rings & blessings.',
      },
      {
        id: 'vault-keeper', name: 'Barton', title: 'Vault Keeper', role: 'vault',
        glyph: 'V', color: '#CCCCCC', x: 7, y: 14,
        greeting: 'Store your spare sets, jewels, and treasures safely here.',
      },
      {
        id: 'chaos-master', name: 'Goblin Master', title: 'Upgrade Master', role: 'upgrade',
        glyph: 'U', color: '#FF55FF', x: 11, y: 14,
        greeting: 'Bring Jewel of Bless or Soul to enhance your gear to +9!',
      },
      {
        id: 'teleport-master', name: 'Lyra', title: 'Teleport Master', role: 'teleport',
        glyph: 'T', color: '#55FFFF', x: 24, y: 12,
        greeting: 'I can warp you to any unlocked hunting ground across MU.',
      },
      {
        id: 'quest-captain', name: 'Captain Alex', title: 'Quest Captain', role: 'quest',
        glyph: 'Q', color: '#FFAA33', x: 36, y: 14,
        greeting: 'Complete bounties for extra EXP, Zen, and rare jewels!',
      },
    ],
    spawns: [],
  };
}

function buildOutsideLorencia(): MapDefinition {
  const w = 58;
  const h = 34;
  const g = makeGrid(w, h, '.');
  const rng = seeded(101);
  rectBorder(g, 0, 0, w, h, '#');

  // Dirt road running north->south and branching east->west
  rectFill(g, 26, 2, 4, 29, ',');
  rectFill(g, 6, 15, 46, 3, ',');

  // Peaceful pond in southwest
  rectFill(g, 8, 22, 10, 6, '~');
  rectFill(g, 10, 21, 6, 8, '~');

  // Scattered trees & boulders keeping roads clear
  for (let y = 2; y < h - 2; y++) {
    for (let x = 2; x < w - 2; x++) {
      if (g[y][x] !== '.') continue;
      if (x > 22 && x < 34 && y < 8) continue;
      const r = rng();
      if (r < 0.085) g[y][x] = 'T';
      else if (r < 0.11) g[y][x] = '^';
    }
  }

  // Northern return gate to Lorencia town
  g[2][28] = '<';
  g[2][27] = '<';

  // Eastern dungeon entrance staircase
  rectBorder(g, 48, 12, 7, 7, '#');
  rectFill(g, 49, 13, 5, 5, '_');
  g[15][48] = '+';
  g[15][52] = '>';

  return {
    id: 'outside-lorencia',
    name: 'Outside Lorencia',
    subtitle: 'Beginner Fields (Lv 1-6)',
    width: w,
    height: h,
    isSafeTown: false,
    minLevel: 1,
    teleportCost: 0,
    lootTier: 1,
    spawnX: 28,
    spawnY: 5,
    ambientFg: '#2D6B33',
    borderColor: '#55FF66',
    monsterPool: ['goblin', 'spider', 'wolf'],
    tiles: toStrings(g),
    portals: [
      { x: 28, y: 2, targetMap: 'lorencia', targetX: 22, targetY: 15, label: 'Lorencia Town', minLevel: 1 },
      { x: 27, y: 2, targetMap: 'lorencia', targetX: 22, targetY: 15, label: 'Lorencia Town', minLevel: 1 },
      { x: 52, y: 15, targetMap: 'dungeon', targetX: 5, targetY: 5, label: 'Dungeon (Lv 6+)', minLevel: 6 },
    ],
    npcs: [],
    spawns: [
      { monsterId: 'goblin', x: 14, y: 9, radius: 6, count: 6 },
      { monsterId: 'goblin', x: 40, y: 9, radius: 6, count: 6 },
      { monsterId: 'spider', x: 39, y: 24, radius: 7, count: 6 },
      { monsterId: 'wolf', x: 16, y: 18, radius: 6, count: 4 },
      { monsterId: 'wolf', x: 42, y: 20, radius: 5, count: 3 },
    ],
  };
}

function buildDungeon(): MapDefinition {
  const w = 56;
  const h = 34;
  const g = makeGrid(w, h, '#');

  // Connected carved stone chambers & wide corridors
  rectFill(g, 3, 3, 12, 9, '_');     // Entry hall
  rectFill(g, 19, 4, 15, 8, '_');    // North crypt
  rectFill(g, 39, 3, 13, 10, '_');   // East gallery
  rectFill(g, 6, 17, 14, 11, '_');   // SW tomb
  rectFill(g, 24, 16, 12, 10, '_');  // Central vault
  rectFill(g, 41, 18, 12, 12, '_');  // Boss sanctum

  // Corridors connecting chambers
  rectFill(g, 14, 6, 6, 3, '_');
  rectFill(g, 33, 6, 7, 3, '_');
  rectFill(g, 8, 11, 3, 7, '_');
  rectFill(g, 28, 11, 3, 6, '_');
  rectFill(g, 19, 20, 6, 3, '_');
  rectFill(g, 35, 21, 7, 3, '_');
  rectFill(g, 45, 12, 3, 7, '_');

  // Pillars & floor traps
  g[6][24] = 'O'; g[6][28] = 'O';
  g[9][24] = 'O'; g[9][28] = 'O';
  g[20][28] = 'O'; g[20][31] = 'O';
  g[7][16] = 'x'; g[19][22] = 'x'; g[22][38] = 'x';

  g[4][4] = '<';
  g[26][49] = '>';

  return {
    id: 'dungeon',
    name: 'Dungeon',
    subtitle: 'Stone Crypts (Lv 6-14)',
    width: w,
    height: h,
    isSafeTown: false,
    minLevel: 6,
    teleportCost: 150,
    lootTier: 2,
    spawnX: 6,
    spawnY: 6,
    ambientFg: '#777788',
    borderColor: '#AAAAAA',
    monsterPool: ['skeleton', 'zombie', 'ghost', 'skeleton-lord'],
    tiles: toStrings(g),
    portals: [
      { x: 4, y: 4, targetMap: 'outside-lorencia', targetX: 50, targetY: 15, label: 'Outside Lorencia', minLevel: 1 },
      { x: 49, y: 26, targetMap: 'devias', targetX: 8, targetY: 16, label: 'Devias (Lv 14+)', minLevel: 14 },
    ],
    npcs: [],
    spawns: [
      { monsterId: 'skeleton', x: 26, y: 8, radius: 5, count: 5 },
      { monsterId: 'zombie', x: 12, y: 22, radius: 5, count: 5 },
      { monsterId: 'skeleton', x: 30, y: 21, radius: 4, count: 4 },
      { monsterId: 'ghost', x: 45, y: 7, radius: 4, count: 4 },
      { monsterId: 'skeleton-lord', x: 47, y: 24, radius: 2, count: 1 },
    ],
  };
}

function buildDevias(): MapDefinition {
  const w = 56;
  const h = 32;
  const g = makeGrid(w, h, '*');
  const rng = seeded(202);
  rectBorder(g, 0, 0, w, h, '#');

  // Frozen highway + central ice lake
  rectFill(g, 4, 14, 48, 4, '_');
  rectFill(g, 20, 6, 16, 6, '=');
  rectFill(g, 22, 20, 14, 7, '=');

  for (let y = 2; y < h - 2; y++) {
    for (let x = 2; x < w - 2; x++) {
      if (g[y][x] !== '*') continue;
      const r = rng();
      if (r < 0.08) g[y][x] = 'T';
      else if (r < 0.12) g[y][x] = '^';
    }
  }
  g[15][5] = '<';
  g[15][50] = '>';

  return {
    id: 'devias',
    name: 'Devias',
    subtitle: 'Frozen Frontier (Lv 14-22)',
    width: w,
    height: h,
    isSafeTown: false,
    minLevel: 14,
    teleportCost: 400,
    lootTier: 3,
    spawnX: 8,
    spawnY: 16,
    ambientFg: '#99CCEE',
    borderColor: '#55FFFF',
    monsterPool: ['yeti', 'ice-archer', 'ice-queen'],
    tiles: toStrings(g),
    portals: [
      { x: 5, y: 15, targetMap: 'lorencia', targetX: 22, targetY: 12, label: 'Lorencia Town', minLevel: 1 },
      { x: 50, y: 15, targetMap: 'lost-tower', targetX: 6, targetY: 15, label: 'Lost Tower (Lv 22+)', minLevel: 22 },
    ],
    npcs: [],
    spawns: [
      { monsterId: 'yeti', x: 16, y: 8, radius: 5, count: 4 },
      { monsterId: 'ice-archer', x: 30, y: 9, radius: 5, count: 4 },
      { monsterId: 'yeti', x: 18, y: 23, radius: 5, count: 4 },
      { monsterId: 'ice-archer', x: 40, y: 22, radius: 5, count: 4 },
      { monsterId: 'ice-queen', x: 45, y: 9, radius: 2, count: 1 },
    ],
  };
}

function buildLostTower(): MapDefinition {
  const w = 54;
  const h = 32;
  const g = makeGrid(w, h, '#');

  rectFill(g, 3, 12, 12, 8, '_');
  rectFill(g, 18, 4, 16, 24, '_');
  rectFill(g, 37, 6, 14, 20, '_');
  rectFill(g, 14, 14, 5, 4, '_');
  rectFill(g, 33, 14, 5, 4, '_');

  // Dramatic tower pillars
  for (let py = 7; py <= 23; py += 5) {
    g[py][22] = 'O'; g[py][29] = 'O';
  }
  g[15][4] = '<';
  g[15][49] = '>';

  return {
    id: 'lost-tower',
    name: 'Lost Tower',
    subtitle: 'Burning Citadel (Lv 22-30)',
    width: w,
    height: h,
    isSafeTown: false,
    minLevel: 22,
    teleportCost: 800,
    lootTier: 4,
    spawnX: 6,
    spawnY: 15,
    ambientFg: '#FF8844',
    borderColor: '#FF5555',
    monsterPool: ['orc', 'dark-knight-mob', 'balrog'],
    tiles: toStrings(g),
    portals: [
      { x: 4, y: 15, targetMap: 'devias', targetX: 48, targetY: 15, label: 'Devias', minLevel: 14 },
      { x: 49, y: 15, targetMap: 'atlans', targetX: 6, targetY: 15, label: 'Atlans (Lv 30+)', minLevel: 30 },
    ],
    npcs: [],
    spawns: [
      { monsterId: 'orc', x: 25, y: 9, radius: 5, count: 5 },
      { monsterId: 'dark-knight-mob', x: 26, y: 21, radius: 5, count: 5 },
      { monsterId: 'dark-knight-mob', x: 42, y: 10, radius: 4, count: 3 },
      { monsterId: 'balrog', x: 44, y: 20, radius: 2, count: 1 },
    ],
  };
}

function buildAtlans(): MapDefinition {
  const w = 56;
  const h = 32;
  const g = makeGrid(w, h, ';');
  const rng = seeded(404);
  rectBorder(g, 0, 0, w, h, '#');

  rectFill(g, 4, 14, 48, 4, '_');
  rectFill(g, 18, 4, 12, 8, '~');
  rectFill(g, 32, 20, 12, 8, '~');

  for (let y = 2; y < h - 2; y++) {
    for (let x = 2; x < w - 2; x++) {
      if (g[y][x] !== ';') continue;
      if (rng() < 0.08) g[y][x] = '^';
    }
  }
  g[15][5] = '<';
  g[15][50] = '>';

  return {
    id: 'atlans',
    name: 'Atlans',
    subtitle: 'Sunken Reef (Lv 30-38)',
    width: w,
    height: h,
    isSafeTown: false,
    minLevel: 30,
    teleportCost: 1400,
    lootTier: 4,
    spawnX: 8,
    spawnY: 16,
    ambientFg: '#33AACC',
    borderColor: '#3388FF',
    monsterPool: ['bahamut', 'valkyrie', 'hydra'],
    tiles: toStrings(g),
    portals: [
      { x: 5, y: 15, targetMap: 'lost-tower', targetX: 46, targetY: 15, label: 'Lost Tower', minLevel: 22 },
      { x: 50, y: 15, targetMap: 'tarkan', targetX: 6, targetY: 15, label: 'Tarkan (Lv 38+)', minLevel: 38 },
    ],
    npcs: [],
    spawns: [
      { monsterId: 'bahamut', x: 16, y: 22, radius: 6, count: 5 },
      { monsterId: 'valkyrie', x: 38, y: 9, radius: 5, count: 5 },
      { monsterId: 'bahamut', x: 25, y: 15, radius: 4, count: 3 },
      { monsterId: 'hydra', x: 46, y: 24, radius: 2, count: 1 },
    ],
  };
}

function buildTarkan(): MapDefinition {
  const w = 56;
  const h = 32;
  const g = makeGrid(w, h, ':');
  const rng = seeded(505);
  rectBorder(g, 0, 0, w, h, '#');

  rectFill(g, 4, 14, 48, 4, ',');
  for (let y = 2; y < h - 2; y++) {
    for (let x = 2; x < w - 2; x++) {
      if (g[y][x] !== ':') continue;
      if (rng() < 0.075) g[y][x] = '^';
    }
  }
  g[15][5] = '<';
  g[15][50] = '>';

  return {
    id: 'tarkan',
    name: 'Tarkan',
    subtitle: 'Scorched Wastes (Lv 38-46)',
    width: w,
    height: h,
    isSafeTown: false,
    minLevel: 38,
    teleportCost: 2200,
    lootTier: 5,
    spawnX: 8,
    spawnY: 16,
    ambientFg: '#CC9944',
    borderColor: '#FFAA33',
    monsterPool: ['mutant', 'tantallos'],
    tiles: toStrings(g),
    portals: [
      { x: 5, y: 15, targetMap: 'atlans', targetX: 46, targetY: 15, label: 'Atlans', minLevel: 30 },
      { x: 50, y: 15, targetMap: 'icarus', targetX: 6, targetY: 15, label: 'Icarus (Lv 46+)', minLevel: 46 },
    ],
    npcs: [],
    spawns: [
      { monsterId: 'mutant', x: 18, y: 8, radius: 6, count: 5 },
      { monsterId: 'mutant', x: 30, y: 23, radius: 6, count: 5 },
      { monsterId: 'mutant', x: 42, y: 9, radius: 5, count: 4 },
      { monsterId: 'tantallos', x: 45, y: 22, radius: 2, count: 1 },
    ],
  };
}

function buildIcarus(): MapDefinition {
  const w = 54;
  const h = 30;
  const g = makeGrid(w, h, ' ');

  // Sky islands connected by narrow aerial bridges over empty sky void
  rectFill(g, 3, 10, 12, 10, '-');
  rectFill(g, 19, 6, 15, 18, '-');
  rectFill(g, 38, 7, 13, 16, '-');
  rectFill(g, 14, 13, 6, 4, '_');
  rectFill(g, 33, 13, 6, 4, '_');

  g[15][4] = '<';
  return {
    id: 'icarus',
    name: 'Icarus',
    subtitle: 'Sky Citadel (Lv 46+)',
    width: w,
    height: h,
    isSafeTown: false,
    minLevel: 46,
    teleportCost: 3400,
    lootTier: 6,
    spawnX: 6,
    spawnY: 15,
    ambientFg: '#BBCCFF',
    borderColor: '#FF77FF',
    monsterPool: ['drake', 'great-dragon'],
    tiles: toStrings(g),
    portals: [
      { x: 4, y: 15, targetMap: 'tarkan', targetX: 46, targetY: 15, label: 'Tarkan', minLevel: 38 },
    ],
    npcs: [],
    spawns: [
      { monsterId: 'drake', x: 26, y: 10, radius: 5, count: 4 },
      { monsterId: 'drake', x: 26, y: 20, radius: 5, count: 4 },
      { monsterId: 'great-dragon', x: 44, y: 15, radius: 2, count: 1 },
    ],
  };
}

export const MAP_DEFS: Record<MapId, MapDefinition> = {
  lorencia: buildLorencia(),
  'outside-lorencia': buildOutsideLorencia(),
  dungeon: buildDungeon(),
  devias: buildDevias(),
  'lost-tower': buildLostTower(),
  atlans: buildAtlans(),
  tarkan: buildTarkan(),
  icarus: buildIcarus(),
};

export const MAP_ORDER: readonly MapId[] = [
  'lorencia',
  'outside-lorencia',
  'dungeon',
  'devias',
  'lost-tower',
  'atlans',
  'tarkan',
  'icarus',
];

export function getTileKind(map: MapDefinition, x: number, y: number): TileKind {
  if (x < 0 || y < 0 || x >= map.width || y >= map.height) return 'void';
  const ch = map.tiles[y]?.[x] ?? ' ';
  return TILE_CHAR_TO_KIND[ch] ?? 'void';
}

export function isTileWalkable(map: MapDefinition, x: number, y: number): boolean {
  const kind = getTileKind(map, x, y);
  return TILE_DEFS[kind].walkable;
}
