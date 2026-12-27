import type {
  CharacterClassId,
  EquipmentSetDef,
  EquipmentSetId,
  EquipmentSlotId,
  ItemBonusStats,
  ItemCategory,
  ItemInstance,
  ItemRarity,
  WeaponCategory,
} from './types';

export interface ItemTemplate {
  id: string;
  name: string;
  category: ItemCategory;
  weaponType?: WeaponCategory;
  glyph: string;
  color: string;
  baseAtk?: number;
  baseMagAtk?: number;
  baseDef?: number;
  reqLevel: number;
  reqStr: number;
  reqAgi: number;
  reqEne: number;
  classRestrict?: readonly CharacterClassId[];
  setId?: EquipmentSetId;
  bonuses?: ItemBonusStats;
  price: number;
  tier: number; // 1..6 for loot tables
  description: string;
  stackable?: boolean;
}

export const EQUIPMENT_SETS: Record<EquipmentSetId, EquipmentSetDef> = {
  dragon: {
    id: 'dragon',
    name: 'Dragon Set',
    color: '#FF5555',
    pieceTemplates: ['dragon-helm', 'dragon-armor', 'dragon-gloves', 'dragon-pants', 'dragon-boots'],
    tiers: [
      { pieces: 2, label: '+5 STR', stats: { str: 5 } },
      { pieces: 3, label: '+8% DEF', stats: { defPct: 8 } },
      { pieces: 5, label: '+12% HP, +6% Crit', stats: { maxHpPct: 12, critPct: 6 } },
    ],
  },
  legendary: {
    id: 'legendary',
    name: 'Legendary Set',
    color: '#55AAFF',
    pieceTemplates: ['legendary-helm', 'legendary-armor', 'legendary-gloves', 'legendary-pants', 'legendary-boots'],
    tiers: [
      { pieces: 2, label: '+6 ENE', stats: { ene: 6 } },
      { pieces: 3, label: '+14 Mag ATK', stats: { magAtk: 14 } },
      { pieces: 5, label: '+50 MP, +8% Crit', stats: { maxMp: 50, critPct: 8 } },
    ],
  },
  guardian: {
    id: 'guardian',
    name: 'Guardian Set',
    color: '#55FF66',
    pieceTemplates: ['guardian-helm', 'guardian-armor', 'guardian-gloves', 'guardian-pants', 'guardian-boots'],
    tiers: [
      { pieces: 2, label: '+6 AGI', stats: { agi: 6 } },
      { pieces: 3, label: '+8% Evade', stats: { evadePct: 8 } },
      { pieces: 5, label: '+10% DEF, +10% HP', stats: { defPct: 10, maxHpPct: 10 } },
    ],
  },
  'storm-crow': {
    id: 'storm-crow',
    name: 'Storm Crow Set',
    color: '#FF77FF',
    pieceTemplates: ['crow-helm', 'crow-armor', 'crow-gloves', 'crow-pants', 'crow-boots'],
    tiers: [
      { pieces: 2, label: '+4 STR, +4 ENE', stats: { str: 4, ene: 4 } },
      { pieces: 3, label: '+10 ATK, +10 Mag', stats: { atk: 10, magAtk: 10 } },
      { pieces: 5, label: '+10% HP, +8% Crit', stats: { maxHpPct: 10, critPct: 8 } },
    ],
  },
};

