import { CLASS_DEFS, CLASS_STARTER_WEAPON } from './classes';
import {
  createItemFromTemplate,
  EQUIPMENT_SETS,
  EQUIP_SLOT_ORDER,
  formatItemDisplayName,
  getTargetSlotForItem,
  getUpgradeSuccessChance,
  isEquippableCategory,
  ITEM_TEMPLATE_LIST,
  ITEM_TEMPLATES,
  RARITY_COLORS,
  rollRarityForTier,
  SHOP_STOCK,
} from './items';
import { getTileKind, isTileWalkable, MAP_DEFS, MAP_ORDER } from './maps';
import { MONSTER_TEMPLATES, QUEST_DEFS } from './monsters';
import type {
  CharacterClassId,
  CharacterSave,
  ComputedStats,
  EquipmentSetId,
  EquipmentSlotId,
  ItemBonusStats,
  ItemInstance,
  MapId,
  MonsterEntity,
  MuGameState,
  MuSaveBundle,
  MuUIState,
  NpcEntity,
  StatKey,
} from './types';

export const MU_SAVE_KEY = 'diskdeck-mu-ascii-v1';
export const MAX_SAVE_SLOTS = 3;
export const MAX_INVENTORY_SLOTS = 24;
export const MAX_VAULT_SLOTS = 24;
export const POINTS_PER_LEVEL = 5;

export function expRequiredForLevel(level: number): number {
  const lv = Math.max(1, Math.floor(level));
  return Math.round(90 * Math.pow(lv, 1.55) + 40 * (lv - 1));
}

function nextUid(ch: CharacterSave, prefix: string): string {
  ch.nextUid = (ch.nextUid || 1) + 1;
  return `${prefix}-${ch.nextUid}`;
}

export function pushLog(state: MuGameState, text: string, color = '#CCCCCC'): void {
  state.log.push({ text, color });
  if (state.log.length > 40) {
    state.log.splice(0, state.log.length - 40);
  }
}

export function getActiveSetCounts(ch: CharacterSave): Record<EquipmentSetId, number> {
  const counts: Record<EquipmentSetId, number> = {
    dragon: 0,
    legendary: 0,
    guardian: 0,
    'storm-crow': 0,
  };
  for (const slot of EQUIP_SLOT_ORDER) {
    const item = ch.equipment[slot];
    if (item?.setId) {
      counts[item.setId] = (counts[item.setId] ?? 0) + 1;
    }
  }
  return counts;
}

function addBonus(target: Required<ItemBonusStats>, src: ItemBonusStats | undefined): void {
  if (!src) return;
  target.str += src.str ?? 0;
  target.agi += src.agi ?? 0;
  target.vit += src.vit ?? 0;
  target.ene += src.ene ?? 0;
  target.maxHp += src.maxHp ?? 0;
  target.maxHpPct += src.maxHpPct ?? 0;
  target.maxMp += src.maxMp ?? 0;
  target.def += src.def ?? 0;
  target.defPct += src.defPct ?? 0;
  target.atk += src.atk ?? 0;
  target.magAtk += src.magAtk ?? 0;
  target.critPct += src.critPct ?? 0;
  target.evadePct += src.evadePct ?? 0;
  target.fireRes += src.fireRes ?? 0;
  target.iceRes += src.iceRes ?? 0;
}

export function computeCharacterStats(ch: CharacterSave): ComputedStats {
  const cls = CLASS_DEFS[ch.classId] ?? CLASS_DEFS['dark-knight'];
  const bonus: Required<ItemBonusStats> = {
    str: 0, agi: 0, vit: 0, ene: 0,
    maxHp: 0, maxHpPct: 0, maxMp: 0,
    def: 0, defPct: 0, atk: 0, magAtk: 0,
    critPct: 0, evadePct: 0, fireRes: 0, iceRes: 0,
  };

  let weaponAtk = 0;
  let weaponMagAtk = 0;
  let gearDef = 0;

  for (const slot of EQUIP_SLOT_ORDER) {
    const item = ch.equipment[slot];
    if (!item) continue;
    const upgMult = 1 + item.level * 0.14;
    if (item.baseAtk) weaponAtk += Math.round(item.baseAtk * upgMult + item.level * 2);
    if (item.baseMagAtk) weaponMagAtk += Math.round(item.baseMagAtk * upgMult + item.level * 2);
    if (item.baseDef) gearDef += Math.round(item.baseDef * upgMult + item.level * 1.5);
    addBonus(bonus, item.bonuses);
  }

  // Apply active equipment set bonuses
  const setCounts = getActiveSetCounts(ch);
  for (const setId of Object.keys(setCounts) as EquipmentSetId[]) {
    const count = setCounts[setId];
    const def = EQUIPMENT_SETS[setId];
    for (const tier of def.tiers) {
      if (count >= tier.pieces) {
        addBonus(bonus, tier.stats);
      }
    }
  }

  const str = ch.stats.str + bonus.str;
  const agi = ch.stats.agi + bonus.agi;
  const vit = ch.stats.vit + bonus.vit;
  const ene = ch.stats.ene + bonus.ene;

  const baseMaxHp = Math.round(cls.baseHp + vit * cls.hpPerVit + (ch.level - 1) * cls.hpPerLevel + bonus.maxHp);
  const maxHp = Math.max(40, Math.round(baseMaxHp * (1 + bonus.maxHpPct / 100)));
  const maxMp = Math.max(20, Math.round(cls.baseMp + ene * cls.mpPerEne + (ch.level - 1) * cls.mpPerLevel + bonus.maxMp));

  const physStat =
    cls.atkStat === 'agi'
      ? agi * 0.85 + str * 0.35
      : cls.atkStat === 'hybrid'
        ? str * 0.72 + ene * 0.42
        : str * 0.92;
  const physAtk = Math.max(4, Math.round(6 + physStat * 0.75 + weaponAtk + bonus.atk));
  const magAtk = Math.max(4, Math.round(6 + ene * 0.95 + weaponMagAtk + bonus.magAtk));

  const rawDef = Math.round(4 + agi * 0.38 + gearDef + bonus.def);
  const defense = Math.max(1, Math.round(rawDef * (1 + bonus.defPct / 100)));
  const accuracy = Math.min(98, Math.round(76 + agi * 0.35 + ch.level * 0.4));
  const evasion = Math.min(48, Math.round(4 + agi * 0.22 + bonus.evadePct));
  const critPct = Math.min(55, Math.round(5 + agi * 0.08 + bonus.critPct));
  const attackSpeedSec = Math.max(0.28, 0.72 - agi * 0.004);

  return {
    str, agi, vit, ene,
    maxHp, maxMp, physAtk, magAtk, defense,
    accuracy, evasion, critPct, attackSpeedSec,
    fireRes: Math.min(75, bonus.fireRes),
    iceRes: Math.min(75, bonus.iceRes),
  };
}

