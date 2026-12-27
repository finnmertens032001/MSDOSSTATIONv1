export type CharacterClassId =
  | 'dark-knight'
  | 'dark-wizard'
  | 'fairy-elf'
  | 'magic-gladiator';

export type StatKey = 'str' | 'agi' | 'vit' | 'ene';

export interface CharacterAttributes {
  str: number;
  agi: number;
  vit: number;
  ene: number;
}

export interface ClassSkillDef {
  id: string;
  key: '1' | '2';
  name: string;
  manaCost: number;
  range: number;
  cooldownSec: number;
  kind: 'melee-aoe' | 'ranged-bolt' | 'heal' | 'hybrid-wave';
  powerMult: number;
  description: string;
}

export interface CharacterClassDef {
  id: CharacterClassId;
  name: string;
  shortName: string;
  glyphColor: string;
  baseStats: CharacterAttributes;
  hpPerVit: number;
  mpPerEne: number;
  baseHp: number;
  baseMp: number;
  hpPerLevel: number;
  mpPerLevel: number;
  atkStat: 'str' | 'ene' | 'agi' | 'hybrid';
  description: string;
  allowedWeaponTypes: readonly WeaponCategory[];
  skills: readonly ClassSkillDef[];
}

export type WeaponCategory = 'sword' | 'axe' | 'staff' | 'bow' | 'scepter';

export type EquipmentSlotId =
  | 'weapon'
  | 'offhand'
  | 'helmet'
  | 'armor'
  | 'gloves'
  | 'pants'
  | 'boots'
  | 'pendant'
  | 'ring1'
  | 'ring2';

export type ItemCategory =
  | 'weapon'
  | 'shield'
  | 'helmet'
  | 'armor'
  | 'gloves'
  | 'pants'
  | 'boots'
  | 'pendant'
  | 'ring'
  | 'potion-hp'
  | 'potion-mp'
  | 'jewel-bless'
  | 'jewel-soul'
  | 'scroll-town'
  | 'zen';

export type ItemRarity = 'normal' | 'excellent' | 'rare' | 'legendary' | 'ancient';

export type EquipmentSetId = 'dragon' | 'legendary' | 'guardian' | 'storm-crow';

export interface ItemBonusStats {
  str?: number;
  agi?: number;
  vit?: number;
  ene?: number;
  maxHp?: number;
  maxHpPct?: number;
  maxMp?: number;
  def?: number;
  defPct?: number;
  atk?: number;
  magAtk?: number;
  critPct?: number;
  evadePct?: number;
  fireRes?: number;
  iceRes?: number;
}

export interface ItemInstance {
  uid: string;
  templateId: string;
  name: string;
  category: ItemCategory;
  weaponType?: WeaponCategory;
  glyph: string;
  color: string;
  rarity: ItemRarity;
  level: number; // +0 .. +9
  quantity: number; // >1 for stackables
  stackable: boolean;
  baseAtk?: number;
  baseMagAtk?: number;
  baseDef?: number;
  reqLevel: number;
  reqStr: number;
  reqAgi: number;
  reqEne: number;
  classRestrict?: readonly CharacterClassId[];
  setId?: EquipmentSetId;
  bonuses: ItemBonusStats;
  sellPrice: number;
  description: string;
}

export interface SetBonusTier {
  pieces: number;
  label: string;
  stats: ItemBonusStats;
}

export interface EquipmentSetDef {
  id: EquipmentSetId;
  name: string;
  color: string;
  pieceTemplates: readonly string[]; // 5 armor piece template IDs
  tiers: readonly SetBonusTier[];
}

export type MapId =
  | 'lorencia'
  | 'outside-lorencia'
  | 'dungeon'
  | 'devias'
  | 'lost-tower'
  | 'atlans'
  | 'tarkan'
  | 'icarus';

export type TileKind =
  | 'void'
  | 'grass'
  | 'road'
  | 'stone-floor'
  | 'snow'
  | 'sand'
  | 'reef'
  | 'cloud'
  | 'wall'
  | 'building'
  | 'tree'
  | 'rock'
  | 'water'
  | 'ice'
  | 'door'
  | 'pillar'
  | 'fountain'
  | 'trap'
  | 'portal'
  | 'stairs-down'
  | 'stairs-up';

export interface TileDef {
  ch: string;
  fg: string;
  bg: string;
  walkable: boolean;
  transparent: boolean;
}

export type NpcRole =
  | 'weapon'
  | 'armor'
  | 'potion'
  | 'general'
  | 'vault'
  | 'upgrade'
  | 'teleport'
  | 'quest';

export interface NpcEntity {
  id: string;
  name: string;
  title: string;
  role: NpcRole;
  glyph: string;
  color: string;
  x: number;
  y: number;
  greeting: string;
}

export interface MapPortal {
  x: number;
  y: number;
  targetMap: MapId;
  targetX: number;
  targetY: number;
  label: string;
  minLevel: number;
}

export interface MonsterSpawnZone {
  monsterId: string;
  x: number;
  y: number;
  radius: number;
  count: number;
}

