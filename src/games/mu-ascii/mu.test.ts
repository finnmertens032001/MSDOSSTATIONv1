import assert from 'node:assert/strict';
import test from 'node:test';
import { hasGlyph } from '../../launcher/vgaFont';
import { CLASS_LIST } from './classes';
import { createItemFromTemplate, EQUIPMENT_SETS } from './items';
import { isTileWalkable, MAP_DEFS, MAP_ORDER, TILE_DEFS } from './maps';
import {
  addItemToInventory,
  adjustPendingStat,
  attemptEquipmentUpgrade,
  buyShopItem,
  claimQuestReward,
  computeCharacterStats,
  confirmAttributeAllocation,
  createCharacterSave,
  createInitialMuState,
  enterCharacter,
  equipInventoryItem,
  expRequiredForLevel,
  getActiveSetCounts,
  getUpgradeableItems,
  grantExperience,
  openAttributePanel,
  playerAttackTarget,
  POINTS_PER_LEVEL,
  sanitizeSaveBundle,
  sellInventoryItem,
  teleportToMap,
  transferVaultItem,
} from './simulation';

function makePlayingState(classId: 'dark-knight' | 'dark-wizard' | 'fairy-elf' | 'magic-gladiator' = 'dark-knight') {
  const st = createInitialMuState();
  const ch = createCharacterSave(0, 'Tester', classId, 1000);
  enterCharacter(st, ch);
  return { st, ch };
}

test('all 4 classes create valid heroes in Lorencia with starter gear & potions', () => {
  for (const cls of CLASS_LIST) {
    const { ch } = makePlayingState(cls.id);
    assert.equal(ch.classId, cls.id);
    assert.equal(ch.mapId, 'lorencia');
    assert.ok(ch.equipment.weapon, `${cls.id} should have starter weapon`);
    assert.ok(ch.equipment.armor, `${cls.id} should have starter armor`);
    assert.ok(ch.inventory.some((i) => i.category === 'potion-hp'));
    assert.ok(ch.inventory.some((i) => i.category === 'potion-mp'));
    assert.ok(ch.inventory.some((i) => i.category === 'jewel-bless'));
    const cs = computeCharacterStats(ch);
    assert.equal(ch.hp, cs.maxHp);
    assert.equal(ch.mp, cs.maxMp);
  }
});

test('leveling grants EXACTLY +5 stat points per level and manual allocation updates stats', () => {
  const { st, ch } = makePlayingState('dark-knight');
  const baseStr = ch.stats.str;
  const baseAtk = computeCharacterStats(ch).physAtk;
  const need = expRequiredForLevel(1);
  const leveled = grantExperience(st, need);
  assert.equal(leveled, true);
  assert.equal(ch.level, 2);
  assert.equal(ch.unspentPoints, POINTS_PER_LEVEL);
  assert.equal(POINTS_PER_LEVEL, 5);
  assert.equal(ch.stats.str, baseStr, 'must not auto-allocate stat points');

  // Grant 2 more levels -> total 15 unspent
  grantExperience(st, expRequiredForLevel(2) + expRequiredForLevel(3));
  assert.equal(ch.level, 4);
  assert.equal(ch.unspentPoints, 15);

  openAttributePanel(st);
  assert.equal(adjustPendingStat(st, 'str', 5), true);
  assert.equal(adjustPendingStat(st, 'vit', 3), true);
  assert.equal(adjustPendingStat(st, 'vit', -1), true);
  assert.equal(st.ui.pendingSpent, 7);
  assert.equal(confirmAttributeAllocation(st), true);
  assert.equal(ch.unspentPoints, 8);
  assert.equal(ch.stats.str, baseStr + 5);
  assert.ok(computeCharacterStats(ch).physAtk > baseAtk);
});

test('combat deals damage, kills monsters, awards XP, Zen, and updates kill quest', () => {
  const { st, ch } = makePlayingState('dark-knight');
  teleportToMap(st, 'outside-lorencia', true);
  assert.ok(st.monsters.length > 0);
  const goblin = st.monsters.find((m) => m.templateId === 'goblin') ?? st.monsters[0];
  goblin.hp = 5;
  const startExp = ch.exp;
  const startKills = ch.killsTotal;

  playerAttackTarget(st, goblin, 2.0, false, () => 0.1);
  assert.equal(ch.killsTotal, startKills + 1);
  assert.ok(ch.exp > startExp || ch.level > 1);
  assert.ok(st.drops.length > 0);

  if (goblin.templateId === 'goblin') {
    const q = ch.quests.find((x) => x.questId === 'kill-goblins')!;
    assert.equal(q.progress, 1);
  }
});

test('equipment requirements enforced and Dragon set 2/3/5-piece bonuses activate', () => {
  const { st, ch } = makePlayingState('dark-knight');
  const baseStats = computeCharacterStats(ch);

  // Under-leveled knight cannot equip Dragon Armor yet
  const dArmor = createItemFromTemplate('test-da', 'dragon-armor');
  addItemToInventory(ch, dArmor);
  const idx = ch.inventory.findIndex((i) => i.uid === 'test-da');
  assert.equal(equipInventoryItem(st, idx), false);

  // Raise level & STR to meet requirements and equip all 5 Dragon set pieces
  ch.level = 25;
  ch.stats.str = 60;
  const beforeSet = computeCharacterStats(ch);

  const pieces = EQUIPMENT_SETS.dragon.pieceTemplates;
  for (let p = 0; p < pieces.length; p++) {
    const it = createItemFromTemplate(`set-${p}`, pieces[p]);
    addItemToInventory(ch, it);
    const iIdx = ch.inventory.findIndex((i) => i.uid === `set-${p}`);
    assert.equal(equipInventoryItem(st, iIdx), true);
  }
  assert.equal(getActiveSetCounts(ch).dragon, 5);
  const afterSet = computeCharacterStats(ch);
  assert.ok(afterSet.str >= beforeSet.str + 5, '2pc +5 STR should apply');
  assert.ok(afterSet.maxHp > beforeSet.maxHp, '5pc +12% Max HP should apply');
  assert.ok(afterSet.critPct >= beforeSet.critPct + 6, '5pc +6% Crit should apply');
  assert.ok(afterSet.defense > baseStats.defense);
});