export function createCharacterSave(
  slotIndex: number,
  name: string,
  classId: CharacterClassId,
  nowMs = Date.now()
): CharacterSave {
  const cls = CLASS_DEFS[classId];
  const cleanName = name.trim().slice(0, 12) || cls.shortName;
  const town = MAP_DEFS.lorencia;

  const ch: CharacterSave = {
    slotIndex,
    name: cleanName,
    classId,
    level: 1,
    exp: 0,
    nextLevelExp: expRequiredForLevel(1),
    stats: { ...cls.baseStats },
    unspentPoints: 0,
    hp: 100,
    mp: 50,
    zen: 250,
    mapId: 'lorencia',
    x: town.spawnX,
    y: town.spawnY,
    unlockedMaps: ['lorencia', 'outside-lorencia'],
    inventory: [],
    vault: [],
    equipment: {},
    quests: QUEST_DEFS.map((q) => ({
      questId: q.id,
      progress: 0,
      completed: false,
      claimed: false,
    })),
    killsTotal: 0,
    nextUid: 10,
    lastSavedMs: nowMs,
  };

  // Starter equipment tailored to class
  const starterWeapon = createItemFromTemplate(nextUid(ch, 'it'), CLASS_STARTER_WEAPON[classId]);
  const starterArmor = createItemFromTemplate(nextUid(ch, 'it'), 'cloth-tunic');
  ch.equipment.weapon = starterWeapon;
  ch.equipment.armor = starterArmor;

  // Starter supplies
  ch.inventory.push(createItemFromTemplate(nextUid(ch, 'it'), 'hp-potion', { quantity: 5 }));
  ch.inventory.push(createItemFromTemplate(nextUid(ch, 'it'), 'mp-potion', { quantity: 3 }));
  ch.inventory.push(createItemFromTemplate(nextUid(ch, 'it'), 'scroll-town', { quantity: 1 }));
  ch.inventory.push(createItemFromTemplate(nextUid(ch, 'it'), 'jewel-bless', { quantity: 1 }));

  const cs = computeCharacterStats(ch);
  ch.hp = cs.maxHp;
  ch.mp = cs.maxMp;
  syncQuestProgress(ch);
  return ch;
}

export function createEmptySaveBundle(): MuSaveBundle {
  return {
    version: 1,
    activeSlot: 0,
    slots: [null, null, null],
  };
}

export function createDefaultUIState(screen: 'title' | 'play' = 'title'): MuUIState {
  return {
    screen,
    panel: 'none',
    titleCursor: 0,
    createName: 'Arthur',
    createClassIndex: 0,
    createFocus: 'class',
    charCursor: 0,
    pendingStats: { str: 0, agi: 0, vit: 0, ene: 0 },
    pendingSpent: 0,
    invCursor: 0,
    invScroll: 0,
    equipCursor: 0,
    mapCursor: 0,
    activeNpcId: null,
    shopMode: 'buy',
    shopCursor: 0,
    shopScroll: 0,
    vaultMode: 'deposit',
    vaultCursor: 0,
    vaultScroll: 0,
    upgradeItemCursor: 0,
    upgradeJewel: 'jewel-bless',
    upgradeLastResult: null,
    questCursor: 0,
    menuCursor: 0,
    targetMonsterUid: null,
    levelUpFlashSec: 0,
    attackFlashSec: 0,
    facingX: 0,
    facingY: 1,
    skillCooldowns: [0, 0],
    attackCooldown: 0,
    regenAccumSec: 0,
    statusBanner: null,
    statusBannerUntilMs: 0,
  };
}

export function createInitialMuState(bundle?: MuSaveBundle): MuGameState {
  const save = bundle ?? createEmptySaveBundle();
  return {
    save,
    character: null,
    monsters: [],
    drops: [],
    effects: [],
    log: [
      { text: 'Welcome to MU ASCII! Select or create a hero.', color: '#FFFF55' },
      { text: 'Town NPCs: W/A/P/G/V/U/T/Q  Gate: South (>).', color: '#88CCFF' },
    ],
    respawnTimerSec: 0,
    simTimeSec: 0,
    ui: createDefaultUIState('title'),
  };
}

export function sanitizeSaveBundle(raw: Partial<MuSaveBundle> | null | undefined): MuSaveBundle {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.slots)) {
    return createEmptySaveBundle();
  }
  const slots: Array<CharacterSave | null> = [null, null, null];
  for (let i = 0; i < MAX_SAVE_SLOTS; i++) {
    const s = raw.slots[i];
    if (!s || typeof s !== 'object' || !CLASS_DEFS[s.classId]) continue;
    const mapId: MapId = MAP_DEFS[s.mapId] ? s.mapId : 'lorencia';
    const map = MAP_DEFS[mapId];
    const level = Math.max(1, Math.min(200, Math.round(s.level || 1)));
    const safeQuests = QUEST_DEFS.map((q) => {
      const found = Array.isArray(s.quests) ? s.quests.find((qp) => qp.questId === q.id) : null;
      return found
        ? {
            questId: q.id,
            progress: Math.max(0, Math.round(found.progress || 0)),
            completed: Boolean(found.completed),
            claimed: Boolean(found.claimed),
          }
        : { questId: q.id, progress: 0, completed: false, claimed: false };
    });
    const x = Math.max(1, Math.min(map.width - 2, Math.round(s.x ?? map.spawnX)));
    const y = Math.max(1, Math.min(map.height - 2, Math.round(s.y ?? map.spawnY)));
    slots[i] = {
      ...s,
      slotIndex: i,
      name: String(s.name || 'Hero').slice(0, 12),
      level,
      exp: Math.max(0, Math.round(s.exp || 0)),
      nextLevelExp: expRequiredForLevel(level),
      unspentPoints: Math.max(0, Math.round(s.unspentPoints || 0)),
      zen: Math.max(0, Math.round(s.zen || 0)),
      mapId,
      x: isTileWalkable(map, x, y) ? x : map.spawnX,
      y: isTileWalkable(map, x, y) ? y : map.spawnY,
      unlockedMaps: Array.isArray(s.unlockedMaps) && s.unlockedMaps.length > 0 ? s.unlockedMaps : ['lorencia', 'outside-lorencia'],
      inventory: Array.isArray(s.inventory) ? s.inventory : [],
      vault: Array.isArray(s.vault) ? s.vault : [],
      equipment: s.equipment && typeof s.equipment === 'object' ? s.equipment : {},
      quests: safeQuests,
      killsTotal: Math.max(0, Math.round(s.killsTotal || 0)),
      nextUid: Math.max(10, Math.round(s.nextUid || 10)),
      lastSavedMs: Number.isFinite(s.lastSavedMs) ? s.lastSavedMs : Date.now(),
    };
  }
  return {
    version: 1,
    activeSlot: Math.max(0, Math.min(MAX_SAVE_SLOTS - 1, Math.round(raw.activeSlot || 0))),
    slots,
  };
}

export function loadMuSaveBundle(): MuSaveBundle {
  try {
    const raw = window.localStorage.getItem(MU_SAVE_KEY);
    if (!raw) return createEmptySaveBundle();
    return sanitizeSaveBundle(JSON.parse(raw) as Partial<MuSaveBundle>);
  } catch {
    return createEmptySaveBundle();
  }
}

