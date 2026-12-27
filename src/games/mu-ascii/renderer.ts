import { CLASS_DEFS, CLASS_LIST } from './classes';
import {
  EQUIPMENT_SETS,
  EQUIP_SLOT_LABELS,
  EQUIP_SLOT_ORDER,
  formatItemDisplayName,
  getUpgradeSuccessChance,
  ITEM_TEMPLATES,
  RARITY_COLORS,
  RARITY_LABELS,
} from './items';
import { getTileKind, MAP_DEFS, MAP_ORDER, TILE_DEFS } from './maps';
import { QUEST_DEFS } from './monsters';
import {
  computeCharacterStats,
  getActiveSetCounts,
  getShopItemsForNpc,
  getUpgradeableItems,
  MAX_INVENTORY_SLOTS,
  MAX_VAULT_SLOTS,
} from './simulation';
import type {
  CharacterSave,
  EquipmentSetId,
  ItemInstance,
  MonsterEntity,
  MuGameState,
  StatKey,
} from './types';
import { TEXT_CANVAS_H, TEXT_CANVAS_W, TextBuffer } from '../../launcher/textBuffer';

const BG = '#000000';
const PANEL_BG = '#060812';
const SEL_BG = '#006B7D';
const SEL_AMBER_BG = '#9E5500';
const SEL_GREEN_BG = '#136B36';
const BORDER_CYAN = '#33BBDD';
const BORDER_GOLD = '#EEBB44';
const DIM = '#666B77';
const TEXT = '#DDDDDD';
const BRIGHT = '#FFFFFF';
const YELLOW = '#FFFF55';
const GREEN = '#55FF66';
const RED = '#FF5555';
const BLUE = '#55AAFF';
const CYAN = '#55FFFF';
const MAGENTA = '#FF55FF';
const ORANGE = '#FFAA33';

const MAP_BOX_X = 1;
const MAP_BOX_Y = 1;
const MAP_BOX_W = 48;
const MAP_BOX_H = 21; // interior: 46 x 19
const MAP_VIEW_W = MAP_BOX_W - 2;
const MAP_VIEW_H = MAP_BOX_H - 2;

const HUD_BOX_X = 50;
const HUD_BOX_Y = 1;
const HUD_BOX_W = 29;
const HUD_BOX_H = 21;

const LOG_BOX_X = 1;
const LOG_BOX_Y = 22;
const LOG_BOX_W = 78;
const LOG_BOX_H = 5; // interior: 3 log rows (23,24,25)

const STAT_KEYS: readonly StatKey[] = ['str', 'agi', 'vit', 'ene'];
const STAT_LABELS: Record<StatKey, string> = {
  str: 'STR',
  agi: 'AGI',
  vit: 'VIT',
  ene: 'ENE',
};

function drawBar(
  buf: TextBuffer,
  x: number,
  y: number,
  width: number,
  current: number,
  max: number,
  fillFg: string,
  emptyFg: string,
  bg = PANEL_BG
): void {
  const safeMax = Math.max(1, max);
  const ratio = Math.max(0, Math.min(1, current / safeMax));
  const filled = Math.round(ratio * width);
  for (let i = 0; i < width; i++) {
    const isFill = i < filled;
    buf.setCell(x + i, y, isFill ? '#' : '.', isFill ? fillFg : emptyFg, bg);
  }
}

function summarizeBonuses(item: ItemInstance): string[] {
  const out: string[] = [];
  if (item.baseAtk) out.push(`ATK +${item.baseAtk + item.level * 2}`);
  if (item.baseMagAtk) out.push(`MAG +${item.baseMagAtk + item.level * 2}`);
  if (item.baseDef) out.push(`DEF +${item.baseDef + Math.round(item.level * 1.5)}`);
  const b = item.bonuses;
  if (b.str) out.push(`STR +${b.str}`);
  if (b.agi) out.push(`AGI +${b.agi}`);
  if (b.vit) out.push(`VIT +${b.vit}`);
  if (b.ene) out.push(`ENE +${b.ene}`);
  if (b.maxHp) out.push(`HP +${b.maxHp}`);
  if (b.maxHpPct) out.push(`HP +${b.maxHpPct}%`);
  if (b.maxMp) out.push(`MP +${b.maxMp}`);
  if (b.def) out.push(`DEF +${b.def}`);
  if (b.defPct) out.push(`DEF +${b.defPct}%`);
  if (b.atk) out.push(`ATK +${b.atk}`);
  if (b.magAtk) out.push(`MAG +${b.magAtk}`);
  if (b.critPct) out.push(`CRIT +${b.critPct}%`);
  if (b.evadePct) out.push(`EVADE +${b.evadePct}%`);
  if (b.fireRes) out.push(`FIRE RES +${b.fireRes}%`);
  if (b.iceRes) out.push(`ICE RES +${b.iceRes}%`);
  return out;
}