export const ITEM_TEMPLATES: Record<string, ItemTemplate> = {
  // ---- Consumables & Jewels ----
  'hp-potion': {
    id: 'hp-potion',
    name: 'Health Potion',
    category: 'potion-hp',
    glyph: '!',
    color: '#FF5555',
    reqLevel: 1, reqStr: 0, reqAgi: 0, reqEne: 0,
    price: 20, tier: 1, stackable: true,
    description: 'Restores 75 HP instantly.',
  },
  'mp-potion': {
    id: 'mp-potion',
    name: 'Mana Potion',
    category: 'potion-mp',
    glyph: '!',
    color: '#55AAFF',
    reqLevel: 1, reqStr: 0, reqAgi: 0, reqEne: 0,
    price: 25, tier: 1, stackable: true,
    description: 'Restores 60 MP instantly.',
  },
  'scroll-town': {
    id: 'scroll-town',
    name: 'Town Portal',
    category: 'scroll-town',
    glyph: '?',
    color: '#FFFF55',
    reqLevel: 1, reqStr: 0, reqAgi: 0, reqEne: 0,
    price: 45, tier: 1, stackable: true,
    description: 'Teleports directly back to Lorencia.',
  },
  'jewel-bless': {
    id: 'jewel-bless',
    name: 'Jewel of Bless',
    category: 'jewel-bless',
    glyph: '*',
    color: '#FF55FF',
    reqLevel: 1, reqStr: 0, reqAgi: 0, reqEne: 0,
    price: 650, tier: 2, stackable: true,
    description: 'Reliably upgrades gear from +0 up to +6.',
  },
  'jewel-soul': {
    id: 'jewel-soul',
    name: 'Jewel of Soul',
    category: 'jewel-soul',
    glyph: '*',
    color: '#55FFFF',
    reqLevel: 1, reqStr: 0, reqAgi: 0, reqEne: 0,
    price: 950, tier: 3, stackable: true,
    description: 'Risky gem upgrading gear up to +9.',
  },

  // ---- Tier 1 Weapons & Shields ----
  'short-sword': {
    id: 'short-sword', name: 'Short Sword', category: 'weapon', weaponType: 'sword',
    glyph: '/', color: '#CCCCCC', baseAtk: 10, reqLevel: 1, reqStr: 15, reqAgi: 0, reqEne: 0,
    price: 90, tier: 1, description: 'Simple steel blade for novice adventurers.',
  },
  'skull-staff': {
    id: 'skull-staff', name: 'Skull Staff', category: 'weapon', weaponType: 'staff',
    glyph: '|', color: '#88BBFF', baseAtk: 5, baseMagAtk: 13, reqLevel: 1, reqStr: 0, reqAgi: 0, reqEne: 18,
    price: 100, tier: 1, description: 'Apprentice wand humming with faint mana.',
  },
  'short-bow': {
    id: 'short-bow', name: 'Short Bow', category: 'weapon', weaponType: 'bow',
    glyph: ')', color: '#77EE77', baseAtk: 11, reqLevel: 1, reqStr: 12, reqAgi: 20, reqEne: 0,
    price: 95, tier: 1, description: 'Flexible ash bow for swift woodland shots.',
  },
  'bronze-scepter': {
    id: 'bronze-scepter', name: 'Rune Blade', category: 'weapon', weaponType: 'scepter',
    glyph: '/', color: '#EE99FF', baseAtk: 9, baseMagAtk: 9, reqLevel: 1, reqStr: 14, reqAgi: 0, reqEne: 14,
    price: 110, tier: 1, description: 'Balanced sword etched with minor arcane runes.',
  },
  'small-shield': {
    id: 'small-shield', name: 'Buckler Shield', category: 'shield',
    glyph: ']', color: '#AAAAAA', baseDef: 6, reqLevel: 1, reqStr: 16, reqAgi: 0, reqEne: 0,
    price: 85, tier: 1, description: 'Light wooden buckler trimmed with iron.',
  },

  // ---- Tier 2-5 Weapons ----
  'iron-gladius': {
    id: 'iron-gladius', name: 'Iron Gladius', category: 'weapon', weaponType: 'sword',
    glyph: '/', color: '#FFFFFF', baseAtk: 19, reqLevel: 6, reqStr: 34, reqAgi: 12, reqEne: 0,
    price: 340, tier: 2, description: 'Forged legion blade with keen edge.',
  },
  'battle-axe': {
    id: 'battle-axe', name: 'Double Axe', category: 'weapon', weaponType: 'axe',
    glyph: '/', color: '#FFAA55', baseAtk: 29, reqLevel: 12, reqStr: 52, reqAgi: 18, reqEne: 0,
    price: 780, tier: 3, description: 'Heavy twin-bladed axe crushing armor.',
  },
  'dragon-sword': {
    id: 'dragon-sword', name: 'Dragon Sword', category: 'weapon', weaponType: 'sword',
    glyph: '/', color: '#FF5555', baseAtk: 46, reqLevel: 24, reqStr: 78, reqAgi: 28, reqEne: 0,
    bonuses: { str: 5, critPct: 4 },
    price: 2200, tier: 4, description: 'Crimson blade tempered in drake fire.',
  },
  'archangel-blade': {
    id: 'archangel-blade', name: 'Blade of Chaos', category: 'weapon', weaponType: 'sword',
    glyph: '/', color: '#FFFF55', baseAtk: 68, reqLevel: 38, reqStr: 105, reqAgi: 42, reqEne: 0,
    bonuses: { str: 8, critPct: 8 },
    price: 5400, tier: 5, description: 'Mythic greatsword coveted across MU.',
  },
  'angel-staff': {
    id: 'angel-staff', name: 'Gorgon Staff', category: 'weapon', weaponType: 'staff',
    glyph: '|', color: '#55FFFF', baseAtk: 8, baseMagAtk: 24, reqLevel: 7, reqStr: 0, reqAgi: 0, reqEne: 38,
    price: 380, tier: 2, description: 'Carved crystal staff channeling fierce bolts.',
  },
  'legendary-staff': {
    id: 'legendary-staff', name: 'Legend Staff', category: 'weapon', weaponType: 'staff',
    glyph: '|', color: '#55AAFF', baseAtk: 14, baseMagAtk: 46, reqLevel: 22, reqStr: 0, reqAgi: 18, reqEne: 78,
    bonuses: { ene: 6, critPct: 5 },
    price: 2100, tier: 4, description: 'Radiant focus magnifying every spell.',
  },
  'silver-bow': {
    id: 'silver-bow', name: 'Silver Bow', category: 'weapon', weaponType: 'bow',
    glyph: ')', color: '#55FF66', baseAtk: 22, reqLevel: 8, reqStr: 18, reqAgi: 38, reqEne: 0,
    price: 410, tier: 2, description: 'Sleek silvered recurve bow for crisp volleys.',
  },
  'celestial-bow': {
    id: 'celestial-bow', name: 'Celestial Bow', category: 'weapon', weaponType: 'bow',
    glyph: ')', color: '#AAFFAA', baseAtk: 44, reqLevel: 24, reqStr: 32, reqAgi: 76, reqEne: 0,
    bonuses: { agi: 6, critPct: 6 },
    price: 2250, tier: 4, description: 'Winged elven bow firing arrows of light.',
  },
  'dragon-shield': {
    id: 'dragon-shield', name: 'Dragon Shield', category: 'shield',
    glyph: ']', color: '#FF7755', baseDef: 18, reqLevel: 18, reqStr: 55, reqAgi: 18, reqEne: 0,
    bonuses: { fireRes: 10 },
    price: 1100, tier: 3, description: 'Scale-plated tower shield blocking flames.',
  },

  // ---- Basic Starter Armor (Leather) ----
  'cloth-tunic': {
    id: 'cloth-tunic', name: 'Leather Tunic', category: 'armor',
    glyph: '[', color: '#AA8855', baseDef: 6, reqLevel: 1, reqStr: 0, reqAgi: 0, reqEne: 0,
    price: 80, tier: 1, description: 'Tough stitched hide worn by new travelers.',
  },
  'leather-helm': {
    id: 'leather-helm', name: 'Leather Helm', category: 'helmet',
    glyph: '^', color: '#AA8855', baseDef: 3, reqLevel: 1, reqStr: 0, reqAgi: 0, reqEne: 0,
    price: 60, tier: 1, description: 'Simple boiled-leather cap.',
  },
  'leather-gloves': {
    id: 'leather-gloves', name: 'Leather Gloves', category: 'gloves',
    glyph: '{', color: '#AA8855', baseDef: 2, reqLevel: 1, reqStr: 0, reqAgi: 0, reqEne: 0,
    price: 55, tier: 1, description: 'Supple grip gloves for steady strikes.',
  },
  'leather-pants': {
    id: 'leather-pants', name: 'Leather Pants', category: 'pants',
    glyph: '=', color: '#AA8855', baseDef: 4, reqLevel: 1, reqStr: 0, reqAgi: 0, reqEne: 0,
    price: 70, tier: 1, description: 'Reinforced riding trousers.',
  },
  'leather-boots': {
    id: 'leather-boots', name: 'Leather Boots', category: 'boots',
    glyph: ']', color: '#AA8855', baseDef: 3, reqLevel: 1, reqStr: 0, reqAgi: 0, reqEne: 0,
    price: 65, tier: 1, description: 'Road-worn travel boots.',
  },

  // ---- DRAGON SET (Knight / Hybrid) ----
  'dragon-helm': {
    id: 'dragon-helm', name: 'Dragon Helm', category: 'helmet', setId: 'dragon',
    glyph: '^', color: '#FF5555', baseDef: 11, reqLevel: 14, reqStr: 42, reqAgi: 0, reqEne: 0,
    price: 680, tier: 3, description: 'Horned visor of the Dragon Set.',
  },
  'dragon-armor': {
    id: 'dragon-armor', name: 'Dragon Armor', category: 'armor', setId: 'dragon',
    glyph: '[', color: '#FF5555', baseDef: 20, reqLevel: 16, reqStr: 48, reqAgi: 0, reqEne: 0,
    price: 980, tier: 3, description: 'Crimson plate cuirass of the Dragon Set.',
  },
  'dragon-gloves': {
    id: 'dragon-gloves', name: 'Dragon Gloves', category: 'gloves', setId: 'dragon',
    glyph: '{', color: '#FF5555', baseDef: 8, reqLevel: 14, reqStr: 40, reqAgi: 0, reqEne: 0,
    price: 560, tier: 3, description: 'Spiked gauntlets of the Dragon Set.',
  },
  'dragon-pants': {
    id: 'dragon-pants', name: 'Dragon Pants', category: 'pants', setId: 'dragon',
    glyph: '=', color: '#FF5555', baseDef: 14, reqLevel: 15, reqStr: 44, reqAgi: 0, reqEne: 0,
    price: 760, tier: 3, description: 'Scaled greaves of the Dragon Set.',
  },
  'dragon-boots': {
    id: 'dragon-boots', name: 'Dragon Boots', category: 'boots', setId: 'dragon',
    glyph: ']', color: '#FF5555', baseDef: 9, reqLevel: 14, reqStr: 38, reqAgi: 0, reqEne: 0,
    price: 590, tier: 3, description: 'Heavy sabatons of the Dragon Set.',
  },

  // ---- LEGENDARY SET (Wizard / Hybrid) ----
  'legendary-helm': {
    id: 'legendary-helm', name: 'Legend Helm', category: 'helmet', setId: 'legendary',
    glyph: '^', color: '#55AAFF', baseDef: 9, reqLevel: 14, reqStr: 0, reqAgi: 0, reqEne: 44,
    price: 680, tier: 3, description: 'Sapphire diadem of the Legendary Set.',
  },
  'legendary-armor': {
    id: 'legendary-armor', name: 'Legend Armor', category: 'armor', setId: 'legendary',
    glyph: '[', color: '#55AAFF', baseDef: 16, reqLevel: 16, reqStr: 0, reqAgi: 0, reqEne: 48,
    price: 980, tier: 3, description: 'Runed mantle of the Legendary Set.',
  },
  'legendary-gloves': {
    id: 'legendary-gloves', name: 'Legend Gloves', category: 'gloves', setId: 'legendary',
    glyph: '{', color: '#55AAFF', baseDef: 7, reqLevel: 14, reqStr: 0, reqAgi: 0, reqEne: 40,
    price: 560, tier: 3, description: 'Silken wraps of the Legendary Set.',
  },
  'legendary-pants': {
    id: 'legendary-pants', name: 'Legend Pants', category: 'pants', setId: 'legendary',
    glyph: '=', color: '#55AAFF', baseDef: 12, reqLevel: 15, reqStr: 0, reqAgi: 0, reqEne: 42,
    price: 760, tier: 3, description: 'Woven leggings of the Legendary Set.',
  },
  'legendary-boots': {
    id: 'legendary-boots', name: 'Legend Boots', category: 'boots', setId: 'legendary',
    glyph: ']', color: '#55AAFF', baseDef: 8, reqLevel: 14, reqStr: 0, reqAgi: 0, reqEne: 38,
    price: 590, tier: 3, description: 'Azure slippers of the Legendary Set.',
  },

  // ---- GUARDIAN SET (Elf / Agile) ----
  'guardian-helm': {
    id: 'guardian-helm', name: 'Guardian Helm', category: 'helmet', setId: 'guardian',
    glyph: '^', color: '#55FF66', baseDef: 10, reqLevel: 14, reqStr: 0, reqAgi: 42, reqEne: 0,
    price: 680, tier: 3, description: 'Leaf-crested hood of the Guardian Set.',
  },
  'guardian-armor': {
    id: 'guardian-armor', name: 'Guardian Armor', category: 'armor', setId: 'guardian',
    glyph: '[', color: '#55FF66', baseDef: 18, reqLevel: 16, reqStr: 0, reqAgi: 48, reqEne: 0,
    price: 980, tier: 3, description: 'Emerald brigandine of the Guardian Set.',
  },
  'guardian-gloves': {
    id: 'guardian-gloves', name: 'Guardian Gloves', category: 'gloves', setId: 'guardian',
    glyph: '{', color: '#55FF66', baseDef: 7, reqLevel: 14, reqStr: 0, reqAgi: 40, reqEne: 0,
    price: 560, tier: 3, description: 'Archer bracers of the Guardian Set.',
  },
  'guardian-pants': {
    id: 'guardian-pants', name: 'Guardian Pants', category: 'pants', setId: 'guardian',
    glyph: '=', color: '#55FF66', baseDef: 13, reqLevel: 15, reqStr: 0, reqAgi: 44, reqEne: 0,
    price: 760, tier: 3, description: 'Forest greaves of the Guardian Set.',
  },
  'guardian-boots': {
    id: 'guardian-boots', name: 'Guardian Boots', category: 'boots', setId: 'guardian',
    glyph: ']', color: '#55FF66', baseDef: 8, reqLevel: 14, reqStr: 0, reqAgi: 38, reqEne: 0,
    price: 590, tier: 3, description: 'Soft-step boots of the Guardian Set.',
  },

  // ---- STORM CROW SET (Hybrid / Magic Gladiator) ----
  'crow-helm': {
    id: 'crow-helm', name: 'Crow Helm', category: 'helmet', setId: 'storm-crow',
    glyph: '^', color: '#FF77FF', baseDef: 12, reqLevel: 20, reqStr: 38, reqAgi: 0, reqEne: 38,
    price: 1100, tier: 4, description: 'Dusk helm of the Storm Crow Set.',
  },
  'crow-armor': {
    id: 'crow-armor', name: 'Crow Armor', category: 'armor', setId: 'storm-crow',
    glyph: '[', color: '#FF77FF', baseDef: 22, reqLevel: 22, reqStr: 44, reqAgi: 0, reqEne: 44,
    price: 1480, tier: 4, description: 'Shadow mail of the Storm Crow Set.',
  },
  'crow-gloves': {
    id: 'crow-gloves', name: 'Crow Gloves', category: 'gloves', setId: 'storm-crow',
    glyph: '{', color: '#FF77FF', baseDef: 9, reqLevel: 20, reqStr: 36, reqAgi: 0, reqEne: 36,
    price: 880, tier: 4, description: 'Talon gauntlets of the Storm Crow Set.',
  },
  'crow-pants': {
    id: 'crow-pants', name: 'Crow Pants', category: 'pants', setId: 'storm-crow',
    glyph: '=', color: '#FF77FF', baseDef: 15, reqLevel: 21, reqStr: 40, reqAgi: 0, reqEne: 40,
    price: 1120, tier: 4, description: 'Storm greaves of the Storm Crow Set.',
  },
  'crow-boots': {
    id: 'crow-boots', name: 'Crow Boots', category: 'boots', setId: 'storm-crow',
    glyph: ']', color: '#FF77FF', baseDef: 10, reqLevel: 20, reqStr: 34, reqAgi: 0, reqEne: 34,
    price: 920, tier: 4, description: 'Gale boots of the Storm Crow Set.',
  },

  // ---- Accessories (Pendants & Rings) ----
  'ring-health': {
    id: 'ring-health', name: 'Ring of Health', category: 'ring',
    glyph: 'o', color: '#FF6666', reqLevel: 5, reqStr: 0, reqAgi: 0, reqEne: 0,
    bonuses: { maxHp: 45, vit: 2 },
    price: 420, tier: 2, description: 'Warm ruby band granting +45 HP & +2 VIT.',
  },
  'ring-protection': {
    id: 'ring-protection', name: 'Ring of Guard', category: 'ring',
    glyph: 'o', color: '#88DDFF', reqLevel: 8, reqStr: 0, reqAgi: 0, reqEne: 0,
    bonuses: { def: 8, evadePct: 3 },
    price: 520, tier: 2, description: 'Steel signet adding +8 DEF & +3% Evade.',
  },
  'ring-fire': {
    id: 'ring-fire', name: 'Ring of Fire', category: 'ring',
    glyph: 'o', color: '#FF8833', reqLevel: 12, reqStr: 0, reqAgi: 0, reqEne: 0,
    bonuses: { fireRes: 18, atk: 5 },
    price: 680, tier: 3, description: 'Ember ring granting +18 Fire Res & +5 ATK.',
  },
  'pendant-strength': {
    id: 'pendant-strength', name: 'Pendant of STR', category: 'pendant',
    glyph: '"', color: '#FFAA44', reqLevel: 8, reqStr: 0, reqAgi: 0, reqEne: 0,
    bonuses: { str: 6, atk: 5 },
    price: 640, tier: 2, description: 'Heavy bronze amulet granting +6 STR.',
  },
  'pendant-wizardry': {
    id: 'pendant-wizardry', name: 'Pendant of Wiz', category: 'pendant',
    glyph: '"', color: '#55AAFF', reqLevel: 8, reqStr: 0, reqAgi: 0, reqEne: 0,
    bonuses: { ene: 6, magAtk: 8 },
    price: 640, tier: 2, description: 'Crystal pendant granting +6 ENE & +8 Mag.',
  },
  'pendant-crit': {
    id: 'pendant-crit', name: 'Pendant of Crit', category: 'pendant',
    glyph: '"', color: '#FFFF55', reqLevel: 16, reqStr: 0, reqAgi: 0, reqEne: 0,
    bonuses: { critPct: 8, agi: 4 },
    price: 1180, tier: 4, description: 'Golden star amulet granting +8% Crit.',
  },
};