export function saveMuBundle(bundle: MuSaveBundle): void {
  try {
    window.localStorage.setItem(MU_SAVE_KEY, JSON.stringify(bundle));
  } catch {
    // Ignore storage restrictions
  }
}

export function persistActiveCharacter(state: MuGameState, nowMs = Date.now()): void {
  if (!state.character) return;
  state.character.lastSavedMs = nowMs;
  state.save.slots[state.character.slotIndex] = state.character;
  state.save.activeSlot = state.character.slotIndex;
  saveMuBundle(state.save);
}

export function findOpenSpotNear(
  mapId: MapId,
  cx: number,
  cy: number,
  radius: number,
  occupied: (x: number, y: number) => boolean,
  rng = Math.random
): { x: number; y: number } | null {
  const map = MAP_DEFS[mapId];
  for (let tries = 0; tries < 24; tries++) {
    const dx = Math.round((rng() * 2 - 1) * radius);
    const dy = Math.round((rng() * 2 - 1) * radius);
    const x = cx + dx;
    const y = cy + dy;
    if (isTileWalkable(map, x, y) && !occupied(x, y)) {
      return { x, y };
    }
  }
  if (isTileWalkable(map, cx, cy) && !occupied(cx, cy)) return { x: cx, y: cy };
  return null;
}

export function populateMapMonsters(state: MuGameState, rng = Math.random): void {
  state.monsters = [];
  state.drops = [];
  const ch = state.character;
  if (!ch) return;
  const map = MAP_DEFS[ch.mapId];
  if (map.isSafeTown) return;

  for (const zone of map.spawns) {
    const tpl = MONSTER_TEMPLATES[zone.monsterId];
    if (!tpl) continue;
    for (let i = 0; i < zone.count; i++) {
      const spot = findOpenSpotNear(
        ch.mapId,
        zone.x,
        zone.y,
        zone.radius,
        (x, y) =>
          (x === ch.x && y === ch.y) ||
          state.monsters.some((m) => m.x === x && m.y === y),
        rng
      );
      if (!spot) continue;
      state.monsters.push({
        uid: nextUid(ch, 'm'),
        templateId: tpl.id,
        name: tpl.name,
        glyph: tpl.glyph,
        color: tpl.color,
        level: tpl.level,
        hp: tpl.maxHp,
        maxHp: tpl.maxHp,
        damage: tpl.damage,
        defense: tpl.defense,
        expReward: tpl.expReward,
        x: spot.x,
        y: spot.y,
        homeX: spot.x,
        homeY: spot.y,
        moveCooldown: 0.4 + rng() * 0.6,
        attackCooldown: 0.5,
        hitFlash: 0,
        isBoss: Boolean(tpl.isBoss),
      });
    }
  }
}

export function enterCharacter(state: MuGameState, ch: CharacterSave): void {
  state.character = ch;
  state.save.slots[ch.slotIndex] = ch;
  state.save.activeSlot = ch.slotIndex;
  state.ui.screen = 'play';
  state.ui.panel = 'none';
  state.ui.targetMonsterUid = null;
  state.ui.pendingStats = { ...ch.stats };
  state.ui.pendingSpent = 0;
  populateMapMonsters(state);
  pushLog(state, `Entered ${MAP_DEFS[ch.mapId].name}. Safe travels, ${ch.name}!`, '#FFFF55');
}

export function grantExperience(state: MuGameState, amount: number): boolean {
  const ch = state.character;
  if (!ch || amount <= 0) return false;
  ch.exp += amount;
  let leveled = false;
  while (ch.exp >= ch.nextLevelExp) {
    ch.exp -= ch.nextLevelExp;
    ch.level += 1;
    ch.unspentPoints += POINTS_PER_LEVEL; // EXACTLY 5 attribute points per level
    ch.nextLevelExp = expRequiredForLevel(ch.level);
    const cs = computeCharacterStats(ch);
    ch.hp = cs.maxHp;
    ch.mp = cs.maxMp;
    leveled = true;
    state.ui.levelUpFlashSec = 2.0;
    pushLog(state, `LEVEL UP! You reached Lv ${ch.level}! (+${POINTS_PER_LEVEL} stat pts)`, '#FFFF55');
    // Automatically unlock maps whose level requirement is now met
    for (const mid of MAP_ORDER) {
      if (ch.level >= MAP_DEFS[mid].minLevel && !ch.unlockedMaps.includes(mid)) {
        ch.unlockedMaps.push(mid);
        pushLog(state, `New map unlocked: ${MAP_DEFS[mid].name}!`, '#55FFFF');
      }
    }
  }
  syncQuestProgress(ch);
  return leveled;
}

export function openAttributePanel(state: MuGameState): void {
  if (!state.character) return;
  state.ui.panel = 'character';
  state.ui.charCursor = 0;
  state.ui.pendingStats = { ...state.character.stats };
  state.ui.pendingSpent = 0;
}

export function adjustPendingStat(state: MuGameState, key: StatKey, delta: number): boolean {
  const ch = state.character;
  if (!ch) return false;
  if (delta > 0) {
    if (ch.unspentPoints - state.ui.pendingSpent < delta) return false;
    state.ui.pendingStats[key] += delta;
    state.ui.pendingSpent += delta;
    return true;
  }
  if (delta < 0) {
    const canRefund = state.ui.pendingStats[key] - ch.stats[key];
    if (canRefund <= 0) return false;
    const refund = Math.min(canRefund, -delta);
    state.ui.pendingStats[key] -= refund;
    state.ui.pendingSpent -= refund;
    return true;
  }
  return false;
}

export function confirmAttributeAllocation(state: MuGameState): boolean {
  const ch = state.character;
  if (!ch || state.ui.pendingSpent <= 0) return false;
  ch.stats = { ...state.ui.pendingStats };
  ch.unspentPoints = Math.max(0, ch.unspentPoints - state.ui.pendingSpent);
  state.ui.pendingSpent = 0;
  const cs = computeCharacterStats(ch);
  ch.hp = Math.min(ch.hp, cs.maxHp);
  ch.mp = Math.min(ch.mp, cs.maxMp);
  pushLog(state, 'Attributes updated! Stats recalculated.', '#55FF66');
  return true;
}

export function addItemToInventory(ch: CharacterSave, item: ItemInstance): boolean {
  if (item.stackable) {
    const existing = ch.inventory.find((i) => i.templateId === item.templateId);
    if (existing) {
      existing.quantity += item.quantity;
      return true;
    }
  }
  if (ch.inventory.length >= MAX_INVENTORY_SLOTS) return false;
  ch.inventory.push(item);
  syncQuestProgress(ch);
  return true;
}