export interface MapDefinition {
  id: MapId;
  name: string;
  subtitle: string;
  width: number;
  height: number;
  isSafeTown: boolean;
  minLevel: number;
  teleportCost: number;
  lootTier: number;
  spawnX: number;
  spawnY: number;
  ambientFg: string;
  borderColor: string;
  monsterPool: readonly string[];
  tiles: string[]; // width chars per row, height rows
  portals: readonly MapPortal[];
  npcs: readonly NpcEntity[];
  spawns: readonly MonsterSpawnZone[];
}

export type MonsterBehavior = 'melee' | 'fast' | 'tank' | 'ranged' | 'caster' | 'boss';

export interface MonsterTemplate {
  id: string;
  name: string;
  glyph: string;
  color: string;
  level: number;
  maxHp: number;
  damage: number;
  defense: number;
  expReward: number;
  zenMin: number;
  zenMax: number;
  speed: number; // steps per second
  aggroRange: number;
  attackRange: number;
  behavior: MonsterBehavior;
  fireRes: number;
  iceRes: number;
  dropChance: number;
  jewelChance: number;
  isBoss?: boolean;
}

export interface MonsterEntity {
  uid: string;
  templateId: string;
  name: string;
  glyph: string;
  color: string;
  level: number;
  hp: number;
  maxHp: number;
  damage: number;
  defense: number;
  expReward: number;
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  moveCooldown: number;
  attackCooldown: number;
  hitFlash: number;
  isBoss: boolean;
}

export interface GroundDrop {
  uid: string;
  x: number;
  y: number;
  item: ItemInstance;
  zenAmount: number;
  ageSec: number;
}

export interface FloatingEvent {
  x: number;
  y: number;
  text: string;
  color: string;
  lifeSec: number;
}

export type QuestKind = 'kill' | 'level' | 'visit-map' | 'find-rare' | 'collect-potion';

export interface QuestDef {
  id: string;
  title: string;
  description: string;
  kind: QuestKind;
  targetId?: string;
  targetCount: number;
  rewardExp: number;
  rewardZen: number;
  rewardItemTemplate?: string;
}

export interface QuestProgress {
  questId: string;
  progress: number;
  completed: boolean;
  claimed: boolean;
}

export interface ComputedStats {
  str: number;
  agi: number;
  vit: number;
  ene: number;
  maxHp: number;
  maxMp: number;
  physAtk: number;
  magAtk: number;
  defense: number;
  accuracy: number;
  evasion: number;
  critPct: number;
  attackSpeedSec: number;
  fireRes: number;
  iceRes: number;
}

export interface CharacterSave {
  slotIndex: number;
  name: string;
  classId: CharacterClassId;
  level: number;
  exp: number;
  nextLevelExp: number;
  stats: CharacterAttributes;
  unspentPoints: number;
  hp: number;
  mp: number;
  zen: number;
  mapId: MapId;
  x: number;
  y: number;
  unlockedMaps: MapId[];
  inventory: ItemInstance[];
  vault: ItemInstance[];
  equipment: Partial<Record<EquipmentSlotId, ItemInstance>>;
  quests: QuestProgress[];
  killsTotal: number;
  nextUid: number;
  lastSavedMs: number;
}

export interface MuSaveBundle {
  version: number;
  activeSlot: number;
  slots: Array<CharacterSave | null>;
}

export type MuScreen =
  | 'title'
  | 'create'
  | 'play'
  | 'exit-confirm';

export type MuPanel =
  | 'none'
  | 'character'
  | 'inventory'
  | 'equipment'
  | 'map'
  | 'shop'
  | 'vault'
  | 'upgrade'
  | 'quests'
  | 'menu';

export interface CombatLogEntry {
  text: string;
  color: string;
}

export interface UpgradeResultState {
  success: boolean;
  itemName: string;
  oldLevel: number;
  newLevel: number;
  message: string;
}

export interface MuUIState {
  screen: MuScreen;
  panel: MuPanel;
  titleCursor: number; // 0..2 slots
  createName: string;
  createClassIndex: number;
  createFocus: 'class' | 'name';
  charCursor: number; // 0..3 STR/AGI/VIT/ENE, 4 Confirm, 5 Reset
  pendingStats: CharacterAttributes;
  pendingSpent: number;
  invCursor: number;
  invScroll: number;
  equipCursor: number; // 0..9 slots
  mapCursor: number;
  activeNpcId: string | null;
  shopMode: 'buy' | 'sell';
  shopCursor: number;
  shopScroll: number;
  vaultMode: 'deposit' | 'withdraw';
  vaultCursor: number;
  vaultScroll: number;
  upgradeItemCursor: number;
  upgradeJewel: 'jewel-bless' | 'jewel-soul';
  upgradeLastResult: UpgradeResultState | null;
  questCursor: number;
  menuCursor: number;
  targetMonsterUid: string | null;
  levelUpFlashSec: number;
  attackFlashSec: number;
  facingX: number;
  facingY: number;
  skillCooldowns: [number, number];
  attackCooldown: number;
  regenAccumSec: number;
  statusBanner: string | null;
  statusBannerUntilMs: number;
}

export interface MuGameState {
  save: MuSaveBundle;
  character: CharacterSave | null;
  monsters: MonsterEntity[];
  drops: GroundDrop[];
  effects: FloatingEvent[];
  log: CombatLogEntry[];
  respawnTimerSec: number;
  simTimeSec: number;
  ui: MuUIState;
}