export const ITEM_TEMPLATE_LIST: readonly ItemTemplate[] = Object.values(ITEM_TEMPLATES);

export const RARITY_COLORS: Record<ItemRarity, string> = {
  normal: '#DDDDDD',
  excellent: '#55FF66',
  rare: '#55AAFF',
  legendary: '#FFAA33',
  ancient: '#FF55FF',
};

export const RARITY_LABELS: Record<ItemRarity, string> = {
  normal: 'Normal',
  excellent: 'Excellent',
  rare: 'Rare',
  legendary: 'Legendary',
  ancient: 'Ancient',
};

export const EQUIP_SLOT_ORDER: readonly EquipmentSlotId[] = [
  'weapon',
  'offhand',
  'helmet',
  'armor',
  'gloves',
  'pants',
  'boots',
  'pendant',
  'ring1',
  'ring2',
];

export const EQUIP_SLOT_LABELS: Record<EquipmentSlotId, string> = {
  weapon: 'Weapon',
  offhand: 'Shield',
  helmet: 'Helmet',
  armor: 'Armor',
  gloves: 'Gloves',
  pants: 'Pants',
  boots: 'Boots',
  pendant: 'Pendant',
  ring1: 'Ring 1',
  ring2: 'Ring 2',
};

export function isEquippableCategory(cat: ItemCategory): boolean {
  return (
    cat === 'weapon' ||
    cat === 'shield' ||
    cat === 'helmet' ||
    cat === 'armor' ||
    cat === 'gloves' ||
    cat === 'pants' ||
    cat === 'boots' ||
    cat === 'pendant' ||
    cat === 'ring'
  );
}