export function canEquipItem(ch: CharacterSave, item: ItemInstance): { ok: boolean; reason?: string } {
  if (!isEquippableCategory(item.category)) return { ok: false, reason: 'Not equippable' };
  const cs = computeCharacterStats(ch);
  if (ch.level < item.reqLevel) return { ok: false, reason: `Requires Lv ${item.reqLevel}` };
  if (cs.str < item.reqStr) return { ok: false, reason: `Requires STR ${item.reqStr}` };
  if (cs.agi < item.reqAgi) return { ok: false, reason: `Requires AGI ${item.reqAgi}` };
  if (cs.ene < item.reqEne) return { ok: false, reason: `Requires ENE ${item.reqEne}` };
  if (item.category === 'weapon' && item.weaponType) {
    const allowed = CLASS_DEFS[ch.classId].allowedWeaponTypes;
    if (!allowed.includes(item.weaponType)) {
      return { ok: false, reason: `${CLASS_DEFS[ch.classId].shortName} cannot wield ${item.weaponType}` };
    }
  }
  if (item.classRestrict && !item.classRestrict.includes(ch.classId)) {
    return { ok: false, reason: 'Class restricted' };
  }
  return { ok: true };
}

export function equipInventoryItem(state: MuGameState, invIndex: number): boolean {
  const ch = state.character;
  if (!ch || invIndex < 0 || invIndex >= ch.inventory.length) return false;
  const item = ch.inventory[invIndex];
  const check = canEquipItem(ch, item);
  if (!check.ok) {
    pushLog(state, `Cannot equip ${item.name}: ${check.reason}`, '#FF5555');
    return false;
  }

  let slot: EquipmentSlotId | null = getTargetSlotForItem(item.category);
  if (!slot) return false;
  // Support dual ring slots seamlessly
  if (item.category === 'ring') {
    if (!ch.equipment.ring1) slot = 'ring1';
    else if (!ch.equipment.ring2) slot = 'ring2';
    else slot = 'ring1';
  }

  const prev = ch.equipment[slot];
  ch.inventory.splice(invIndex, 1);
  if (prev) ch.inventory.push(prev);
  ch.equipment[slot] = item;

  const cs = computeCharacterStats(ch);
  ch.hp = Math.min(ch.hp, cs.maxHp);
  ch.mp = Math.min(ch.mp, cs.maxMp);
  pushLog(state, `Equipped ${formatItemDisplayName(item)}.`, item.color);
  return true;
}

export function unequipSlot(state: MuGameState, slot: EquipmentSlotId): boolean {
  const ch = state.character;
  if (!ch) return false;
  const item = ch.equipment[slot];
  if (!item) return false;
  if (ch.inventory.length >= MAX_INVENTORY_SLOTS) {
    pushLog(state, 'Inventory full! Make space first.', '#FF5555');
    return false;
  }
  delete ch.equipment[slot];
  ch.inventory.push(item);
  const cs = computeCharacterStats(ch);
  ch.hp = Math.min(ch.hp, cs.maxHp);
  ch.mp = Math.min(ch.mp, cs.maxMp);
  pushLog(state, `Unequipped ${item.name}.`, '#CCCCCC');
  return true;
}

export function useInventoryItem(state: MuGameState, invIndex: number): boolean {
  const ch = state.character;
  if (!ch || invIndex < 0 || invIndex >= ch.inventory.length) return false;
  const item = ch.inventory[invIndex];
  const cs = computeCharacterStats(ch);

  if (item.category === 'potion-hp') {
    if (ch.hp >= cs.maxHp) {
      pushLog(state, 'HP is already full.', '#AAAAAA');
      return false;
    }
    const heal = Math.min(cs.maxHp - ch.hp, 75);
    ch.hp += heal;
    consumeStack(ch, invIndex, 1);
    pushLog(state, `Used Health Potion (+${heal} HP).`, '#55FF66');
    return true;
  }
  if (item.category === 'potion-mp') {
    if (ch.mp >= cs.maxMp) {
      pushLog(state, 'MP is already full.', '#AAAAAA');
      return false;
    }
    const gain = Math.min(cs.maxMp - ch.mp, 60);
    ch.mp += gain;
    consumeStack(ch, invIndex, 1);
    pushLog(state, `Used Mana Potion (+${gain} MP).`, '#55AAFF');
    return true;
  }
  if (item.category === 'scroll-town') {
    consumeStack(ch, invIndex, 1);
    teleportToMap(state, 'lorencia', true);
    return true;
  }
  if (isEquippableCategory(item.category)) {
    return equipInventoryItem(state, invIndex);
  }
  return false;
}

export function useQuickPotion(state: MuGameState, kind: 'potion-hp' | 'potion-mp'): boolean {
  const ch = state.character;
  if (!ch) return false;
  const idx = ch.inventory.findIndex((i) => i.category === kind);
  if (idx < 0) {
    pushLog(state, `No ${kind === 'potion-hp' ? 'Health' : 'Mana'} Potions left!`, '#FF5555');
    return false;
  }
  return useInventoryItem(state, idx);
}

function consumeStack(ch: CharacterSave, invIndex: number, qty: number): void {
  const item = ch.inventory[invIndex];
  if (!item) return;
  item.quantity -= qty;
  if (item.quantity <= 0) {
    ch.inventory.splice(invIndex, 1);
  }
}

export function buyShopItem(state: MuGameState, templateId: string): boolean {
  const ch = state.character;
  const tpl = ITEM_TEMPLATES[templateId];
  if (!ch || !tpl) return false;
  if (ch.zen < tpl.price) {
    pushLog(state, `Need ${tpl.price} Zen for ${tpl.name}.`, '#FF5555');
    return false;
  }
  const newItem = createItemFromTemplate(nextUid(ch, 'it'), templateId);
  if (!addItemToInventory(ch, newItem)) {
    pushLog(state, 'Inventory is full!', '#FF5555');
    return false;
  }
  ch.zen -= tpl.price;
  pushLog(state, `Bought ${tpl.name} for ${tpl.price} Zen.`, '#55FF66');
  return true;
}

export function sellInventoryItem(state: MuGameState, invIndex: number): boolean {
  const ch = state.character;
  if (!ch || invIndex < 0 || invIndex >= ch.inventory.length) return false;
  const item = ch.inventory[invIndex];
  const value = item.sellPrice * (item.stackable ? 1 : 1);
  ch.zen += value;
  pushLog(state, `Sold ${item.name} for ${value} Zen.`, '#FFFF55');
  consumeStack(ch, invIndex, 1);
  return true;
}

export function transferVaultItem(
  state: MuGameState,
  mode: 'deposit' | 'withdraw',
  idx: number
): boolean {
  const ch = state.character;
  if (!ch) return false;
  if (mode === 'deposit') {
    if (idx < 0 || idx >= ch.inventory.length) return false;
    if (ch.vault.length >= MAX_VAULT_SLOTS) {
      pushLog(state, 'Vault is full!', '#FF5555');
      return false;
    }
    const [item] = ch.inventory.splice(idx, 1);
    ch.vault.push(item);
    pushLog(state, `Stored ${formatItemDisplayName(item)} in Vault.`, '#88CCFF');
    return true;
  }
  if (idx < 0 || idx >= ch.vault.length) return false;
  const item = ch.vault[idx];
  if (!addItemToInventory(ch, item)) {
    pushLog(state, 'Inventory is full!', '#FF5555');
    return false;
  }
  ch.vault.splice(idx, 1);
  pushLog(state, `Withdrew ${formatItemDisplayName(item)} from Vault.`, '#88CCFF');
  return true;
}

