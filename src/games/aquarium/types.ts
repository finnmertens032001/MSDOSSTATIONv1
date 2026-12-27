export type FishSpeciesId =
  | 'guppy'
  | 'neon-tetra'
  | 'goldfish'
  | 'angelfish'
  | 'molly'
  | 'betta'
  | 'corydoras'
  | 'swordtail'
  | 'zebra-danio';

export type FoodTypeId =
  | 'basic-flakes'
  | 'tropical-pellets'
  | 'spirulina'
  | 'premium-feast'
  | 'bottom-wafers';

export type PlantTypeId =
  | 'short-grass'
  | 'tall-val'
  | 'amazon-sword'
  | 'thin-cabomba'
  | 'hornwort'
  | 'red-ludwigia';

export type DecorationTypeId =
  | 'river-rocks'
  | 'driftwood'
  | 'castle'
  | 'ancient-ruins'
  | 'shipwreck'
  | 'treasure-chest'
  | 'coral-pillar';

export type SubstrateId =
  | 'river-gravel'
  | 'golden-sand'
  | 'dark-slate'
  | 'coral-shells';

export type TankTierId = 'starter-15' | 'standard-30' | 'deluxe-55' | 'grand-90';

export type AquariumThemeId =
  | 'freshwater'
  | 'tropical-lagoon'
  | 'deep-ocean'
  | 'retro-neon'
  | 'ancient-ruins'
  | 'midnight';

export type FilterId = 'basic-sponge' | 'bio-hangon' | 'canister-pro';
export type LightingId = 'basic-bulb' | 'full-spectrum' | 'reef-bright';
export type HeaterId = 'none' | 'heater-50w' | 'precision-heater';
export type ThermometerId = 'none' | 'analog-strip' | 'digital-probe';
export type TestKitId = 'none' | 'basic-strips' | 'lab-master';
export type AutoFeederId = 'none' | 'basic-timer' | 'deluxe-hopper';
export type CleanerId = 'sponge-pad' | 'mag-scrubber' | 'vacuum-pro';

export type FishBehaviorState =
  | 'slow'
  | 'fast'
  | 'turn'
  | 'explore'
  | 'near-plant'
  | 'resting'
  | 'chase-food'
  | 'social'
  | 'glass-visit';

export type AquariumPanel =
  | 'none'
  | 'feed'
  | 'clean'
  | 'fish'
  | 'shop'
  | 'equip'
  | 'decor'
  | 'decor-place'
  | 'tasks'
  | 'settings'
  | 'exit-confirm';

export type ShopCategory =
  | 'fish'
  | 'food'
  | 'equip'
  | 'plants'
  | 'decor'
  | 'substrate'
  | 'tanks'
  | 'themes';

export type EquipmentSlot =
  | 'filter'
  | 'lighting'
  | 'heater'
  | 'thermometer'
  | 'testKit'
  | 'autoFeeder'
  | 'cleaner';

export interface SpeciesDefinition {
  id: FishSpeciesId;
  name: string;
  price: number;
  baseSpeed: number; // cols per second
  preferredDepthMin: number; // 0 = top, 1 = bottom
  preferredDepthMax: number;
  preferredFoods: readonly FoodTypeId[];
  preferredTempMinC: number;
  preferredTempMaxC: number;
  hardiness: number; // 0.5..1.5
  sizeLabel: 'Small' | 'Medium' | 'Large';
  temperament: string;
  primaryColor: string;
  secondaryColor: string;
  finColor: string;
  eyeColor: string;
  accentColor: string;
}

export interface FishEntity {
  id: string;
  name: string;
  species: FishSpeciesId;
  ageDays: number;
  size: number; // 0.8..1.25
  hunger: number; // 0 (starving) .. 100 (full)
  health: number; // 5 .. 100 (ABSOLUTE RULE: never reaches 0, fish NEVER die)
  happiness: number; // 0 .. 100
  energy: number; // 0 .. 100
  isSick: boolean;
  refusesFood: boolean;
  personality: string;
  // Spatial motion inside logical tank interior [0..tankW, 0..tankH]
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  behavior: FishBehaviorState;
  behaviorTimer: number;
  targetX: number;
  targetY: number;
  animPhase: number;
  targetFoodId: string | null;
  eatCooldown: number;
  // For UI / inspection
  lastFedTimestampMs: number;
  coinsEarnedBonus: number;
}

export interface FoodParticle {
  id: string;
  type: FoodTypeId;
  x: number;
  y: number;
  vy: number;
  nutrition: number;
  ageSec: number;
  maxAgeSec: number;
  sinksToBottom: boolean;
}

export interface BubbleParticle {
  x: number;
  y: number;
  vy: number;
  phase: number;
  ch: '.' | 'o' | 'O' | '°';
}