export function getTargetSlotForItem(cat: ItemCategory): EquipmentSlotId | null {
  switch (cat) {
    case 'weapon': return 'weapon';
    case 'shield': return 'offhand';
    case 'helmet': return 'helmet';
    case 'armor': return 'armor';
    case 'gloves': return 'gloves';
    case 'pants': return 'pants';
    case 'boots': return 'boots';
    case 'pendant': return 'pendant';
    case 'ring': return 'ring1';
    default: return null;
  }
}

export function createItemFromTemplate(
  uid: string,
  templateId: string,
  options?: { rarity?: ItemRarity; level?: number; quantity?: number; rng?: () => number }
): ItemInstance {
  const tpl = ITEM_TEMPLATES[templateId] ?? ITEM_TEMPLATES['hp-potion'];
  const rarity: ItemRarity = options?.rarity ?? 'normal';
  const level = Math.max(0, Math.min(9, options?.level ?? 0));
  const quantity = Math.max(1, options?.quantity ?? 1);
  const rand = options?.rng ?? Math.random;

  const bonuses: ItemBonusStats = { ...(tpl.bonuses ?? {}) };
  let sellMult = 1;

  if (isEquippableCategory(tpl.category)) {
    if (rarity === 'excellent') {
      sellMult = 1.65;
      bonuses.atk = (bonuses.atk ?? 0) + (tpl.baseAtk ? 4 : 0);
      bonuses.def = (bonuses.def ?? 0) + (tpl.baseDef ? 3 : 0);
      bonuses.critPct = (bonuses.critPct ?? 0) + 2;
    } else if (rarity === 'rare') {
      sellMult = 2.4;
      bonuses.str = (bonuses.str ?? 0) + (rand() > 0.5 ? 3 : 0);
      bonuses.agi = (bonuses.agi ?? 0) + 2;
      bonuses.maxHp = (bonuses.maxHp ?? 0) + 20;
    } else if (rarity === 'legendary') {
      sellMult = 3.6;
      bonuses.str = (bonuses.str ?? 0) + 4;
      bonuses.vit = (bonuses.vit ?? 0) + 4;
      bonuses.critPct = (bonuses.critPct ?? 0) + 5;
    } else if (rarity === 'ancient') {
      sellMult = 5.0;
      bonuses.str = (bonuses.str ?? 0) + 5;
      bonuses.agi = (bonuses.agi ?? 0) + 5;
      bonuses.ene = (bonuses.ene ?? 0) + 5;
      bonuses.maxHpPct = (bonuses.maxHpPct ?? 0) + 6;
    }
  }

  return {
    uid,
    templateId: tpl.id,
    name: tpl.name,
    category: tpl.category,
    weaponType: tpl.weaponType,
    glyph: tpl.glyph,
    color: rarity === 'normal' ? tpl.color : RARITY_COLORS[rarity],
    rarity,
    level,
    quantity,
    stackable: Boolean(tpl.stackable),
    baseAtk: tpl.baseAtk,
    baseMagAtk: tpl.baseMagAtk,
    baseDef: tpl.baseDef,
    reqLevel: tpl.reqLevel,
    reqStr: tpl.reqStr,
    reqAgi: tpl.reqAgi,
    reqEne: tpl.reqEne,
    classRestrict: tpl.classRestrict,
    setId: tpl.setId,
    bonuses,
    sellPrice: Math.max(5, Math.round(tpl.price * sellMult * 0.42)),
    description: tpl.description,
  };
}