export function getUpgradeableItems(ch: CharacterSave): Array<{ item: ItemInstance; equippedSlot?: EquipmentSlotId; invIndex?: number }> {
  const list: Array<{ item: ItemInstance; equippedSlot?: EquipmentSlotId; invIndex?: number }> = [];
  for (const slot of EQUIP_SLOT_ORDER) {
    const item = ch.equipment[slot];
    if (item && isEquippableCategory(item.category)) {
      list.push({ item, equippedSlot: slot });
    }
  }
  ch.inventory.forEach((item, invIndex) => {
    if (isEquippableCategory(item.category)) {
      list.push({ item, invIndex });
    }
  });
  return list;
}

export function attemptEquipmentUpgrade(
  state: MuGameState,
  itemIndex: number,
  jewelType: 'jewel-bless' | 'jewel-soul',
  rng = Math.random
): boolean {
  const ch = state.character;
  if (!ch) return false;
  const list = getUpgradeableItems(ch);
  const entry = list[itemIndex];
  if (!entry) return false;

  const jewelIdx = ch.inventory.findIndex((i) => i.category === jewelType);
  if (jewelIdx < 0) {
    const msg = `You need a ${jewelType === 'jewel-bless' ? 'Jewel of Bless' : 'Jewel of Soul'}!`;
    state.ui.upgradeLastResult = {
      success: false, itemName: entry.item.name, oldLevel: entry.item.level, newLevel: entry.item.level, message: msg,
    };
    pushLog(state, msg, '#FF5555');
    return false;
  }

  const rule = getUpgradeSuccessChance(entry.item.level, jewelType);
  if (!rule.allowed) {
    state.ui.upgradeLastResult = {
      success: false, itemName: entry.item.name, oldLevel: entry.item.level, newLevel: entry.item.level, message: rule.note,
    };
    pushLog(state, rule.note, '#FFAA33');
    return false;
  }

  const oldLv = entry.item.level;
  consumeStack(ch, jewelIdx, 1);

  const roll = rng() * 100;
  if (roll < rule.chancePct) {
    entry.item.level += 1;
    const msg = `SUCCESS! ${entry.item.name} upgraded to +${entry.item.level}!`;
    state.ui.upgradeLastResult = {
      success: true, itemName: entry.item.name, oldLevel: oldLv, newLevel: entry.item.level, message: msg,
    };
    pushLog(state, msg, '#55FF66');
    return true;
  }

  // Controlled failure — never destroys rare/legendary/ancient gear!
  if (jewelType === 'jewel-soul' && oldLv >= 6) {
    entry.item.level = Math.max(0, oldLv - 1);
    const msg = `FAILED... ${entry.item.name} dropped to +${entry.item.level}.`;
    state.ui.upgradeLastResult = {
      success: false, itemName: entry.item.name, oldLevel: oldLv, newLevel: entry.item.level, message: msg,
    };
    pushLog(state, msg, '#FF5555');
  } else {
    const msg = `FAILED... Jewel consumed; ${entry.item.name} stayed +${oldLv}.`;
    state.ui.upgradeLastResult = {
      success: false, itemName: entry.item.name, oldLevel: oldLv, newLevel: oldLv, message: msg,
    };
    pushLog(state, msg, '#FFAA33');
  }
  return false;
}

export function teleportToMap(state: MuGameState, targetMap: MapId, free = false): boolean {
  const ch = state.character;
  const map = MAP_DEFS[targetMap];
  if (!ch || !map) return false;
  if (ch.level < map.minLevel) {
    pushLog(state, `${map.name} requires Level ${map.minLevel}+!`, '#FF5555');
    return false;
  }
  if (!free && map.teleportCost > 0) {
    if (ch.zen < map.teleportCost) {
      pushLog(state, `Need ${map.teleportCost} Zen to warp to ${map.name}.`, '#FF5555');
      return false;
    }
    ch.zen -= map.teleportCost;
  }
  ch.mapId = targetMap;
  ch.x = map.spawnX;
  ch.y = map.spawnY;
  if (!ch.unlockedMaps.includes(targetMap)) ch.unlockedMaps.push(targetMap);
  state.ui.panel = 'none';
  state.ui.targetMonsterUid = null;
  populateMapMonsters(state);
  syncQuestProgress(ch);
  pushLog(state, `Teleported to ${map.name}.`, '#55FFFF');
  return true;
}

export function rollMonsterDrop(
  ch: CharacterSave,
  monster: MonsterEntity,
  lootTier: number,
  rng = Math.random
): { zen: number; items: ItemInstance[] } {
  const tpl = MONSTER_TEMPLATES[monster.templateId];
  const items: ItemInstance[] = [];
  if (!tpl) return { zen: 0, items };

  const zen = Math.round(tpl.zenMin + rng() * (tpl.zenMax - tpl.zenMin));

  // Chance for Jewel of Bless / Soul
  if (rng() < tpl.jewelChance) {
    const jId = lootTier >= 3 && rng() < 0.45 ? 'jewel-soul' : 'jewel-bless';
    items.push(createItemFromTemplate(nextUid(ch, 'it'), jId, { rng }));
  }

  // Chance for equipment or consumable drop
  if (rng() < tpl.dropChance) {
    if (rng() < 0.34 && !tpl.isBoss) {
      const potId = rng() < 0.65 ? 'hp-potion' : 'mp-potion';
      items.push(createItemFromTemplate(nextUid(ch, 'it'), potId, { quantity: 1 + (rng() < 0.3 ? 1 : 0) }));
    } else {
      const candidates = ITEM_TEMPLATE_LIST.filter(
        (t) =>
          isEquippableCategory(t.category) &&
          t.tier <= Math.min(5, lootTier + (tpl.isBoss ? 1 : 0)) &&
          t.tier >= Math.max(1, lootTier - 2)
      );
      const pool = candidates.length > 0 ? candidates : ITEM_TEMPLATE_LIST.filter((t) => isEquippableCategory(t.category));
      const picked = pool[Math.floor(rng() * pool.length)];
      const rarity = rollRarityForTier(lootTier + (tpl.isBoss ? 1 : 0), rng);
      const startLv = tpl.isBoss && rng() < 0.65 ? 1 + Math.floor(rng() * 3) : 0;
      items.push(createItemFromTemplate(nextUid(ch, 'it'), picked.id, { rarity, level: startLv, rng }));
    }
  }

  return { zen, items };
}