test('Jewel of Bless upgrades reliably up to +6 and Jewel of Soul handles success & controlled failure', () => {
  const { st, ch } = makePlayingState('dark-knight');
  addItemToInventory(ch, createItemFromTemplate('jb-extra', 'jewel-bless', { quantity: 6 }));
  addItemToInventory(ch, createItemFromTemplate('js-extra', 'jewel-soul', { quantity: 5 }));

  const list = getUpgradeableItems(ch);
  assert.ok(list.length > 0);
  const target = list[0].item;
  assert.equal(target.level, 0);

  // Upgrade +0 -> +6 with Bless (always rng = 0.0 -> success)
  for (let i = 0; i < 6; i++) {
    assert.equal(attemptEquipmentUpgrade(st, 0, 'jewel-bless', () => 0.0), true);
  }
  assert.equal(target.level, 6);

  // Bless must reject at +6
  assert.equal(attemptEquipmentUpgrade(st, 0, 'jewel-bless', () => 0.0), false);
  assert.equal(target.level, 6);

  // Soul succeeds +6 -> +7
  assert.equal(attemptEquipmentUpgrade(st, 0, 'jewel-soul', () => 0.0), true);
  assert.equal(target.level, 7);

  // Soul controlled failure at +7 drops to +6 (never destroys gear!)
  assert.equal(attemptEquipmentUpgrade(st, 0, 'jewel-soul', () => 0.99), false);
  assert.equal(target.level, 6);
  assert.ok(ch.equipment.weapon, 'item must never be destroyed');
});

test('shop buy/sell, vault deposit/withdraw, teleport gating, and quest single-claim work', () => {
  const { st, ch } = makePlayingState('dark-knight');
  ch.zen = 500;
  const startHpPots = ch.inventory.find((i) => i.category === 'potion-hp')!.quantity;
  assert.equal(buyShopItem(st, 'hp-potion'), true);
  assert.equal(ch.zen, 480);
  assert.equal(ch.inventory.find((i) => i.category === 'potion-hp')!.quantity, startHpPots + 1);

  const potIdx = ch.inventory.findIndex((i) => i.category === 'potion-hp');
  assert.equal(sellInventoryItem(st, potIdx), true);
  assert.ok(ch.zen > 480);

  // Vault deposit & withdraw
  const invLen = ch.inventory.length;
  assert.equal(transferVaultItem(st, 'deposit', 0), true);
  assert.equal(ch.vault.length, 1);
  assert.equal(transferVaultItem(st, 'withdraw', 0), true);
  assert.equal(ch.vault.length, 0);
  assert.equal(ch.inventory.length, invLen);

  // Level-gated teleport
  assert.equal(teleportToMap(st, 'icarus', false), false);
  ch.level = 50;
  ch.zen = 5000;
  assert.equal(teleportToMap(st, 'icarus', false), true);
  assert.equal(ch.mapId, 'icarus');

  // Quest single claim (add 3 potions to reach target of 8)
  addItemToInventory(ch, createItemFromTemplate('q-pots', 'hp-potion', { quantity: 3 }));
  const qZenBefore = ch.zen;
  assert.equal(claimQuestReward(st, 'collect-potions'), true);
  assert.ok(ch.zen > qZenBefore);
  assert.equal(claimQuestReward(st, 'collect-potions'), false, 'cannot claim twice');
});

test('all 8 maps have walkable spawns/portals and every rendered glyph exists in vgaFont', () => {
  assert.equal(MAP_ORDER.length, 8);
  for (const id of MAP_ORDER) {
    const map = MAP_DEFS[id];
    assert.equal(isTileWalkable(map, map.spawnX, map.spawnY), true, `${id} spawn must be walkable`);
    for (const p of map.portals) {
      assert.equal(isTileWalkable(map, p.x, p.y), true, `${id} portal (${p.x},${p.y}) must be walkable`);
    }
    for (const row of map.tiles) {
      assert.equal(row.length, map.width, `${id} tile row width mismatch`);
    }
  }
  for (const def of Object.values(TILE_DEFS)) {
    assert.equal(hasGlyph(def.ch), true, `Missing VGA glyph for tile char '${def.ch}'`);
  }
});

test('save bundle sanitization preserves valid hero and clamps invalid fields', () => {
  const { ch } = makePlayingState('fairy-elf');
  ch.level = 999;
  ch.zen = -50;
  ch.mapId = 'lorencia';
  const cleaned = sanitizeSaveBundle({ version: 1, activeSlot: 5, slots: [ch, null, null] });
  assert.equal(cleaned.activeSlot, 2);
  assert.equal(cleaned.slots[0]?.level, 200);
  assert.equal(cleaned.slots[0]?.zen, 0);
  assert.equal(cleaned.slots[0]?.classId, 'fairy-elf');
});