export function formatItemDisplayName(item: ItemInstance): string {
  const prefix =
    item.rarity === 'excellent'
      ? 'Exc. '
      : item.rarity === 'ancient'
        ? 'Anc. '
        : '';
  const suffix = item.level > 0 ? ` +${item.level}` : item.quantity > 1 ? ` x${item.quantity}` : '';
  return `${prefix}${item.name}${suffix}`;
}

export function rollRarityForTier(lootTier: number, rng = Math.random): ItemRarity {
  const r = rng();
  if (lootTier >= 5) {
    if (r < 0.04) return 'ancient';
    if (r < 0.14) return 'legendary';
    if (r < 0.34) return 'rare';
    if (r < 0.62) return 'excellent';
    return 'normal';
  }
  if (lootTier >= 3) {
    if (r < 0.02) return 'ancient';
    if (r < 0.07) return 'legendary';
    if (r < 0.22) return 'rare';
    if (r < 0.48) return 'excellent';
    return 'normal';
  }
  if (r < 0.03) return 'rare';
  if (r < 0.16) return 'excellent';
  return 'normal';
}

export function getUpgradeSuccessChance(
  currentLevel: number,
  jewel: 'jewel-bless' | 'jewel-soul'
): { chancePct: number; allowed: boolean; note: string } {
  if (currentLevel >= 9) {
    return { chancePct: 0, allowed: false, note: 'Max upgrade (+9) reached' };
  }
  if (jewel === 'jewel-bless') {
    if (currentLevel >= 6) {
      return { chancePct: 0, allowed: false, note: 'Use Jewel of Soul for +7 to +9' };
    }
    const chance = currentLevel <= 4 ? 100 : 85;
    return { chancePct: chance, allowed: true, note: chance === 100 ? 'Guaranteed upgrade' : 'Safe failure (keeps level)' };
  }
  // Jewel of Soul: +0..+5 = 80%, +6..+8 = 65% / 55% / 45%
  const table = [80, 80, 80, 75, 75, 70, 65, 55, 45];
  const chance = table[currentLevel] ?? 45;
  return {
    chancePct: chance,
    allowed: true,
    note: currentLevel >= 6 ? 'Fail: -1 level (never destroys item)' : 'Fail: jewel consumed only',
  };
}

export const SHOP_STOCK: Record<'weapon' | 'armor' | 'potion' | 'general', readonly string[]> = {
  weapon: ['short-sword', 'skull-staff', 'short-bow', 'bronze-scepter', 'iron-gladius', 'angel-staff', 'silver-bow', 'battle-axe'],
  armor: ['small-shield', 'leather-helm', 'cloth-tunic', 'leather-gloves', 'leather-pants', 'leather-boots', 'dragon-shield'],
  potion: ['hp-potion', 'mp-potion', 'scroll-town'],
  general: ['hp-potion', 'mp-potion', 'scroll-town', 'ring-health', 'pendant-strength', 'pendant-wizardry', 'jewel-bless'],
};