export function pickupDropsAtPlayer(state: MuGameState): void {
  const ch = state.character;
  if (!ch) return;
  for (let i = state.drops.length - 1; i >= 0; i--) {
    const d = state.drops[i];
    if (d.x === ch.x && d.y === ch.y) {
      if (d.zenAmount > 0) {
        ch.zen += d.zenAmount;
        pushLog(state, `Picked up ${d.zenAmount} Zen.`, '#FFFF55');
        state.drops.splice(i, 1);
      } else if (addItemToInventory(ch, d.item)) {
        pushLog(state, `Picked up ${formatItemDisplayName(d.item)}.`, d.item.color);
        if (d.item.rarity === 'rare' || d.item.rarity === 'legendary' || d.item.rarity === 'ancient') {
          const rareQ = ch.quests.find((q) => q.questId === 'find-rare');
          if (rareQ && !rareQ.completed) {
            rareQ.progress = 1;
            rareQ.completed = true;
          }
        }
        state.drops.splice(i, 1);
      } else {
        pushLog(state, 'Inventory full! Cannot pick up item.', '#FF5555');
      }
    }
  }
}

export function syncQuestProgress(ch: CharacterSave): void {
  for (const qp of ch.quests) {
    if (qp.claimed) continue;
    const def = QUEST_DEFS.find((q) => q.id === qp.questId);
    if (!def) continue;
    if (def.kind === 'level') {
      qp.progress = Math.min(def.targetCount, ch.level);
      if (ch.level >= def.targetCount) qp.completed = true;
    } else if (def.kind === 'visit-map' && def.targetId) {
      if (ch.mapId === def.targetId || ch.unlockedMaps.includes(def.targetId as MapId)) {
        qp.progress = 1;
        qp.completed = true;
      }
    } else if (def.kind === 'collect-potion') {
      const pot = ch.inventory.find((i) => i.category === 'potion-hp')?.quantity ?? 0;
      qp.progress = Math.min(def.targetCount, pot);
      if (pot >= def.targetCount) qp.completed = true;
    }
  }
}

export function claimQuestReward(state: MuGameState, questId: string): boolean {
  const ch = state.character;
  if (!ch) return false;
  syncQuestProgress(ch);
  const qp = ch.quests.find((q) => q.questId === questId);
  const def = QUEST_DEFS.find((q) => q.id === questId);
  if (!qp || !def || !qp.completed || qp.claimed) return false;

  qp.claimed = true;
  ch.zen += def.rewardZen;
  if (def.rewardItemTemplate) {
    const qty = def.rewardItemTemplate === 'hp-potion' ? 5 : 1;
    addItemToInventory(ch, createItemFromTemplate(nextUid(ch, 'it'), def.rewardItemTemplate, { quantity: qty }));
  }
  grantExperience(state, def.rewardExp);
  pushLog(state, `Quest complete: ${def.title}! (+${def.rewardZen} Zen, +${def.rewardExp} EXP)`, '#FFFF55');
  return true;
}

export function findAdjacentNpc(state: MuGameState): NpcEntity | null {
  const ch = state.character;
  if (!ch) return null;
  const map = MAP_DEFS[ch.mapId];
  return (
    map.npcs.find((n) => Math.abs(n.x - ch.x) <= 1 && Math.abs(n.y - ch.y) <= 1) ?? null
  );
}

export function interactWithNpc(state: MuGameState, npc: NpcEntity): void {
  state.ui.activeNpcId = npc.id;
  pushLog(state, `${npc.name}: "${npc.greeting}"`, npc.color);
  switch (npc.role) {
    case 'weapon':
    case 'armor':
    case 'potion':
    case 'general':
      state.ui.panel = 'shop';
      state.ui.shopMode = 'buy';
      state.ui.shopCursor = 0;
      state.ui.shopScroll = 0;
      break;
    case 'vault':
      state.ui.panel = 'vault';
      state.ui.vaultMode = 'deposit';
      state.ui.vaultCursor = 0;
      break;
    case 'upgrade':
      state.ui.panel = 'upgrade';
      state.ui.upgradeItemCursor = 0;
      state.ui.upgradeLastResult = null;
      break;
    case 'teleport':
      state.ui.panel = 'map';
      state.ui.mapCursor = 0;
      break;
    case 'quest':
      state.ui.panel = 'quests';
      state.ui.questCursor = 0;
      break;
  }
}

export function playerAttackTarget(
  state: MuGameState,
  target: MonsterEntity,
  powerMult = 1.0,
  isMagic = false,
  rng = Math.random
): boolean {
  const ch = state.character;
  if (!ch || target.hp <= 0) return false;
  const cs = computeCharacterStats(ch);
  state.ui.targetMonsterUid = target.uid;
  state.ui.attackFlashSec = 0.22;

  const hitChance = Math.max(55, Math.min(98, cs.accuracy - target.level * 0.4 + ch.level * 0.4));
  if (rng() * 100 > hitChance) {
    pushLog(state, `You miss ${target.name}.`, '#AAAAAA');
    state.effects.push({ x: target.x, y: target.y, text: 'MISS', color: '#AAAAAA', lifeSec: 0.6 });
    return false;
  }

  const baseAtk = isMagic ? cs.magAtk : cs.physAtk;
  const variance = 0.88 + rng() * 0.24;
  let dmg = Math.max(2, Math.round((baseAtk * powerMult - target.defense * 0.55) * variance));
  const isCrit = rng() * 100 < cs.critPct;
  if (isCrit) dmg = Math.round(dmg * 1.65);

  target.hp = Math.max(0, target.hp - dmg);
  target.hitFlash = 0.2;

  pushLog(
    state,
    isCrit
      ? `CRIT! ${target.name} receives ${dmg} damage!`
      : `You attack ${target.name} for ${dmg} damage.`,
    isCrit ? '#FFFF55' : '#FFFFFF'
  );
  state.effects.push({
    x: target.x,
    y: target.y,
    text: `${dmg}${isCrit ? '!' : ''}`,
    color: isCrit ? '#FFFF55' : '#FF7755',
    lifeSec: 0.65,
  });

  if (target.hp <= 0) {
    handleMonsterDefeated(state, target, rng);
  }
  return true;
}