export interface AmbientParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  kind: 'mote' | 'waste';
}

export interface PlantInstance {
  id: string;
  type: PlantTypeId;
  x: number; // col inside tank interior
  height: number; // current height in rows
  maxHeight: number;
  swayPhase: number;
  layer: 'back' | 'front';
}

export interface DecorationInstance {
  id: string;
  type: DecorationTypeId;
  x: number; // left col inside tank interior
  enabled: boolean;
}

export interface WaterQualityState {
  cleanliness: number; // 0..100
  waste: number; // 0..100 (higher = dirtier)
  algae: number; // 0..100 (higher = more glass algae)
  filterCondition: number; // 0..100
  clarity: number; // 0..100
  temperatureC: number;
  ph: number;
  ammoniaPpm: number;
}

export interface EquipmentState {
  filter: FilterId;
  lighting: LightingId;
  heater: HeaterId;
  thermometer: ThermometerId;
  testKit: TestKitId;
  autoFeeder: AutoFeederId;
  autoFeederCharges: number;
  autoFeederMaxCharges: number;
  cleaner: CleanerId;
}

export interface CareTask {
  id: string;
  label: string;
  rewardCoins: number;
  completed: boolean;
  claimed: boolean;
}

export interface DailyProgressState {
  dayKey: string;
  fedCountToday: number;
  cleanedCountToday: number;
  inspectedFishToday: boolean;
  tasks: CareTask[];
  lastPassiveRewardMs: number;
}

export interface AquariumSaveData {
  version: number;
  coins: number;
  totalCoinsEarned: number;
  tankTier: TankTierId;
  substrate: SubstrateId;
  theme: AquariumThemeId;
  ownedThemes: AquariumThemeId[];
  ownedSubstrates: SubstrateId[];
  ownedEquipment: Record<EquipmentSlot, string[]>;
  foodInventory: Record<FoodTypeId, number>;
  medicineCount: number;
  fish: FishEntity[];
  plants: PlantInstance[];
  decorations: DecorationInstance[];
  water: WaterQualityState;
  equipment: EquipmentState;
  daily: DailyProgressState;
  lastFedTimestampMs: number;
  lastSimTimestampMs: number;
  nextEntityId: number;
  paused: boolean;
  careStreakDays: number;
}

export interface AquariumUIState {
  panel: AquariumPanel;
  selectedFishIndex: number;
  feedFoodIndex: number;
  feedQtyIndex: number; // 0=Small, 1=Normal, 2=Generous
  cleanCursor: number;
  shopCategory: ShopCategory;
  shopCursor: number;
  shopScroll: number;
  equipCursor: number;
  decorCursor: number;
  settingsCursor: number;
  resetConfirmArmed: boolean;
  statusMessage: string | null;
  statusUntilMs: number;
  offlineSummary: string | null;
}

export interface AquariumState {
  data: AquariumSaveData;
  ui: AquariumUIState;
  foodParticles: FoodParticle[];
  bubbles: BubbleParticle[];
  ambientParticles: AmbientParticle[];
  simTimeSec: number;
  bubbleCooldown: number;
}

export interface FoodDefinition {
  id: FoodTypeId;
  name: string;
  price: number;
  packSize: number;
  nutrition: number;
  healthBonus: number;
  happinessBonus: number;
  sinksToBottom: boolean;
  color: string;
  ch: string;
  description: string;
}

export interface PlantDefinition {
  id: PlantTypeId;
  name: string;
  price: number;
  minHeight: number;
  maxHeight: number;
  color: string;
  accentColor: string;
  layer: 'back' | 'front';
  description: string;
}

export interface DecorationDefinition {
  id: DecorationTypeId;
  name: string;
  price: number;
  width: number;
  height: number;
  description: string;
}

export interface SubstrateDefinition {
  id: SubstrateId;
  name: string;
  price: number;
  chars: readonly string[];
  colors: readonly string[];
  bg: string;
  description: string;
}

export interface TankTierDefinition {
  id: TankTierId;
  name: string;
  gallons: number;
  price: number;
  maxFish: number;
  maxPlants: number;
  maxDecorations: number;
  description: string;
}

export interface ThemeDefinition {
  id: AquariumThemeId;
  name: string;
  price: number;
  waterBg: string;
  deepWaterBg: string;
  surfaceFg: string;
  surfaceAltFg: string;
  frameFg: string;
  frameBg: string;
  barBg: string;
  barFg: string;
  barHotkey: string;
  panelBg: string;
  panelBorder: string;
  accentFg: string;
  bubbleFg: string;
  algaeFg: string;
  moteFg: string;
  description: string;
}

export interface EquipmentItemDef {
  slot: EquipmentSlot;
  id: string;
  name: string;
  price: number;
  description: string;
  benefitLabel: string;
}