export class MuAsciiRenderer {
  readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly buf = new TextBuffer();

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = TEXT_CANVAS_W;
    this.canvas.height = TEXT_CANVAS_H;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('Unable to acquire 2D context for MU ASCII');
    this.ctx = ctx;
  }

  render(state: MuGameState, nowMs = Date.now()): HTMLCanvasElement {
    const b = this.buf;
    b.clear(TEXT, BG);

    if (state.ui.screen === 'title') {
      this.renderTitleScreen(state, nowMs);
    } else if (state.ui.screen === 'create') {
      this.renderCreateScreen(state, nowMs);
    } else if (state.character) {
      this.renderWorldPlay(state, state.character, nowMs);
      if (state.ui.panel !== 'none') {
        this.renderActivePanel(state, state.character);
      }
      if (state.ui.screen === 'exit-confirm') {
        this.renderExitConfirm();
      }
    } else {
      this.renderTitleScreen(state, nowMs);
    }

    b.renderToCanvas(this.ctx);
    return this.canvas;
  }

  private renderTitleScreen(state: MuGameState, nowMs: number): void {
    const b = this.buf;
    b.drawDoubleBox(1, 1, 78, 28, BORDER_GOLD, BG, true);
    b.drawBorderLabel(3, 1, 'MU ASCII v1.0 - MS-DOS 1994', BORDER_GOLD, YELLOW, BG);

    const logo = [
      ' __  __  _   _     _     ____   ____ ___ ___ ',
      '|  \\/  || | | |   / \\   / ___| / ___|_ _|_ _|',
      '| |\\/| || | | |  / _ \\  \\___ \\| |    | | | | ',
      '| |  | || |_| | / ___ \\  ___) | |___ | | | | ',
      '|_|  |_| \\___/ /_/   \\_\\|____/ \\____|___|___|',
    ];
    for (let i = 0; i < logo.length; i++) {
      b.writeCentered(2, 3 + i, 76, logo[i], i < 2 ? YELLOW : ORANGE, BG);
    }

    b.writeCentered(2, 9, 76, 'PERSISTENT ASCII ACTION RPG  |  LORE OF EIGHT REALMS', CYAN, BG);
    b.writeCentered(2, 10, 76, '------------------------------------------------------', DIM, BG);

    // 3 persistent save slots
    b.drawSingleBox(10, 12, 60, 11, BORDER_CYAN, PANEL_BG, true);
    b.drawBorderLabel(12, 12, 'Select Hero Slot', BORDER_CYAN, BRIGHT, PANEL_BG);

    for (let i = 0; i < 3; i++) {
      const slot = state.save.slots[i];
      const selected = state.ui.titleCursor === i;
      const rowY = 14 + i * 3;
      const bg = selected ? SEL_BG : PANEL_BG;
      b.fillRect(12, rowY, 56, 2, ' ', BRIGHT, bg);
      const marker = selected ? '>' : ' ';

      if (slot) {
        const cls = CLASS_DEFS[slot.classId];
        const mapName = MAP_DEFS[slot.mapId]?.name ?? 'Lorencia';
        b.writeText(13, rowY, `${marker} Slot ${i + 1}: ${slot.name}`, selected ? YELLOW : BRIGHT, bg);
        b.writeText(38, rowY, `[${cls.name}]`, selected ? BRIGHT : cls.glyphColor, bg);
        b.writeText(
          15,
          rowY + 1,
          `Lv ${slot.level}  |  ${mapName}  |  Zen: ${slot.zen}  |  Kills: ${slot.killsTotal}`,
          selected ? BRIGHT : TEXT,
          bg
        );
      } else {
        b.writeText(13, rowY, `${marker} Slot ${i + 1}: [ EMPTY - Create New Hero ]`, selected ? YELLOW : GREEN, bg);
        b.writeText(15, rowY + 1, 'Press ENTER to forge a new adventurer', selected ? BRIGHT : DIM, bg);
      }
    }

    const blink = Math.floor(nowMs / 500) % 2 === 0;
    b.writeCentered(
      2,
      24,
      76,
      blink ? '>>> PRESS ENTER TO BEGIN YOUR QUEST <<<' : '    PRESS ENTER TO BEGIN YOUR QUEST    ',
      YELLOW,
      BG
    );

    b.writeCentered(
      2,
      26,
      76,
      'UP/DN: Slot   ENT: Play/New   DEL: Erase   ESC: DiskDeck',
      TEXT,
      BG
    );
    b.writeCentered(
      2,
      27,
      76,
      '4 Classes | 8 Maps | 4 Sets | Jewel Upgrades (+9) | Quests',
      DIM,
      BG
    );
  }

  private renderCreateScreen(state: MuGameState, nowMs: number): void {
    const b = this.buf;
    b.drawDoubleBox(1, 1, 78, 28, BORDER_GOLD, BG, true);
    b.drawBorderLabel(3, 1, 'Create New Hero', BORDER_GOLD, YELLOW, BG);

    const slotLabel = `Save Slot ${state.ui.titleCursor + 1}`;
    b.writeText(4, 3, slotLabel, CYAN, BG);

    // Name box
    const nameFocused = state.ui.createFocus === 'name';
    b.drawSingleBox(4, 4, 34, 3, nameFocused ? YELLOW : BORDER_CYAN, PANEL_BG, true);
    b.drawBorderLabel(6, 4, 'Hero Name (TAB to switch)', nameFocused ? YELLOW : BORDER_CYAN, BRIGHT, PANEL_BG);
    const cursorCh = nameFocused && Math.floor(nowMs / 420) % 2 === 0 ? '_' : '';
    b.writeText(6, 5, `${state.ui.createName}${cursorCh}`, BRIGHT, PANEL_BG, 28);

    // Class list
    const clsFocused = state.ui.createFocus === 'class';
    b.drawSingleBox(4, 8, 34, 15, clsFocused ? YELLOW : BORDER_CYAN, PANEL_BG, true);
    b.drawBorderLabel(6, 8, 'Choose Class', clsFocused ? YELLOW : BORDER_CYAN, BRIGHT, PANEL_BG);

    for (let i = 0; i < CLASS_LIST.length; i++) {
      const cls = CLASS_LIST[i];
      const sel = state.ui.createClassIndex === i;
      const y = 10 + i * 3;
      const bg = sel ? SEL_BG : PANEL_BG;
      b.fillRect(6, y, 30, 2, ' ', BRIGHT, bg);
      b.writeText(7, y, `${sel ? '>' : ' '} ${cls.name}`, sel ? YELLOW : cls.glyphColor, bg);
      b.writeText(9, y + 1, `HP:${cls.baseHp} MP:${cls.baseMp} [${cls.shortName}]`, sel ? BRIGHT : DIM, bg);
    }

    // Class preview panel
    const cur = CLASS_LIST[state.ui.createClassIndex] ?? CLASS_LIST[0];
    b.drawSingleBox(40, 4, 36, 19, cur.glyphColor, PANEL_BG, true);
    b.drawBorderLabel(42, 4, `${cur.name} Preview`, cur.glyphColor, BRIGHT, PANEL_BG);

    b.writeText(42, 6, 'World Glyph:', DIM, PANEL_BG);
    b.writeText(55, 6, '@', cur.glyphColor, PANEL_BG);
    b.writeText(57, 6, `(${cur.shortName})`, TEXT, PANEL_BG);

    b.writeWrapped(42, 8, 32, 3, cur.description, BRIGHT, PANEL_BG);

    b.writeText(42, 12, 'Starting Attributes:', YELLOW, PANEL_BG);
    b.writeText(42, 13, `STR: ${String(cur.baseStats.str).padEnd(4)} AGI: ${cur.baseStats.agi}`, TEXT, PANEL_BG);
    b.writeText(42, 14, `VIT: ${String(cur.baseStats.vit).padEnd(4)} ENE: ${cur.baseStats.ene}`, TEXT, PANEL_BG);

    b.writeText(42, 16, `Weapons: ${cur.allowedWeaponTypes.join(', ')}`, CYAN, PANEL_BG, 32);
    b.writeText(42, 18, 'Class Skills:', YELLOW, PANEL_BG);
    b.writeClipped(42, 19, `[1] ${cur.skills[0].name} (${cur.skills[0].manaCost}MP)`, 32, GREEN, PANEL_BG);
    b.writeClipped(42, 20, `[2] ${cur.skills[1].name} (${cur.skills[1].manaCost}MP)`, 32, BLUE, PANEL_BG);

    b.writeCentered(2, 25, 76, 'TAB: Switch Class/Name   UP/DN: Choose Class   Type: Hero Name', TEXT, BG);
    b.writeCentered(2, 27, 76, 'ENTER: Enter Lorencia   ESC: Back to Save Slots', YELLOW, BG);
  }

  private renderWorldPlay(state: MuGameState, ch: CharacterSave, nowMs: number): void {
    const b = this.buf;
    const map = MAP_DEFS[ch.mapId];
    const cls = CLASS_DEFS[ch.classId];
    const cs = computeCharacterStats(ch);

    // 1. World Viewport Frame
    const borderCol = state.ui.levelUpFlashSec > 0 ? YELLOW : map.borderColor;
    b.drawDoubleBox(MAP_BOX_X, MAP_BOX_Y, MAP_BOX_W, MAP_BOX_H, borderCol, BG, true);
    const coordStr = ` ${ch.x},${ch.y} `;
    const fullLabel = `${map.name} - ${map.subtitle}`;
    const maxLabelLen = MAP_BOX_W - coordStr.length - 8;
    const borderLabel = fullLabel.length <= maxLabelLen ? fullLabel : map.name.slice(0, maxLabelLen);
    b.drawBorderLabel(MAP_BOX_X + 2, MAP_BOX_Y, borderLabel, borderCol, BRIGHT, BG);
    b.writeText(MAP_BOX_X + MAP_BOX_W - coordStr.length - 2, MAP_BOX_Y, coordStr, DIM, BG);

    // Camera centered on player, clamped within map dimensions
    const camX = Math.max(0, Math.min(Math.max(0, map.width - MAP_VIEW_W), ch.x - Math.floor(MAP_VIEW_W / 2)));
    const camY = Math.max(0, Math.min(Math.max(0, map.height - MAP_VIEW_H), ch.y - Math.floor(MAP_VIEW_H / 2)));

    // Render terrain
    for (let sy = 0; sy < MAP_VIEW_H; sy++) {
      const my = camY + sy;
      for (let sx = 0; sx < MAP_VIEW_W; sx++) {
        const mx = camX + sx;
        const kind = getTileKind(map, mx, my);
        const def = TILE_DEFS[kind];
        let chDraw = def.ch;
        let fgDraw = def.fg;
        // Subtle animated fountain/water shimmer
        if ((kind === 'water' || kind === 'fountain') && (mx + my + Math.floor(nowMs / 450)) % 4 === 0) {
          chDraw = kind === 'fountain' ? '*' : '~';
          fgDraw = kind === 'fountain' ? BRIGHT : CYAN;
        }
        // Subtle grass/snow texture variation
        if (kind === 'grass' && (mx * 7 + my * 13) % 11 === 0) {
          chDraw = ',';
          fgDraw = '#245529';
        }
        if (kind === 'snow' && (mx * 5 + my * 11) % 9 === 0) {
          chDraw = '*';
          fgDraw = '#6699BB';
        }
        b.setCell(MAP_BOX_X + 1 + sx, MAP_BOX_Y + 1 + sy, chDraw, fgDraw, BG);
      }
    }

    // Highlight portals gently
    for (const p of map.portals) {
      const sx = p.x - camX;
      const sy = p.y - camY;
      if (sx >= 0 && sx < MAP_VIEW_W && sy >= 0 && sy < MAP_VIEW_H) {
        const pulse = Math.floor(nowMs / 420) % 2 === 0;
        b.setCell(MAP_BOX_X + 1 + sx, MAP_BOX_Y + 1 + sy, p.targetMap === 'lorencia' ? '<' : '>', pulse ? YELLOW : MAGENTA, BG);
      }
    }

    // Render ground drops
    for (const d of state.drops) {
      const sx = d.x - camX;
      const sy = d.y - camY;
      if (sx < 0 || sx >= MAP_VIEW_W || sy < 0 || sy >= MAP_VIEW_H) continue;
      if (d.zenAmount > 0) {
        b.setCell(MAP_BOX_X + 1 + sx, MAP_BOX_Y + 1 + sy, '$', YELLOW, BG);
      } else {
        b.setCell(MAP_BOX_X + 1 + sx, MAP_BOX_Y + 1 + sy, d.item.glyph, d.item.color, BG);
      }
    }

    // Render NPCs
    for (const n of map.npcs) {
      const sx = n.x - camX;
      const sy = n.y - camY;
      if (sx < 0 || sx >= MAP_VIEW_W || sy < 0 || sy >= MAP_VIEW_H) continue;
      b.setCell(MAP_BOX_X + 1 + sx, MAP_BOX_Y + 1 + sy, n.glyph, n.color, '#111622');
    }

    // Render monsters
    for (const m of state.monsters) {
      const sx = m.x - camX;
      const sy = m.y - camY;
      if (sx < 0 || sx >= MAP_VIEW_W || sy < 0 || sy >= MAP_VIEW_H) continue;
      const fg = m.hitFlash > 0 ? BRIGHT : m.color;
      const bg = m.hitFlash > 0 ? '#771111' : m.isBoss ? '#2A0808' : BG;
      b.setCell(MAP_BOX_X + 1 + sx, MAP_BOX_Y + 1 + sy, m.glyph, fg, bg);
    }

    // Render player '@'
    const psx = ch.x - camX;
    const psy = ch.y - camY;
    if (psx >= 0 && psx < MAP_VIEW_W && psy >= 0 && psy < MAP_VIEW_H) {
      const pBg = state.ui.attackFlashSec > 0 ? '#554400' : state.ui.levelUpFlashSec > 0 ? '#443800' : BG;
      b.setCell(MAP_BOX_X + 1 + psx, MAP_BOX_Y + 1 + psy, '@', cls.glyphColor, pBg);
    }

    // Render floating combat numbers
    for (const ef of state.effects) {
      const sx = ef.x - camX;
      const sy = ef.y - camY - 1;
      if (sy >= 0 && sy < MAP_VIEW_H && sx >= 0 && sx < MAP_VIEW_W - 2) {
        b.writeClipped(MAP_BOX_X + 1 + sx, MAP_BOX_Y + 1 + sy, ef.text, 5, ef.color, BG);
      }
    }

    // 2. Right-hand Character HUD Panel
    b.drawDoubleBox(HUD_BOX_X, HUD_BOX_Y, HUD_BOX_W, HUD_BOX_H, BORDER_CYAN, PANEL_BG, true);
    b.drawBorderLabel(HUD_BOX_X + 2, HUD_BOX_Y, 'Hero Status', BORDER_CYAN, BRIGHT, PANEL_BG);

    const hx = HUD_BOX_X + 2;
    const hw = HUD_BOX_W - 4; // 25 cols inner
    b.writeClipped(hx, 2, `${ch.name}`, 14, BRIGHT, PANEL_BG);
    b.writeText(hx + 15, 2, `[${cls.shortName}]`, cls.glyphColor, PANEL_BG);
    b.writeText(hx + 20, 2, `Lv${String(ch.level).padStart(2, ' ')}`, YELLOW, PANEL_BG);

    // HP Bar
    b.writeText(hx, 4, 'HP', RED, PANEL_BG);
    drawBar(b, hx + 3, 4, 12, ch.hp, cs.maxHp, RED, '#442020');
    b.writeText(hx + 16, 4, `${ch.hp}/${cs.maxHp}`.slice(0, 9).padStart(9, ' '), BRIGHT, PANEL_BG);

    // MP Bar
    b.writeText(hx, 5, 'MP', BLUE, PANEL_BG);
    drawBar(b, hx + 3, 5, 12, ch.mp, cs.maxMp, BLUE, '#1A2B44');
    b.writeText(hx + 16, 5, `${ch.mp}/${cs.maxMp}`.slice(0, 9).padStart(9, ' '), BRIGHT, PANEL_BG);

    // EXP Bar
    const expPct = Math.min(99, Math.round((ch.exp / Math.max(1, ch.nextLevelExp)) * 100));
    b.writeText(hx, 6, 'XP', YELLOW, PANEL_BG);
    drawBar(b, hx + 3, 6, 17, ch.exp, ch.nextLevelExp, YELLOW, '#3B3618');
    b.writeText(hx + 21, 6, `${String(expPct).padStart(3, ' ')}%`, YELLOW, PANEL_BG);

    b.writeText(hx, 7, '-'.repeat(hw), DIM, PANEL_BG);

    // Primary attributes
    b.writeText(hx, 8, `STR:${String(cs.str).padStart(3, ' ')}`, TEXT, PANEL_BG);
    b.writeText(hx + 13, 8, `AGI:${String(cs.agi).padStart(3, ' ')}`, TEXT, PANEL_BG);
    b.writeText(hx, 9, `VIT:${String(cs.vit).padStart(3, ' ')}`, TEXT, PANEL_BG);
    b.writeText(hx + 13, 9, `ENE:${String(cs.ene).padStart(3, ' ')}`, TEXT, PANEL_BG);

    if (ch.unspentPoints > 0) {
      b.fillRowBg(hx, 10, hw, SEL_AMBER_BG, YELLOW);
      b.writeClipped(hx, 10, `PTS: ${ch.unspentPoints}  [Press C]`, hw, YELLOW, SEL_AMBER_BG);
    } else {
      b.writeText(hx, 10, `PTS: 0`, DIM, PANEL_BG);
      b.writeText(hx + 11, 10, `Zen:${String(ch.zen).padStart(7, ' ')}`, YELLOW, PANEL_BG);
    }
    if (ch.unspentPoints > 0) {
      b.writeText(hx, 11, `Zen: ${ch.zen}`, YELLOW, PANEL_BG);
    } else {
      b.writeText(hx, 11, `ATK:${String(cs.physAtk).padStart(3, ' ')}`, ORANGE, PANEL_BG);
      b.writeText(hx + 9, 11, `MAG:${String(cs.magAtk).padStart(3, ' ')}`, CYAN, PANEL_BG);
      b.writeText(hx + 18, 11, `DEF:${String(cs.defense).padStart(3, ' ')}`, GREEN, PANEL_BG);
    }

    if (ch.unspentPoints > 0) {
      b.writeText(hx, 12, `ATK:${cs.physAtk} MAG:${cs.magAtk} D:${cs.defense}`, TEXT, PANEL_BG, hw);
    } else {
      b.writeText(hx, 12, `CRT:${cs.critPct}%  EVA:${cs.evasion}%  K:${ch.killsTotal}`, DIM, PANEL_BG, hw);
    }

    b.writeText(hx, 13, '-'.repeat(hw), DIM, PANEL_BG);

    // Skills quick status
    for (let s = 0; s < 2; s++) {
      const sk = cls.skills[s];
      const cd = state.ui.skillCooldowns[s];
      const ready = cd <= 0 && ch.mp >= sk.manaCost;
      const cdLabel = cd > 0 ? `${cd.toFixed(1)}s` : `${sk.manaCost}MP`;
      b.writeText(hx, 14 + s, `[${sk.key}]`, ready ? YELLOW : DIM, PANEL_BG);
      b.writeClipped(hx + 4, 14 + s, sk.name, 14, ready ? BRIGHT : DIM, PANEL_BG);
      b.writeText(hx + 19, 14 + s, cdLabel.padStart(6, ' '), cd > 0 ? ORANGE : ready ? BLUE : RED, PANEL_BG);
    }

    // Potions count line
    const hpQty = ch.inventory.find((i) => i.category === 'potion-hp')?.quantity ?? 0;
    const mpQty = ch.inventory.find((i) => i.category === 'potion-mp')?.quantity ?? 0;
    b.writeText(hx, 16, `HP[P]:${String(hpQty).padStart(2, ' ')}`, hpQty > 0 ? RED : DIM, PANEL_BG);
    b.writeText(hx + 12, 16, `MP[O]:${String(mpQty).padStart(2, ' ')}`, mpQty > 0 ? BLUE : DIM, PANEL_BG);

    b.writeText(hx, 17, '-'.repeat(hw), DIM, PANEL_BG);

    // Target monster bar OR adjacent NPC / Town guide
    const target: MonsterEntity | undefined = state.monsters.find((m) => m.uid === state.ui.targetMonsterUid);
    if (target) {
      b.writeClipped(hx, 18, `${target.name} (Lv${target.level})`, hw, target.isBoss ? YELLOW : target.color, PANEL_BG);
      drawBar(b, hx, 19, 17, target.hp, target.maxHp, RED, '#442020');
      b.writeText(hx + 18, 19, `${target.hp}`.padStart(7, ' '), BRIGHT, PANEL_BG);
      b.writeClipped(hx, 20, `HP ${target.hp}/${target.maxHp}`, hw, DIM, PANEL_BG);
    } else {
      const adjNpc = map.npcs.find((n) => Math.abs(n.x - ch.x) <= 2 && Math.abs(n.y - ch.y) <= 2);
      if (adjNpc) {
        b.writeClipped(hx, 18, `NPC: ${adjNpc.name}`, hw, adjNpc.color, PANEL_BG);
        b.writeClipped(hx, 19, adjNpc.title, hw, TEXT, PANEL_BG);
        b.writeClipped(hx, 20, 'Press SPACE to talk', hw, YELLOW, PANEL_BG);
      } else if (map.isSafeTown) {
        b.writeText(hx, 18, 'SAFE TOWN - LORENCIA', GREEN, PANEL_BG);
        b.writeClipped(hx, 19, 'W/A/P/G V/U/T/Q: NPCs', hw, TEXT, PANEL_BG);
        b.writeClipped(hx, 20, 'South (>) -> Monsters', hw, YELLOW, PANEL_BG);
      } else {
        const nearest = this.findNearestMonster(ch, state.monsters);
        if (nearest) {
          b.writeClipped(hx, 18, `Near: ${nearest.name}`, hw, nearest.color, PANEL_BG);
          b.writeText(hx, 19, `Lv ${nearest.level} | HP ${nearest.hp}`, TEXT, PANEL_BG, hw);
          b.writeClipped(hx, 20, 'Bump or SPC to attack', hw, YELLOW, PANEL_BG);
        } else {
          b.writeText(hx, 18, 'Area clear for now...', DIM, PANEL_BG);
          b.writeText(hx, 19, `Bags: ${ch.inventory.length}/${MAX_INVENTORY_SLOTS}`, TEXT, PANEL_BG);
          b.writeText(hx, 20, 'M: Warp  Q: Quests', CYAN, PANEL_BG);
        }
      }
    }

    // 3. Bottom Combat Message Log
    b.drawDoubleBox(LOG_BOX_X, LOG_BOX_Y, LOG_BOX_W, LOG_BOX_H, BORDER_CYAN, BG, true);
    b.drawBorderLabel(LOG_BOX_X + 2, LOG_BOX_Y, 'Combat Log', BORDER_CYAN, YELLOW, BG);

    const recent = state.log.slice(-3);
    for (let i = 0; i < 3; i++) {
      const entry = recent[i];
      if (!entry) continue;
      b.writeClipped(LOG_BOX_X + 2, LOG_BOX_Y + 1 + i, entry.text, LOG_BOX_W - 4, entry.color, BG);
    }

    // 4. Overscan-safe compact hotkey bar (rows 27..28)
    b.fillRowBg(1, 27, 78, '#0D182C', TEXT);
    b.writeText(
      2,
      27,
      'WASD:Move  SPC:Atk  1/2:Skill  P:HP  O:MP  I:Inv  C:Stats  E:Equip',
      BRIGHT,
      '#0D182C'
    );
    b.writeText(
      2,
      28,
      'M:Map/Warp  Q:Quests  ESC:Menu  CTRL+O:CRT OSD',
      CYAN,
      BG
    );
    const activeQuestReady = ch.quests.some((q) => q.completed && !q.claimed);
    if (activeQuestReady) {
      b.writeText(54, 28, '[QUEST READY!]', YELLOW, SEL_GREEN_BG);
    } else if (ch.unspentPoints > 0) {
      b.writeText(54, 28, `[+${ch.unspentPoints} STAT PTS!]`, YELLOW, SEL_AMBER_BG);
    } else {
      b.writeText(57, 28, `Slot ${ch.slotIndex + 1} | Saved`, DIM, BG);
    }
  }

  private findNearestMonster(ch: CharacterSave, monsters: MonsterEntity[]): MonsterEntity | null {
    let best: MonsterEntity | null = null;
    let bestDist = Infinity;
    for (const m of monsters) {
      const d = Math.abs(m.x - ch.x) + Math.abs(m.y - ch.y);
      if (d < bestDist) {
        bestDist = d;
        best = m;
      }
    }
    return best;
  }

  private renderActivePanel(state: MuGameState, ch: CharacterSave): void {
    switch (state.ui.panel) {
      case 'character':
        this.renderCharacterModal(state, ch);
        break;
      case 'inventory':
        this.renderInventoryModal(state, ch);
        break;
      case 'equipment':
        this.renderEquipmentModal(state, ch);
        break;
      case 'map':
        this.renderMapModal(state, ch);
        break;
      case 'shop':
        this.renderShopModal(state, ch);
        break;
      case 'vault':
        this.renderVaultModal(state, ch);
        break;
      case 'upgrade':
        this.renderUpgradeModal(state, ch);
        break;
      case 'quests':
        this.renderQuestsModal(state, ch);
        break;
      case 'menu':
        this.renderPauseMenu(state);
        break;
    }
  }

  private drawModalFrame(x: number, y: number, w: number, h: number, title: string, borderFg = BORDER_GOLD): void {
    this.buf.drawDropShadow(x, y, w, h, '#000000');
    this.buf.drawDoubleBox(x, y, w, h, borderFg, PANEL_BG, true);
    this.buf.drawBorderLabel(x + 2, y, title, borderFg, YELLOW, PANEL_BG);
  }

  private renderCharacterModal(state: MuGameState, ch: CharacterSave): void {
    const b = this.buf;
    const mx = 11;
    const my = 3;
    const mw = 58;
    const mh = 21;
    this.drawModalFrame(mx, my, mw, mh, 'Character & Attributes (+5/Level)');

    const remaining = ch.unspentPoints - state.ui.pendingSpent;
    const projectedCh: CharacterSave = { ...ch, stats: { ...state.ui.pendingStats } };
    const curStats = computeCharacterStats(ch);
    const projStats = computeCharacterStats(projectedCh);

    b.writeText(mx + 2, my + 2, `${ch.name} - ${CLASS_DEFS[ch.classId].name} (Lv ${ch.level})`, BRIGHT, PANEL_BG);
    b.writeText(
      mx + 2,
      my + 3,
      `Available Points: ${remaining}`,
      remaining > 0 ? YELLOW : DIM,
      PANEL_BG
    );

    // 4 attribute allocation rows
    for (let i = 0; i < STAT_KEYS.length; i++) {
      const k = STAT_KEYS[i];
      const ry = my + 5 + i * 2;
      const sel = state.ui.charCursor === i;
      const bg = sel ? SEL_BG : PANEL_BG;
      b.fillRect(mx + 2, ry, 28, 1, ' ', BRIGHT, bg);
      const added = state.ui.pendingStats[k] - ch.stats[k];
      const addedTxt = added > 0 ? ` (+${added})` : '';
      b.writeText(mx + 3, ry, `${sel ? '>' : ' '} ${STAT_LABELS[k]}: ${String(state.ui.pendingStats[k]).padStart(3, ' ')}`, sel ? YELLOW : BRIGHT, bg);
      b.writeText(mx + 14, ry, addedTxt, GREEN, bg);
      b.writeText(mx + 23, ry, '[-/+]', sel ? BRIGHT : DIM, bg);
    }

    // Confirm / Reset buttons
    const cSel = state.ui.charCursor === 4;
    const rSel = state.ui.charCursor === 5;
    b.fillRect(mx + 2, my + 14, 14, 1, ' ', BRIGHT, cSel ? SEL_GREEN_BG : '#15241C');
    b.writeCentered(mx + 2, my + 14, 14, '[ CONFIRM ]', state.ui.pendingSpent > 0 ? YELLOW : DIM, cSel ? SEL_GREEN_BG : '#15241C');
    b.fillRect(mx + 17, my + 14, 13, 1, ' ', BRIGHT, rSel ? SEL_AMBER_BG : '#241C14');
    b.writeCentered(mx + 17, my + 14, 13, '[ RESET ]', BRIGHT, rSel ? SEL_AMBER_BG : '#241C14');

    // Derived stat preview right column
    const rx = mx + 33;
    b.writeText(rx, my + 5, 'Derived Stats:', CYAN, PANEL_BG);
    const fmtDelta = (cur: number, nxt: number) =>
      nxt > cur ? `${cur}->${nxt}` : `${cur}`;
    b.writeText(rx, my + 7, `Max HP : ${fmtDelta(curStats.maxHp, projStats.maxHp)}`, RED, PANEL_BG);
    b.writeText(rx, my + 8, `Max MP : ${fmtDelta(curStats.maxMp, projStats.maxMp)}`, BLUE, PANEL_BG);
    b.writeText(rx, my + 9, `PhysATK: ${fmtDelta(curStats.physAtk, projStats.physAtk)}`, ORANGE, PANEL_BG);
    b.writeText(rx, my + 10, `Mag ATK: ${fmtDelta(curStats.magAtk, projStats.magAtk)}`, CYAN, PANEL_BG);
    b.writeText(rx, my + 11, `Defense: ${fmtDelta(curStats.defense, projStats.defense)}`, GREEN, PANEL_BG);
    b.writeText(rx, my + 12, `Crit % : ${fmtDelta(curStats.critPct, projStats.critPct)}%`, YELLOW, PANEL_BG);
    b.writeText(rx, my + 13, `Evade %: ${fmtDelta(curStats.evasion, projStats.evasion)}%`, TEXT, PANEL_BG);
    b.writeText(rx, my + 14, `FireRes: ${curStats.fireRes}%`, '#FF8844', PANEL_BG);
    b.writeText(rx, my + 15, `Ice Res: ${curStats.iceRes}%`, '#88EEFF', PANEL_BG);

    b.writeCentered(
      mx + 1,
      my + mh - 2,
      mw - 2,
      'UP/DN: Row  L/R: -/+  ENT: Confirm  ESC: Close',
      TEXT,
      PANEL_BG
    );
  }

  private renderInventoryModal(state: MuGameState, ch: CharacterSave): void {
    const b = this.buf;
    const mx = 6;
    const my = 3;
    const mw = 68;
    const mh = 22;
    this.drawModalFrame(mx, my, mw, mh, `Inventory (${ch.inventory.length}/${MAX_INVENTORY_SLOTS})  Zen: ${ch.zen}`);

    const visibleRows = 14;
    const cursor = Math.max(0, Math.min(state.ui.invCursor, Math.max(0, ch.inventory.length - 1)));
    const scroll = Math.max(0, Math.min(state.ui.invScroll, Math.max(0, ch.inventory.length - visibleRows)));

    if (ch.inventory.length === 0) {
      b.writeText(mx + 4, my + 5, '(Your bag is empty)', DIM, PANEL_BG);
    } else {
      for (let i = 0; i < visibleRows; i++) {
        const idx = scroll + i;
        const item = ch.inventory[idx];
        if (!item) break;
        const sel = idx === cursor;
        const ry = my + 2 + i;
        const bg = sel ? SEL_BG : PANEL_BG;
        b.fillRect(mx + 2, ry, 34, 1, ' ', BRIGHT, bg);
        b.writeText(mx + 3, ry, item.glyph, item.color, bg);
        b.writeClipped(mx + 5, ry, formatItemDisplayName(item), 30, sel ? YELLOW : item.color, bg);
      }
    }

    // Inspector column
    const item = ch.inventory[cursor];
    const ix = mx + 38;
    b.drawSingleBox(ix - 1, my + 2, 29, 15, BORDER_CYAN, PANEL_BG, true);
    if (item) {
      b.writeClipped(ix + 1, my + 3, formatItemDisplayName(item), 25, item.color, PANEL_BG);
      b.writeText(ix + 1, my + 4, `${RARITY_LABELS[item.rarity]} ${item.category}`, RARITY_COLORS[item.rarity], PANEL_BG, 25);
      const bonuses = summarizeBonuses(item);
      for (let i = 0; i < Math.min(5, bonuses.length); i++) {
        b.writeText(ix + 1, my + 6 + i, bonuses[i], GREEN, PANEL_BG, 25);
      }
      b.writeText(ix + 1, my + 11, `Req: Lv${item.reqLevel} S${item.reqStr} A${item.reqAgi} E${item.reqEne}`, DIM, PANEL_BG, 25);
      b.writeText(ix + 1, my + 12, `Sell: ${item.sellPrice} Zen`, YELLOW, PANEL_BG);
      b.writeWrapped(ix + 1, my + 13, 25, 3, item.description, TEXT, PANEL_BG);
    } else {
      b.writeText(ix + 1, my + 4, 'No item selected', DIM, PANEL_BG);
    }

    b.writeCentered(
      mx + 1,
      my + mh - 2,
      mw - 2,
      'UP/DN: Browse   ENT: Use/Equip   E: Sets   ESC: Close',
      TEXT,
      PANEL_BG
    );
  }

  private renderEquipmentModal(state: MuGameState, ch: CharacterSave): void {
    const b = this.buf;
    const mx = 5;
    const my = 2;
    const mw = 70;
    const mh = 23;
    this.drawModalFrame(mx, my, mw, mh, 'Equipped Gear & Set Bonuses');

    for (let i = 0; i < EQUIP_SLOT_ORDER.length; i++) {
      const slot = EQUIP_SLOT_ORDER[i];
      const item = ch.equipment[slot];
      const sel = state.ui.equipCursor === i;
      const ry = my + 2 + i;
      const bg = sel ? SEL_BG : PANEL_BG;
      b.fillRect(mx + 2, ry, 34, 1, ' ', BRIGHT, bg);
      b.writeText(mx + 3, ry, `${sel ? '>' : ' '}${EQUIP_SLOT_LABELS[slot].padEnd(8)}`, sel ? YELLOW : DIM, bg);
      if (item) {
        b.writeClipped(mx + 13, ry, formatItemDisplayName(item), 22, sel ? BRIGHT : item.color, bg);
      } else {
        b.writeText(mx + 13, ry, '(empty)', DIM, bg);
      }
    }

    // Selected slot bonus summary
    const selSlot = EQUIP_SLOT_ORDER[state.ui.equipCursor] ?? 'weapon';
    const selItem = ch.equipment[selSlot];
    b.drawSingleBox(mx + 2, my + 13, 34, 7, BORDER_CYAN, PANEL_BG, true);
    if (selItem) {
      b.writeClipped(mx + 4, my + 14, formatItemDisplayName(selItem), 30, selItem.color, PANEL_BG);
      b.writeText(mx + 4, my + 15, summarizeBonuses(selItem).slice(0, 3).join('  '), GREEN, PANEL_BG, 30);
      b.writeText(mx + 4, my + 16, `Rarity: ${RARITY_LABELS[selItem.rarity]}`, RARITY_COLORS[selItem.rarity], PANEL_BG);
      b.writeText(mx + 4, my + 18, 'Press ENTER to unequip to bag', YELLOW, PANEL_BG);
    } else {
      b.writeText(mx + 4, my + 15, 'Slot empty. Equip from bag (I).', DIM, PANEL_BG);
    }

    // Set Bonuses panel right side (18 interior rows -> fits 4x4=16 lines cleanly!)
    const sx = mx + 37;
    b.drawSingleBox(sx, my + 2, 31, 18, BORDER_GOLD, PANEL_BG, true);
    b.drawBorderLabel(sx + 2, my + 2, 'Armor Sets', BORDER_GOLD, YELLOW, PANEL_BG);
    const counts = getActiveSetCounts(ch);
    const setIds: EquipmentSetId[] = ['dragon', 'legendary', 'guardian', 'storm-crow'];
    let sy = my + 3;
    for (const id of setIds) {
      const def = EQUIPMENT_SETS[id];
      const cnt = counts[id];
      b.writeText(sx + 2, sy, `${def.name}`, cnt > 0 ? def.color : DIM, PANEL_BG);
      b.writeText(sx + 24, sy, `${cnt}/5`, cnt >= 2 ? YELLOW : DIM, PANEL_BG);
      sy++;
      for (const tier of def.tiers) {
        const active = cnt >= tier.pieces;
        b.writeClipped(
          sx + 3,
          sy,
          `${tier.pieces}pc: ${tier.label}`,
          26,
          active ? GREEN : DIM,
          PANEL_BG
        );
        sy++;
      }
    }

    b.writeCentered(
      mx + 1,
      my + mh - 2,
      mw - 2,
      'UP/DN: Slot   ENT: Unequip   I: Bag   ESC: Close',
      TEXT,
      PANEL_BG
    );
  }

  private renderMapModal(state: MuGameState, ch: CharacterSave): void {
    const b = this.buf;
    const mx = 10;
    const my = 4;
    const mw = 60;
    const mh = 19;
    this.drawModalFrame(mx, my, mw, mh, `World Map & Teleport  (Zen: ${ch.zen})`, BORDER_CYAN);

    b.writeText(mx + 4, my + 2, 'Realm               MinLv   Cost     Status', YELLOW, PANEL_BG);
    b.writeText(mx + 4, my + 3, '-'.repeat(52), DIM, PANEL_BG);

    for (let i = 0; i < MAP_ORDER.length; i++) {
      const mid = MAP_ORDER[i];
      const def = MAP_DEFS[mid];
      const sel = state.ui.mapCursor === i;
      const ry = my + 4 + i;
      const bg = sel ? SEL_BG : PANEL_BG;
      const isHere = ch.mapId === mid;
      const unlocked = ch.level >= def.minLevel;

      b.fillRect(mx + 2, ry, mw - 4, 1, ' ', BRIGHT, bg);
      b.writeText(mx + 3, ry, sel ? '>' : ' ', YELLOW, bg);
      b.writeClipped(mx + 4, ry, def.name, 19, sel ? BRIGHT : unlocked ? def.borderColor : DIM, bg);
      b.writeText(mx + 24, ry, `Lv${String(def.minLevel).padStart(2, ' ')}`, unlocked ? TEXT : RED, bg);
      b.writeText(mx + 31, ry, def.teleportCost === 0 ? 'Free' : `${def.teleportCost}z`, ch.zen >= def.teleportCost ? YELLOW : RED, bg);
      const status = isHere ? 'CURRENT' : unlocked ? 'READY' : 'LOCKED';
      b.writeText(mx + 41, ry, status, isHere ? CYAN : unlocked ? GREEN : RED, bg);
    }

    const picked = MAP_DEFS[MAP_ORDER[state.ui.mapCursor] ?? 'lorencia'];
    b.writeText(mx + 4, my + 13, `${picked.name}: ${picked.subtitle}`, picked.borderColor, PANEL_BG);
    b.writeText(mx + 4, my + 14, `Monsters: ${picked.monsterPool.length > 0 ? picked.monsterPool.join(', ') : 'Safe Zone (NPCs & Shops)'}`, TEXT, PANEL_BG, 52);

    b.writeCentered(
      mx + 1,
      my + mh - 2,
      mw - 2,
      'UP/DN: Choose Map   ENTER: Teleport   ESC: Close',
      TEXT,
      PANEL_BG
    );
  }

  private renderShopModal(state: MuGameState, ch: CharacterSave): void {
    const b = this.buf;
    const map = MAP_DEFS[ch.mapId];
    const npc = map.npcs.find((n) => n.id === state.ui.activeNpcId) ?? null;
    const mx = 6;
    const my = 3;
    const mw = 68;
    const mh = 22;
    this.drawModalFrame(mx, my, mw, mh, `${npc ? `${npc.name} - ${npc.title}` : 'Merchant Shop'}  |  Zen: ${ch.zen}`);

    // Buy / Sell tabs
    const isBuy = state.ui.shopMode === 'buy';
    b.fillRect(mx + 3, my + 2, 14, 1, ' ', BRIGHT, isBuy ? SEL_GREEN_BG : '#151A24');
    b.writeCentered(mx + 3, my + 2, 14, 'BUY ITEMS', isBuy ? YELLOW : DIM, isBuy ? SEL_GREEN_BG : '#151A24');
    b.fillRect(mx + 19, my + 2, 14, 1, ' ', BRIGHT, !isBuy ? SEL_AMBER_BG : '#151A24');
    b.writeCentered(mx + 19, my + 2, 14, 'SELL BAG', !isBuy ? YELLOW : DIM, !isBuy ? SEL_AMBER_BG : '#151A24');

    const stockIds = getShopItemsForNpc(npc);
    const totalCount = isBuy ? stockIds.length : ch.inventory.length;
    const cursor = Math.max(0, Math.min(state.ui.shopCursor, Math.max(0, totalCount - 1)));

    for (let i = 0; i < 13; i++) {
      const idx = state.ui.shopScroll + i;
      if (idx >= totalCount) break;
      const sel = idx === cursor;
      const ry = my + 4 + i;
      const bg = sel ? SEL_BG : PANEL_BG;
      b.fillRect(mx + 2, ry, 64, 1, ' ', BRIGHT, bg);

      if (isBuy) {
        const tpl = ITEM_TEMPLATES[stockIds[idx]];
        if (!tpl) continue;
        b.writeText(mx + 3, ry, `${sel ? '>' : ' '}`, YELLOW, bg);
        b.writeText(mx + 5, ry, tpl.glyph, tpl.color, bg);
        b.writeClipped(mx + 7, ry, tpl.name, 22, sel ? BRIGHT : tpl.color, bg);
        b.writeText(mx + 31, ry, `${String(tpl.price).padStart(5, ' ')} Zen`, ch.zen >= tpl.price ? YELLOW : RED, bg);
        b.writeClipped(mx + 42, ry, tpl.description, 23, sel ? BRIGHT : DIM, bg);
      } else {
        const it = ch.inventory[idx];
        if (!it) continue;
        b.writeText(mx + 3, ry, `${sel ? '>' : ' '}`, YELLOW, bg);
        b.writeText(mx + 5, ry, it.glyph, it.color, bg);
        b.writeClipped(mx + 7, ry, formatItemDisplayName(it), 24, sel ? BRIGHT : it.color, bg);
        b.writeText(mx + 33, ry, `+${it.sellPrice} Zen`, YELLOW, bg);
        b.writeClipped(mx + 45, ry, RARITY_LABELS[it.rarity], 20, RARITY_COLORS[it.rarity], bg);
      }
    }

    if (totalCount === 0) {
      b.writeText(mx + 4, my + 6, '(No items available)', DIM, PANEL_BG);
    }

    b.writeCentered(
      mx + 1,
      my + mh - 2,
      mw - 2,
      'TAB: Buy/Sell   UP/DN: Item   ENT: Confirm   ESC: Close',
      TEXT,
      PANEL_BG
    );
  }

  private renderVaultModal(state: MuGameState, ch: CharacterSave): void {
    const b = this.buf;
    const mx = 8;
    const my = 3;
    const mw = 64;
    const mh = 21;
    this.drawModalFrame(mx, my, mw, mh, `Vault Keeper - Barton  (Bag ${ch.inventory.length}/${MAX_INVENTORY_SLOTS} | Vault ${ch.vault.length}/${MAX_VAULT_SLOTS})`, BORDER_CYAN);

    const dep = state.ui.vaultMode === 'deposit';
    b.fillRect(mx + 3, my + 2, 18, 1, ' ', BRIGHT, dep ? SEL_GREEN_BG : '#151A24');
    b.writeCentered(mx + 3, my + 2, 18, 'DEPOSIT TO VAULT', dep ? YELLOW : DIM, dep ? SEL_GREEN_BG : '#151A24');
    b.fillRect(mx + 23, my + 2, 20, 1, ' ', BRIGHT, !dep ? SEL_AMBER_BG : '#151A24');
    b.writeCentered(mx + 23, my + 2, 20, 'WITHDRAW TO BAG', !dep ? YELLOW : DIM, !dep ? SEL_AMBER_BG : '#151A24');

    const list = dep ? ch.inventory : ch.vault;
    const cursor = Math.max(0, Math.min(state.ui.vaultCursor, Math.max(0, list.length - 1)));
    const scroll = Math.max(0, Math.min(state.ui.vaultScroll, Math.max(0, list.length - 12)));

    if (list.length === 0) {
      b.writeText(mx + 4, my + 6, dep ? '(Bag is empty)' : '(Vault is empty)', DIM, PANEL_BG);
    } else {
      for (let i = 0; i < 12; i++) {
        const idx = scroll + i;
        const item = list[idx];
        if (!item) break;
        const sel = idx === cursor;
        const ry = my + 4 + i;
        const bg = sel ? SEL_BG : PANEL_BG;
        b.fillRect(mx + 2, ry, mw - 4, 1, ' ', BRIGHT, bg);
        b.writeText(mx + 3, ry, sel ? '>' : ' ', YELLOW, bg);
        b.writeText(mx + 5, ry, item.glyph, item.color, bg);
        b.writeClipped(mx + 7, ry, formatItemDisplayName(item), 36, sel ? BRIGHT : item.color, bg);
        b.writeText(mx + 46, ry, RARITY_LABELS[item.rarity], RARITY_COLORS[item.rarity], bg);
      }
    }

    b.writeCentered(
      mx + 1,
      my + mh - 2,
      mw - 2,
      'TAB: Mode   UP/DN: Item   ENT: Transfer   ESC: Close',
      TEXT,
      PANEL_BG
    );
  }

  private renderUpgradeModal(state: MuGameState, ch: CharacterSave): void {
    const b = this.buf;
    const mx = 6;
    const my = 3;
    const mw = 68;
    const mh = 22;
    this.drawModalFrame(mx, my, mw, mh, 'Goblin Chaos Forge - Item Enhancement', MAGENTA);

    const blessQty = ch.inventory.find((i) => i.category === 'jewel-bless')?.quantity ?? 0;
    const soulQty = ch.inventory.find((i) => i.category === 'jewel-soul')?.quantity ?? 0;
    const useBless = state.ui.upgradeJewel === 'jewel-bless';

    b.fillRect(mx + 3, my + 2, 27, 1, ' ', BRIGHT, useBless ? SEL_BG : '#151A24');
    b.writeText(mx + 4, my + 2, `[TAB] Jewel of Bless (x${blessQty})`, useBless ? YELLOW : DIM, useBless ? SEL_BG : '#151A24');
    b.fillRect(mx + 32, my + 2, 27, 1, ' ', BRIGHT, !useBless ? SEL_BG : '#151A24');
    b.writeText(mx + 33, my + 2, `Jewel of Soul (x${soulQty})`, !useBless ? CYAN : DIM, !useBless ? SEL_BG : '#151A24');

    const gear = getUpgradeableItems(ch);
    const cursor = Math.max(0, Math.min(state.ui.upgradeItemCursor, Math.max(0, gear.length - 1)));

    for (let i = 0; i < 11; i++) {
      const entry = gear[i];
      if (!entry) break;
      const sel = i === cursor;
      const ry = my + 4 + i;
      const bg = sel ? SEL_BG : PANEL_BG;
      b.fillRect(mx + 2, ry, 34, 1, ' ', BRIGHT, bg);
      const tag = entry.equippedSlot ? '[EQ]' : '[BG]';
      b.writeText(mx + 3, ry, `${sel ? '>' : ' '}${tag}`, sel ? YELLOW : DIM, bg);
      b.writeClipped(mx + 9, ry, formatItemDisplayName(entry.item), 25, sel ? BRIGHT : entry.item.color, bg);
    }

    // Preview box right side
    const picked = gear[cursor];
    b.drawSingleBox(mx + 38, my + 4, 28, 12, BORDER_GOLD, PANEL_BG, true);
    if (picked) {
      const it = picked.item;
      const rule = getUpgradeSuccessChance(it.level, state.ui.upgradeJewel);
      b.writeClipped(mx + 40, my + 5, formatItemDisplayName(it), 24, it.color, PANEL_BG);
      b.writeText(mx + 40, my + 7, `Current : +${it.level}`, TEXT, PANEL_BG);
      b.writeText(mx + 40, my + 8, `Target  : +${Math.min(9, it.level + 1)}`, rule.allowed ? GREEN : DIM, PANEL_BG);
      b.writeText(mx + 40, my + 9, `Success : ${rule.chancePct}%`, rule.chancePct >= 80 ? GREEN : ORANGE, PANEL_BG);
      b.writeWrapped(mx + 40, my + 11, 24, 3, rule.note, YELLOW, PANEL_BG);
    } else {
      b.writeText(mx + 40, my + 7, 'No gear available.', DIM, PANEL_BG);
    }

    // Last upgrade result banner
    if (state.ui.upgradeLastResult) {
      const r = state.ui.upgradeLastResult;
      const bg = r.success ? SEL_GREEN_BG : '#551818';
      b.fillRect(mx + 2, my + 17, mw - 4, 1, ' ', BRIGHT, bg);
      b.writeCentered(mx + 2, my + 17, mw - 4, r.message, r.success ? YELLOW : BRIGHT, bg);
    }

    b.writeCentered(
      mx + 1,
      my + mh - 2,
      mw - 2,
      'TAB: Jewel   UP/DN: Gear   ENT: Upgrade   ESC: Close',
      TEXT,
      PANEL_BG
    );
  }

  private renderQuestsModal(state: MuGameState, ch: CharacterSave): void {
    const b = this.buf;
    const mx = 6;
    const my = 3;
    const mw = 68;
    const mh = 21;
    this.drawModalFrame(mx, my, mw, mh, 'Quest Log - Captain Alex', ORANGE);

    for (let i = 0; i < QUEST_DEFS.length; i++) {
      const def = QUEST_DEFS[i];
      const qp = ch.quests.find((q) => q.questId === def.id);
      const sel = state.ui.questCursor === i;
      const ry = my + 2 + i * 2;
      const bg = sel ? SEL_BG : PANEL_BG;
      b.fillRect(mx + 2, ry, mw - 4, 2, ' ', BRIGHT, bg);

      const status = qp?.claimed ? 'CLAIMED' : qp?.completed ? 'READY!' : `${qp?.progress ?? 0}/${def.targetCount}`;
      const statusCol = qp?.claimed ? DIM : qp?.completed ? YELLOW : CYAN;
      b.writeText(mx + 3, ry, `${sel ? '>' : ' '} ${def.title}`, sel ? YELLOW : BRIGHT, bg);
      b.writeText(mx + 56, ry, status, statusCol, bg);
      b.writeClipped(
        mx + 5,
        ry + 1,
        `${def.description}  [+${def.rewardExp}XP, +${def.rewardZen}z${def.rewardItemTemplate ? ', +Item' : ''}]`,
        60,
        sel ? BRIGHT : DIM,
        bg
      );
    }

    b.writeCentered(
      mx + 1,
      my + mh - 2,
      mw - 2,
      'UP/DN: Quest   ENT: Claim Reward   ESC: Close',
      TEXT,
      PANEL_BG
    );
  }

  private renderPauseMenu(state: MuGameState): void {
    const b = this.buf;
    const mx = 24;
    const my = 8;
    const mw = 32;
    const mh = 12;
    this.drawModalFrame(mx, my, mw, mh, 'Game Menu');

    const items = ['Resume Adventure', 'Save Progress', 'Character Select', 'Return to DiskDeck'];
    for (let i = 0; i < items.length; i++) {
      const sel = state.ui.menuCursor === i;
      const ry = my + 3 + i * 2;
      const bg = sel ? SEL_BG : PANEL_BG;
      b.fillRect(mx + 3, ry, mw - 6, 1, ' ', BRIGHT, bg);
      b.writeCentered(mx + 3, ry, mw - 6, `${sel ? '> ' : ''}${items[i]}`, sel ? YELLOW : TEXT, bg);
    }
  }

  private renderExitConfirm(): void {
    const b = this.buf;
    const mx = 22;
    const my = 11;
    const mw = 36;
    const mh = 7;
    this.drawModalFrame(mx, my, mw, mh, 'Exit MU ASCII', RED);
    b.writeCentered(mx + 1, my + 2, mw - 2, 'Save & return to DiskDeck?', BRIGHT, PANEL_BG);
    b.writeCentered(mx + 1, my + 4, mw - 2, '[Y / ENTER] Yes    [N / ESC] No', YELLOW, PANEL_BG);
  }
}