function handleMonsterDefeated(state: MuGameState, m: MonsterEntity, rng = Math.random): void {
  const ch = state.character;
  if (!ch) return;
  const map = MAP_DEFS[ch.mapId];
  ch.killsTotal += 1;
  state.monsters = state.monsters.filter((x) => x.uid !== m.uid);
  if (state.ui.targetMonsterUid === m.uid) state.ui.targetMonsterUid = null;

  pushLog(state, `${m.name} defeated! (+${m.expReward} EXP)`, '#55FF66');

  // Update kill quests
  for (const qp of ch.quests) {
    const def = QUEST_DEFS.find((q) => q.id === qp.questId);
    if (!def || qp.completed || def.kind !== 'kill') continue;
    if (!def.targetId || def.targetId === m.templateId) {
      qp.progress = Math.min(def.targetCount, qp.progress + 1);
      if (qp.progress >= def.targetCount) {
        qp.completed = true;
        pushLog(state, `Quest ready: ${def.title}! Press Q to claim.`, '#FFFF55');
      }
    }
  }

  grantExperience(state, m.expReward);

  // Drop Zen & items directly on the tile
  const drop = rollMonsterDrop(ch, m, map.lootTier, rng);
  if (drop.zen > 0) {
    state.drops.push({
      uid: nextUid(ch, 'd'),
      x: m.x,
      y: m.y,
      zenAmount: drop.zen,
      item: createItemFromTemplate(nextUid(ch, 'it'), 'hp-potion'),
      ageSec: 0,
    });
  }
  for (const it of drop.items) {
    const spot = findOpenSpotNear(ch.mapId, m.x, m.y, 1, () => false, rng) ?? { x: m.x, y: m.y };
    state.drops.push({
      uid: nextUid(ch, 'd'),
      x: spot.x,
      y: spot.y,
      zenAmount: 0,
      item: it,
      ageSec: 0,
    });
    if (it.rarity !== 'normal' || it.category === 'jewel-bless' || it.category === 'jewel-soul') {
      pushLog(state, `Dropped: ${formatItemDisplayName(it)}!`, it.color);
    }
  }
}

export function triggerPlayerAttack(state: MuGameState, rng = Math.random): boolean {
  const ch = state.character;
  if (!ch || state.ui.attackCooldown > 0) return false;
  const cs = computeCharacterStats(ch);
  const cls = CLASS_DEFS[ch.classId];
  const isRange = cls.id === 'fairy-elf' || cls.id === 'dark-wizard';
  const maxRange = isRange ? 4 : 1;

  // Prefer nearest monster within attack range
  let best: MonsterEntity | null = null;
  let bestDist = Infinity;
  for (const m of state.monsters) {
    const dist = Math.max(Math.abs(m.x - ch.x), Math.abs(m.y - ch.y));
    if (dist <= maxRange && dist < bestDist) {
      bestDist = dist;
      best = m;
    }
  }
  if (!best) {
    const npc = findAdjacentNpc(state);
    if (npc) {
      interactWithNpc(state, npc);
      return true;
    }
    pushLog(state, 'No enemy in range.', '#777777');
    return false;
  }
  state.ui.attackCooldown = cs.attackSpeedSec;
  return playerAttackTarget(state, best, 1.0, cls.atkStat === 'ene', rng);
}

export function triggerPlayerSkill(state: MuGameState, skillSlot: 0 | 1, rng = Math.random): boolean {
  const ch = state.character;
  if (!ch) return false;
  const cls = CLASS_DEFS[ch.classId];
  const skill = cls.skills[skillSlot];
  if (!skill) return false;
  if (state.ui.skillCooldowns[skillSlot] > 0) {
    pushLog(state, `${skill.name} is recharging...`, '#AAAAAA');
    return false;
  }
  if (ch.mp < skill.manaCost) {
    pushLog(state, `Need ${skill.manaCost} MP for ${skill.name}!`, '#55AAFF');
    return false;
  }
  const cs = computeCharacterStats(ch);

  if (skill.kind === 'heal') {
    ch.mp -= skill.manaCost;
    state.ui.skillCooldowns[skillSlot] = skill.cooldownSec;
    const heal = Math.round(35 + cs.ene * skill.powerMult);
    ch.hp = Math.min(cs.maxHp, ch.hp + heal);
    pushLog(state, `${skill.name} restored ${heal} HP!`, '#55FF66');
    return true;
  }

  const inRange = state.monsters.filter(
    (m) => Math.max(Math.abs(m.x - ch.x), Math.abs(m.y - ch.y)) <= skill.range
  );
  if (inRange.length === 0) {
    pushLog(state, `No enemy in range for ${skill.name}.`, '#AAAAAA');
    return false;
  }

  ch.mp -= skill.manaCost;
  state.ui.skillCooldowns[skillSlot] = skill.cooldownSec;
  pushLog(state, `You cast ${skill.name}!`, cls.glyphColor);

  const isMagic = cls.atkStat === 'ene' || skill.kind === 'hybrid-wave';
  if (skill.kind === 'melee-aoe' || skill.kind === 'hybrid-wave') {
    for (const m of [...inRange]) {
      playerAttackTarget(state, m, skill.powerMult, isMagic, rng);
    }
  } else {
    inRange.sort(
      (a, b) =>
        Math.abs(a.x - ch.x) + Math.abs(a.y - ch.y) - (Math.abs(b.x - ch.x) + Math.abs(b.y - ch.y))
    );
    playerAttackTarget(state, inRange[0], skill.powerMult, isMagic, rng);
  }
  return true;
}

export function movePlayer(state: MuGameState, dx: number, dy: number, rng = Math.random): boolean {
  const ch = state.character;
  if (!ch) return false;
  state.ui.facingX = dx;
  state.ui.facingY = dy;
  const nx = ch.x + dx;
  const ny = ch.y + dy;
  const map = MAP_DEFS[ch.mapId];

  // Bump into monster -> quick melee attack
  const foe = state.monsters.find((m) => m.x === nx && m.y === ny);
  if (foe) {
    if (state.ui.attackCooldown <= 0) {
      const cs = computeCharacterStats(ch);
      state.ui.attackCooldown = cs.attackSpeedSec;
      playerAttackTarget(state, foe, 1.0, CLASS_DEFS[ch.classId].atkStat === 'ene', rng);
    }
    return false;
  }

  // Bump into NPC -> open dialogue/shop/service
  const npc = map.npcs.find((n) => n.x === nx && n.y === ny);
  if (npc) {
    interactWithNpc(state, npc);
    return false;
  }

  if (!isTileWalkable(map, nx, ny)) return false;
  ch.x = nx;
  ch.y = ny;

  // Floor trap damage
  if (getTileKind(map, nx, ny) === 'trap') {
    const trapDmg = Math.max(4, Math.round(6 + map.lootTier * 5));
    ch.hp = Math.max(1, ch.hp - trapDmg);
    pushLog(state, `Spike trap! You take ${trapDmg} damage.`, '#FF5555');
  }

  // Pick up loot automatically on walk-over
  pickupDropsAtPlayer(state);

  // Check map portal
  const portal = map.portals.find((p) => p.x === nx && p.y === ny);
  if (portal) {
    if (ch.level < portal.minLevel) {
      pushLog(state, `${portal.label} requires Level ${portal.minLevel}+!`, '#FFAA33');
    } else {
      ch.mapId = portal.targetMap;
      ch.x = portal.targetX;
      ch.y = portal.targetY;
      if (!ch.unlockedMaps.includes(portal.targetMap)) {
        ch.unlockedMaps.push(portal.targetMap);
      }
      populateMapMonsters(state, rng);
      syncQuestProgress(ch);
      pushLog(state, `Entered ${MAP_DEFS[portal.targetMap].name}.`, '#55FFFF');
    }
  }
  return true;
}

export function stepMuSimulation(state: MuGameState, dtSec: number, rng = Math.random): void {
  const ch = state.character;
  if (!ch || state.ui.screen !== 'play' || state.ui.panel !== 'none') return;
  const dt = Math.min(0.25, Math.max(0, dtSec));
  state.simTimeSec += dt;

  if (state.ui.attackCooldown > 0) state.ui.attackCooldown = Math.max(0, state.ui.attackCooldown - dt);
  if (state.ui.skillCooldowns[0] > 0) state.ui.skillCooldowns[0] = Math.max(0, state.ui.skillCooldowns[0] - dt);
  if (state.ui.skillCooldowns[1] > 0) state.ui.skillCooldowns[1] = Math.max(0, state.ui.skillCooldowns[1] - dt);
  if (state.ui.levelUpFlashSec > 0) state.ui.levelUpFlashSec = Math.max(0, state.ui.levelUpFlashSec - dt);
  if (state.ui.attackFlashSec > 0) state.ui.attackFlashSec = Math.max(0, state.ui.attackFlashSec - dt);

  for (let i = state.effects.length - 1; i >= 0; i--) {
    state.effects[i].lifeSec -= dt;
    if (state.effects[i].lifeSec <= 0) state.effects.splice(i, 1);
  }

  // Gentle town / out-of-combat regen
  const map = MAP_DEFS[ch.mapId];
  const cs = computeCharacterStats(ch);
  state.ui.regenAccumSec += dt;
  if (state.ui.regenAccumSec >= (map.isSafeTown ? 0.8 : 2.6)) {
    state.ui.regenAccumSec = 0;
    if (ch.hp < cs.maxHp) ch.hp = Math.min(cs.maxHp, ch.hp + (map.isSafeTown ? Math.ceil(cs.maxHp * 0.14) : 2));
    if (ch.mp < cs.maxMp) ch.mp = Math.min(cs.maxMp, ch.mp + (map.isSafeTown ? Math.ceil(cs.maxMp * 0.18) : 3));
  }

  if (map.isSafeTown) return;

  // Step monsters
  for (const m of state.monsters) {
    if (m.hitFlash > 0) m.hitFlash = Math.max(0, m.hitFlash - dt);
    if (m.attackCooldown > 0) m.attackCooldown = Math.max(0, m.attackCooldown - dt);
    if (m.moveCooldown > 0) m.moveCooldown -= dt;

    const tpl = MONSTER_TEMPLATES[m.templateId];
    if (!tpl) continue;

    const dx = ch.x - m.x;
    const dy = ch.y - m.y;
    const cheb = Math.max(Math.abs(dx), Math.abs(dy));

    if (cheb <= tpl.attackRange) {
      if (m.attackCooldown <= 0) {
        m.attackCooldown = m.isBoss ? 1.05 : 1.3;
        if (rng() * 100 < cs.evasion) {
          pushLog(state, `You evade ${m.name}'s attack!`, '#55FFFF');
        } else {
          const variance = 0.88 + rng() * 0.24;
          const raw = Math.max(1, Math.round((m.damage - cs.defense * 0.62) * variance));
          ch.hp = Math.max(0, ch.hp - raw);
          pushLog(state, `${m.name} hits you for ${raw} damage.`, '#FF7777');
          if (ch.hp <= 0) {
            // Safe respawn back in Lorencia town keeping all gear & progress!
            const penaltyZen = Math.min(ch.zen, Math.round(ch.level * 15));
            ch.zen = Math.max(0, ch.zen - penaltyZen);
            ch.mapId = 'lorencia';
            ch.x = MAP_DEFS.lorencia.spawnX;
            ch.y = MAP_DEFS.lorencia.spawnY;
            ch.hp = Math.round(cs.maxHp * 0.75);
            ch.mp = Math.round(cs.maxMp * 0.75);
            populateMapMonsters(state, rng);
            pushLog(state, `You fell in battle! Returned to Lorencia (-${penaltyZen} Zen).`, '#FF5555');
            return;
          }
        }
      }
      continue;
    }

    if (m.moveCooldown > 0) continue;
    m.moveCooldown = 1 / Math.max(0.4, tpl.speed);

    let stepX = 0;
    let stepY = 0;
    if (cheb <= tpl.aggroRange) {
      stepX = dx === 0 ? 0 : dx > 0 ? 1 : -1;
      stepY = dy === 0 ? 0 : dy > 0 ? 1 : -1;
    } else if (rng() < 0.35) {
      const dirs: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      [stepX, stepY] = dirs[Math.floor(rng() * dirs.length)];
    }

    if (stepX !== 0 || stepY !== 0) {
      const tries: [number, number][] = [[m.x + stepX, m.y + stepY], [m.x + stepX, m.y], [m.x, m.y + stepY]];
      for (const [tx, ty] of tries) {
        if (tx === ch.x && ty === ch.y) break;
        if (isTileWalkable(map, tx, ty) && !state.monsters.some((o) => o !== m && o.x === tx && o.y === ty)) {
          m.x = tx;
          m.y = ty;
          break;
        }
      }
    }
  }

  // Respawn monsters over time if density drops
  state.respawnTimerSec += dt;
  if (state.respawnTimerSec >= 8.0) {
    state.respawnTimerSec = 0;
    for (const zone of map.spawns) {
      const alive = state.monsters.filter((m) => m.templateId === zone.monsterId).length;
      const totalWanted = map.spawns
        .filter((z) => z.monsterId === zone.monsterId)
        .reduce((acc, z) => acc + z.count, 0);
      if (alive < totalWanted) {
        const tpl = MONSTER_TEMPLATES[zone.monsterId];
        if (!tpl) continue;
        const spot = findOpenSpotNear(
          ch.mapId,
          zone.x,
          zone.y,
          zone.radius,
          (x, y) =>
            Math.max(Math.abs(x - ch.x), Math.abs(y - ch.y)) < 4 ||
            state.monsters.some((m) => m.x === x && m.y === y),
          rng
        );
        if (spot) {
          state.monsters.push({
            uid: nextUid(ch, 'm'),
            templateId: tpl.id,
            name: tpl.name,
            glyph: tpl.glyph,
            color: tpl.color,
            level: tpl.level,
            hp: tpl.maxHp,
            maxHp: tpl.maxHp,
            damage: tpl.damage,
            defense: tpl.defense,
            expReward: tpl.expReward,
            x: spot.x,
            y: spot.y,
            homeX: spot.x,
            homeY: spot.y,
            moveCooldown: 0.5,
            attackCooldown: 0.8,
            hitFlash: 0,
            isBoss: Boolean(tpl.isBoss),
          });
        }
      }
    }
  }
}

export function getShopItemsForNpc(npc: NpcEntity | null): string[] {
  if (!npc) return [...SHOP_STOCK.general];
  if (npc.role === 'weapon') return [...SHOP_STOCK.weapon];
  if (npc.role === 'armor') return [...SHOP_STOCK.armor];
  if (npc.role === 'potion') return [...SHOP_STOCK.potion];
  return [...SHOP_STOCK.general];
}

export function getRarityColor(rarity: ItemInstance['rarity']): string {
  return RARITY_COLORS[rarity] ?? '#DDDDDD';
}
