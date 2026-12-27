import {
  DECORATION_DEFS,
  FISH_SPECIES,
  FOOD_DEFS,
  FOOD_LIST,
  getEquipmentDef,
  MEDICINE_PRICE,
  PLANT_DEFS,
  SUBSTRATE_DEFS,
  TANK_TIER_DEFS,
  THEME_DEFS,
  THEME_LIST,
} from './catalog';
import {
  buildPlantCells,
  getDecorationArt,
  getFishFrame,
  resolveDecorColor,
  resolveFishRoleColor,
} from './fishArt';
import {
  formatTimeSince,
  getAquariumConditionLabel,
  getShopEntries,
  TANK_INTERIOR_H,
  TANK_INTERIOR_W,
} from './simulation';
import { TEXT_CANVAS_H, TEXT_CANVAS_W, TextBuffer } from '../../launcher/textBuffer';
import type { AquariumState, ShopCategory, ThemeDefinition } from './types';

const TANK_LEFT = 2; // interior cols 2..77 (76 wide), border at 1 and 78
const TANK_TOP = 3; // interior rows 3..21 (19 tall), top rim row 2, bottom rim row 22

export const SHOP_CATEGORIES: readonly { id: ShopCategory; label: string }[] = [
  { id: 'fish', label: 'Fish' },
  { id: 'food', label: 'Food' },
  { id: 'equip', label: 'Equip' },
  { id: 'plants', label: 'Plants' },
  { id: 'decor', label: 'Decor' },
  { id: 'substrate', label: 'Substr' },
  { id: 'tanks', label: 'Tanks' },
  { id: 'themes', label: 'Themes' },
];

function makeAsciiBar(percent: number, width = 10): string {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  const filled = Math.round((clamped / 100) * width);
  return `[${'#'.repeat(filled)}${'-'.repeat(Math.max(0, width - filled))}]`;
}

function makeShortBar(percent: number, width = 6): string {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  const filled = Math.round((clamped / 100) * width);
  return `[${'#'.repeat(filled)}${'-'.repeat(Math.max(0, width - filled))}]`;
}

function barColor(percent: number): string {
  if (percent >= 70) return '#55FF66';
  if (percent >= 40) return '#FFFF55';
  return '#FF5555';
}

export class AquariumRenderer {
  readonly canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  readonly buffer: TextBuffer;

  constructor(width = TEXT_CANVAS_W, height = TEXT_CANVAS_H) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = width;
    this.canvas.height = height;
    const ctx = this.canvas.getContext('2d', { alpha: false });
    if (!ctx) {
      throw new Error('Unable to acquire 2D canvas context for ASCII Aquarium');
    }
    ctx.imageSmoothingEnabled = false;
    this.ctx = ctx;
    this.buffer = new TextBuffer();
  }

  render(state: AquariumState, nowMs: number): HTMLCanvasElement {
    const theme = THEME_DEFS[state.data.theme] ?? THEME_DEFS.freshwater;
    const b = this.buffer;
    b.clear('#AAAAAA', '#000000');

    this.drawTopBar(state, theme, nowMs);
    this.drawTankFrameAndWorld(state, theme);
    this.drawBottomTelemetry(state, theme, nowMs);
    this.drawHotkeyBars(state, theme);

    // Compact DOS popup menus overlay cleanly without hiding the whole living aquarium
    switch (state.ui.panel) {
      case 'feed':
        this.drawFeedMenu(state, theme);
        break;
      case 'clean':
        this.drawCleanMenu(state, theme);
        break;
      case 'fish':
        this.drawFishInspector(state, theme);
        break;
      case 'shop':
        this.drawShopMenu(state, theme, nowMs);
        break;
      case 'equip':
        this.drawEquipMenu(state, theme);
        break;
      case 'decor':
        this.drawDecorMenu(state, theme);
        break;
      case 'tasks':
        this.drawTasksMenu(state, theme);
        break;
      case 'settings':
        this.drawSettingsMenu(state, theme);
        break;
      case 'exit-confirm':
        this.drawExitConfirm(state, theme);
        break;
    }

    b.renderToCanvas(this.ctx);
    return this.canvas;
  }

  private drawTopBar(state: AquariumState, theme: ThemeDefinition, nowMs: number): void {
    const b = this.buffer;
    const tier = TANK_TIER_DEFS[state.data.tankTier];
    const cond = getAquariumConditionLabel(state);
    const condColor =
      cond === 'EXCELLENT' || cond === 'GOOD'
        ? '#55FF66'
        : cond === 'FAIR'
          ? '#FFFF55'
          : '#FF5555';

    const tempStr =
      state.data.equipment.thermometer === 'digital-probe'
        ? `${state.data.water.temperatureC.toFixed(1)}C`
        : state.data.equipment.thermometer === 'analog-strip'
          ? `${Math.round(state.data.water.temperatureC)}C`
          : `~${Math.round(state.data.water.temperatureC)}C`;

    const fedLabel = formatTimeSince(state.data.lastFedTimestampMs, nowMs);

    b.fillRowBg(1, 1, 78, theme.barBg, theme.barFg);
    b.writeText(2, 1, `COINS:${String(state.data.coins).padEnd(5, ' ')}`, theme.accentFg, theme.barBg);
    b.writeText(14, 1, `FISH:${state.data.fish.length}/${tier.maxFish}`, theme.barFg, theme.barBg);
    b.writeText(25, 1, `H2O:${Math.round(state.data.water.cleanliness)}%`, barColor(state.data.water.cleanliness), theme.barBg);
    b.writeText(35, 1, tempStr, '#88EEFF', theme.barBg);
    b.writeText(42, 1, `FED:${fedLabel}`, theme.barFg, theme.barBg);
    b.writeText(57, 1, state.data.paused ? 'PAUSED' : cond, state.data.paused ? '#FFFF55' : condColor, theme.barBg);
    b.writeText(70, 1, `${tier.gallons} GAL`, theme.accentFg, theme.barBg);
  }

  private drawTankFrameAndWorld(state: AquariumState, theme: ThemeDefinition): void {
    const b = this.buffer;
    const tier = TANK_TIER_DEFS[state.data.tankTier];

    // Double-line glass tank rim (cols 1..78, rows 2..22)
    b.drawDoubleBox(1, 2, 78, TANK_INTERIOR_H + 2, theme.frameFg, theme.frameBg, false);
    b.drawBorderLabel(3, 2, 'ASCII AQUARIUM', theme.frameFg, theme.accentFg, theme.frameBg);

    const equipBadges: string[] = [];
    if (state.ui.panel === 'decor-place') {
      equipBadges.push('PLACE MODE');
    } else {
      equipBadges.push(`F:${Math.round(state.data.water.filterCondition)}%`);
      if (state.data.equipment.heater !== 'none') equipBadges.push('HTR');
      if (state.data.equipment.autoFeeder !== 'none') {
        equipBadges.push(`AF:${state.data.equipment.autoFeederCharges}`);
      }
    }
    b.drawBorderLabel(
      Math.max(25, 75 - equipBadges.join(' ').length - 3),
      2,
      equipBadges.join(' '),
      theme.frameFg,
      state.ui.panel === 'decor-place' ? '#FFFF55' : '#FFFFFF',
      theme.frameBg
    );

    const bottomLabel = `Theme: ${theme.name} | ${tier.name}`;
    b.drawBorderLabel(3, 22, bottomLabel, theme.frameFg, theme.barFg, theme.frameBg);
    if (state.data.fish.some((f) => f.isSick)) {
      b.drawBorderLabel(56, 22, '! SICK FISH (M)', '#FF5555', '#FFFF55', theme.frameBg);
    } else if (state.foodParticles.length > 0) {
      b.drawBorderLabel(56, 22, `FEEDING (${state.foodParticles.length})`, '#55FF66', '#FFFFFF', theme.frameBg);
    }

    // 1. Background underwater depth gradient + subtle lighting rays
    const brightLevel =
      state.data.equipment.lighting === 'reef-bright'
        ? 2
        : state.data.equipment.lighting === 'full-spectrum'
          ? 1
          : 0;

    for (let ry = 0; ry < TANK_INTERIOR_H - 2; ry++) {
      const bg = ry < 9 ? theme.waterBg : theme.deepWaterBg;
      for (let rx = 0; rx < TANK_INTERIOR_W; rx++) {
        let ch = ' ';
        let fg = theme.moteFg;
        // Subtle volumetric light rays from top hood lamp
        if (brightLevel > 0 && ry > 0 && ry < 13) {
          const rayPhase = (rx + Math.floor(ry * 0.55) + Math.floor(state.simTimeSec * 0.8)) % 19;
          if (rayPhase === 0 && (brightLevel === 2 || ry < 8)) {
            ch = ':';
            fg = brightLevel === 2 ? '#2B5B6E' : '#1B3A48';
          }
        }
        b.setCell(TANK_LEFT + rx, TANK_TOP + ry, ch, fg, bg);
      }
    }

    // 2. Animated water surface (interior row 0)
    const dirtyRatio = (100 - state.data.water.cleanliness) / 100;
    const waveChars = ['~', '-', '~', '=', '~', '_'];
    for (let rx = 0; rx < TANK_INTERIOR_W; rx++) {
      const waveIdx = Math.floor(rx * 0.7 + state.simTimeSec * 2.2) % waveChars.length;
      const alt = Math.sin(rx * 0.35 + state.simTimeSec * 2.8) > 0;
      const fg = dirtyRatio > 0.55 ? '#669966' : alt ? theme.surfaceFg : theme.surfaceAltFg;
      b.setCell(TANK_LEFT + rx, TANK_TOP, waveChars[(waveIdx + waveChars.length) % waveChars.length], fg, theme.waterBg);
    }

    // 3. Ambient particles / waste flecks
    for (const m of state.ambientParticles) {
      const gx = Math.round(m.x);
      const gy = Math.round(m.y);
      if (gx < 0 || gx >= TANK_INTERIOR_W || gy < 1 || gy >= TANK_INTERIOR_H - 2) continue;
      if (m.kind === 'waste') {
        b.setCell(TANK_LEFT + gx, TANK_TOP + gy, ',', '#776644', gy < 9 ? theme.waterBg : theme.deepWaterBg);
      } else {
        b.setCell(TANK_LEFT + gx, TANK_TOP + gy, '.', theme.moteFg, gy < 9 ? theme.waterBg : theme.deepWaterBg);
      }
    }

    // 4. Substrate floor (interior rows 17..18 -> screen rows 20..21) — organic non-repeating hash
    const sub = SUBSTRATE_DEFS[state.data.substrate] ?? SUBSTRATE_DEFS['river-gravel'];
    for (let sy = 0; sy < 2; sy++) {
      const gy = TANK_INTERIOR_H - 2 + sy;
      for (let rx = 0; rx < TANK_INTERIOR_W; rx++) {
        const h1 = ((rx * 73 + sy * 151 + rx * rx * 11) ^ (sy * 43 + rx * 29)) & 255;
        const h2 = ((rx * 47 + sy * 97 + rx * 13) ^ (rx * 7)) & 255;
        const ch = sub.chars[h1 % sub.chars.length];
        const fg = sub.colors[h2 % sub.colors.length];
        b.setCell(TANK_LEFT + rx, TANK_TOP + gy, ch, fg, sub.bg);
      }
    }

    // 5. Back-layer swaying plants
    this.drawPlants(state, 'back', theme);

    // 6. Decorations anchored right above substrate (row 16 down)
    for (const dec of state.data.decorations) {
      if (!dec.enabled) continue;
      const art = getDecorationArt(dec.type);
      const baseBottomY = TANK_INTERIOR_H - 3; // row 16
      const topY = baseBottomY - art.length + 1;
      for (let ay = 0; ay < art.length; ay++) {
        const row = art[ay];
        const gy = topY + ay;
        if (gy < 1 || gy >= TANK_INTERIOR_H - 2) continue;
        for (let ax = 0; ax < row.chars.length; ax++) {
          const ch = row.chars[ax];
          if (ch === ' ') continue;
          const gx = dec.x + ax;
          if (gx < 0 || gx >= TANK_INTERIOR_W) continue;
          const color = resolveDecorColor(row.colors[ax]);
          b.setCell(TANK_LEFT + gx, TANK_TOP + gy, ch, color, gy < 9 ? theme.waterBg : theme.deepWaterBg);
        }
      }
    }

    // 7. Subtle sponge filter air intake tube at left edge (x=2..4)
    const fltColor = state.data.water.filterCondition > 40 ? '#6699AA' : '#997744';
    b.setCell(TANK_LEFT + 1, TANK_TOP + 13, '|', fltColor, theme.deepWaterBg);
    b.setCell(TANK_LEFT + 1, TANK_TOP + 14, '|', fltColor, theme.deepWaterBg);
    b.writeText(TANK_LEFT + 0, TANK_TOP + 15, '[#]', fltColor, theme.deepWaterBg);
    b.writeText(TANK_LEFT + 0, TANK_TOP + 16, '[#]', fltColor, theme.deepWaterBg);

    // 8. Food particles
    for (const fp of state.foodParticles) {
      const fdef = FOOD_DEFS[fp.type];
      const gx = Math.round(fp.x);
      const gy = Math.round(fp.y);
      if (gx < 0 || gx >= TANK_INTERIOR_W || gy < 1 || gy >= TANK_INTERIOR_H - 2) continue;
      b.setCell(TANK_LEFT + gx, TANK_TOP + gy, fdef.ch, fdef.color, gy < 9 ? theme.waterBg : theme.deepWaterBg);
    }

    // 9. Living multi-frame colored ASCII fish
    state.data.fish.forEach((fish, idx) => {
      const frameIndex = Math.floor(fish.animPhase);
      const sprite = getFishFrame(fish.species, fish.facing, frameIndex);
      const baseX = Math.round(fish.x);
      const baseY = Math.round(fish.y) - Math.floor(sprite.height / 2);

      for (let sy = 0; sy < sprite.height; sy++) {
        const line = sprite.lines[sy];
        const gy = baseY + sy;
        if (gy < 1 || gy >= TANK_INTERIOR_H - 2) continue;
        for (let sx = 0; sx < line.chars.length; sx++) {
          const ch = line.chars[sx];
          if (ch === ' ') continue;
          const gx = baseX + sx;
          if (gx < 0 || gx >= TANK_INTERIOR_W) continue;
          const role = line.roles[sx];
          const color = resolveFishRoleColor(fish.species, role, fish.isSick);
          b.setCell(TANK_LEFT + gx, TANK_TOP + gy, ch, color, gy < 9 ? theme.waterBg : theme.deepWaterBg);
        }
      }

      // Highlight selected fish when Fish Inspector is open
      if (state.ui.panel === 'fish' && idx === state.ui.selectedFishIndex) {
        const markerX = baseX + Math.floor(sprite.width / 2);
        const markerY = baseY - 1;
        if (markerY >= 1 && markerX >= 0 && markerX < TANK_INTERIOR_W) {
          b.setCell(TANK_LEFT + markerX, TANK_TOP + markerY, '▼', '#FFFF55', theme.waterBg);
        }
      } else if (fish.isSick) {
        // Gentle visual cue for sick fish needing tonic/cleaning
        const markerX = baseX + Math.floor(sprite.width / 2);
        const markerY = baseY - 1;
        if (markerY >= 1 && markerX >= 0 && markerX < TANK_INTERIOR_W) {
          b.setCell(TANK_LEFT + markerX, TANK_TOP + markerY, '!', '#FF5555', theme.waterBg);
        }
      }
    });

    // 10. Front-layer swaying plants
    this.drawPlants(state, 'front', theme);

    // 11. Rising bubbles
    for (const bub of state.bubbles) {
      const gx = Math.round(bub.x);
      const gy = Math.round(bub.y);
      if (gx < 0 || gx >= TANK_INTERIOR_W || gy < 1 || gy >= TANK_INTERIOR_H - 2) continue;
      b.setCell(TANK_LEFT + gx, TANK_TOP + gy, bub.ch, theme.bubbleFg, gy < 9 ? theme.waterBg : theme.deepWaterBg);
    }

    // 12. Glass algae buildup along edges proportional to algae level
    const algaeLevel = state.data.water.algae;
    if (algaeLevel > 12) {
      const patches = Math.min(34, Math.floor((algaeLevel - 10) * 0.4));
      for (let i = 0; i < patches; i++) {
        const sideLeft = i % 2 === 0;
        const gx = sideLeft ? (i % 5) : TANK_INTERIOR_W - 1 - (i % 5);
        const gy = 1 + ((i * 7) % (TANK_INTERIOR_H - 3));
        b.setCell(TANK_LEFT + gx, TANK_TOP + gy, i % 3 === 0 ? '░' : ';', theme.algaeFg, gy < 9 ? theme.waterBg : theme.deepWaterBg);
      }
    }

    // 13. Live placement selection guides when in unobstructed 'decor-place' mode
    if (state.ui.panel === 'decor-place') {
      this.drawPlacementGuides(state, theme);
    }
  }

  private drawPlacementGuides(state: AquariumState, theme: ThemeDefinition): void {
    const b = this.buffer;
    const decorCount = state.data.decorations.length;
    const total = decorCount + state.data.plants.length;
    if (total === 0) return;

    const cursor = ((state.ui.decorCursor % total) + total) % total;
    const subRowY = TANK_TOP + TANK_INTERIOR_H - 2; // top row of substrate (row 20)

    if (cursor < decorCount) {
      const dec = state.data.decorations[cursor];
      const art = getDecorationArt(dec.type);
      const artW = Math.max(1, art[0]?.chars.length ?? DECORATION_DEFS[dec.type].width);
      const artH = Math.max(1, art.length);
      const baseBottomY = TANK_INTERIOR_H - 3;
      const topY = baseBottomY - artH + 1;

      // Dashed cyan ghost outline if decoration is currently hidden
      if (!dec.enabled) {
        for (let ay = 0; ay < artH; ay++) {
          const gy = topY + ay;
          if (gy < 1 || gy >= TANK_INTERIOR_H - 2) continue;
          const bg = gy < 9 ? theme.waterBg : theme.deepWaterBg;
          for (let ax = 0; ax < artW; ax++) {
            const gx = dec.x + ax;
            if (gx < 0 || gx >= TANK_INTERIOR_W) continue;
            const isEdgeX = ax === 0 || ax === artW - 1;
            const isEdgeY = ay === 0 || ay === artH - 1;
            if (isEdgeX || isEdgeY) {
              const ch = isEdgeX && isEdgeY ? '+' : isEdgeY ? '-' : '|';
              b.setCell(TANK_LEFT + gx, TANK_TOP + gy, ch, '#55FFFF', bg);
            }
          }
        }
      }

      // Bright yellow downward marker centered above the decoration
      const centerX = Math.max(0, Math.min(TANK_INTERIOR_W - 1, dec.x + Math.floor(artW / 2)));
      const markerY = Math.max(1, topY - 1);
      b.setCell(
        TANK_LEFT + centerX,
        TANK_TOP + markerY,
        '▼',
        '#FFFF55',
        markerY < 9 ? theme.waterBg : theme.deepWaterBg
      );

      // Footprint ruler along top substrate row showing exact left/right bounds
      for (let ax = 0; ax < artW; ax++) {
        const gx = dec.x + ax;
        if (gx < 0 || gx >= TANK_INTERIOR_W) continue;
        const ch = ax === 0 ? '<' : ax === artW - 1 ? '>' : '=';
        b.setCell(TANK_LEFT + gx, subRowY, ch, '#FFFF55', '#102833');
      }
      return;
    }

    // Selected item is a plant
    const plant = state.data.plants[cursor - decorCount];
    if (!plant) return;
    const baseBottomY = TANK_INTERIOR_H - 3;
    const tipY = Math.max(1, baseBottomY - Math.ceil(plant.height));
    const gx = Math.max(0, Math.min(TANK_INTERIOR_W - 1, plant.x));
    b.setCell(TANK_LEFT + gx, TANK_TOP + tipY, '▼', '#FFFF55', tipY < 9 ? theme.waterBg : theme.deepWaterBg);
    b.setCell(TANK_LEFT + gx, subRowY, '^', '#FFFF55', '#102833');
    if (gx - 1 >= 0) b.setCell(TANK_LEFT + gx - 1, subRowY, '<', '#55FFFF', '#102833');
    if (gx + 1 < TANK_INTERIOR_W) b.setCell(TANK_LEFT + gx + 1, subRowY, '>', '#55FFFF', '#102833');
  }

  private drawPlants(state: AquariumState, layer: 'back' | 'front', theme: ThemeDefinition): void {
    const b = this.buffer;
    const baseBottomY = TANK_INTERIOR_H - 3;
    for (const plant of state.data.plants) {
      if (plant.layer !== layer) continue;
      const cells = buildPlantCells(plant.type, plant.height, state.simTimeSec, plant.swayPhase);
      for (const cell of cells) {
        const gx = plant.x + cell.dx;
        const gy = baseBottomY - cell.dy;
        if (gx < 0 || gx >= TANK_INTERIOR_W || gy < 1 || gy >= TANK_INTERIOR_H - 2) continue;
        b.setCell(TANK_LEFT + gx, TANK_TOP + gy, cell.ch, cell.color, gy < 9 ? theme.waterBg : theme.deepWaterBg);
      }
    }
  }

  private drawBottomTelemetry(state: AquariumState, theme: ThemeDefinition, nowMs: number): void {
    const b = this.buffer;
    const w = state.data.water;

    // Row 23: Compact classic ASCII bars for tank health
    b.fillRowBg(1, 23, 78, theme.panelBg, '#CCCCCC');
    b.writeText(2, 23, 'FLT:', '#AAAAAA', theme.panelBg);
    b.writeText(6, 23, makeShortBar(w.filterCondition), barColor(w.filterCondition), theme.panelBg);
    b.writeText(16, 23, 'CLR:', '#AAAAAA', theme.panelBg);
    b.writeText(20, 23, makeShortBar(w.clarity), barColor(w.clarity), theme.panelBg);
    b.writeText(30, 23, 'ALG:', '#AAAAAA', theme.panelBg);
    b.writeText(34, 23, makeShortBar(w.algae), barColor(100 - w.algae), theme.panelBg);
    b.writeText(44, 23, 'WST:', '#AAAAAA', theme.panelBg);
    b.writeText(48, 23, makeShortBar(w.waste), barColor(100 - w.waste), theme.panelBg);
    b.writeText(59, 23, `TONIC:${state.data.medicineCount}`, state.data.medicineCount > 0 ? '#55FF66' : '#FF5555', theme.panelBg);
    b.writeText(68, 23, `STRK:${state.data.careStreakDays}d`, theme.accentFg, theme.panelBg);

    // Row 24: Status feedback / live placement banner / offline summary
    b.fillRowBg(1, 24, 78, state.ui.panel === 'decor-place' ? '#0A2433' : '#08121B', '#CCCCCC');
    if (state.ui.statusMessage && nowMs < state.ui.statusUntilMs) {
      b.writeClipped(
        2,
        24,
        `> ${state.ui.statusMessage}`,
        74,
        '#FFFF55',
        state.ui.panel === 'decor-place' ? '#0A2433' : '#08121B'
      );
    } else if (state.ui.panel === 'decor-place') {
      const decorCount = state.data.decorations.length;
      const total = decorCount + state.data.plants.length;
      const cursor = total > 0 ? ((state.ui.decorCursor % total) + total) % total : 0;
      let label = 'None';
      if (cursor < decorCount) {
        const dec = state.data.decorations[cursor];
        const vis = dec.enabled ? 'VISIBLE' : 'HIDDEN - press V';
        label = `PLACE (${cursor + 1}/${total}): ${DECORATION_DEFS[dec.type].name}  |  X=${dec.x}  |  ${vis}`;
      } else if (state.data.plants[cursor - decorCount]) {
        const p = state.data.plants[cursor - decorCount];
        label = `PLACE (${cursor + 1}/${total}): ${PLANT_DEFS[p.type].name}  |  X=${p.x}`;
      }
      b.writeClipped(2, 24, `> ${label}`, 74, '#FFFF55', '#0A2433');
    } else if (state.data.equipment.testKit !== 'none') {
      b.writeClipped(
        2,
        24,
        `Lab Kit: pH ${w.ph.toFixed(1)}  |  Ammonia ${w.ammoniaPpm.toFixed(2)} ppm  |  Press K for daily tasks`,
        74,
        '#77CCEE',
        '#08121B'
      );
    } else {
      b.writeClipped(
        2,
        24,
        'Tip: Feed daily (F), clean H2O (C), inspect fish (I), check tasks (K).',
        74,
        '#8899AA',
        '#08121B'
      );
    }

    // Row 25: Daily tasks quick progress strip
    b.fillRowBg(1, 25, 78, '#040A10', '#AAAAAA');
    let tx = 2;
    for (const task of state.data.daily.tasks) {
      const mark = task.claimed ? '√' : ' ';
      const short =
        task.id === 'feed-today'
          ? 'Feed'
          : task.id === 'clean-today'
            ? 'Clean'
            : task.id === 'inspect-today'
              ? 'Fish'
              : 'H2O 80%';
      b.writeText(
        tx,
        25,
        `[${mark}] ${short}`,
        task.claimed ? '#55FF66' : '#AAAAAA',
        '#040A10'
      );
      tx += short.length + 6;
    }
    const doneCount = state.data.daily.tasks.filter((t) => t.claimed).length;
    b.writeText(64, 25, `DAILY: ${doneCount}/${state.data.daily.tasks.length}`, theme.accentFg, '#040A10');
  }

  private drawHotkeyBars(state: AquariumState, theme: ThemeDefinition): void {
    const b = this.buffer;
    const drawKeys = (row: number, items: readonly [string, string][]) => {
      b.fillRowBg(1, row, 78, theme.barBg, theme.barFg);
      let x = 2;
      for (const [key, label] of items) {
        b.writeText(x, row, key, theme.barHotkey, theme.barBg);
        x += key.length + 1;
        b.writeText(x, row, label, theme.barFg, theme.barBg);
        x += label.length + 2;
      }
    };

    if (state.ui.panel === 'decor-place') {
      drawKeys(27, [
        ['L/R', 'Move (1 col)'],
        ['SHIFT+L/R', 'Fast (4)'],
        ['U/D', 'Next/Prev Item'],
      ]);
      drawKeys(28, [
        ['V', 'Show/Hide'],
        ['D', 'Decor List'],
        ['ENT/ESC', 'Done Placing'],
        ['CTRL+O', 'CRT OSD'],
      ]);
      return;
    }

    drawKeys(27, [
      ['F', 'Feed'],
      ['C', 'Clean'],
      ['I', 'Fish Info'],
      ['S', 'Shop'],
      ['E', 'Equip'],
      ['D', 'Decor'],
      ['M', 'Tonic'],
    ]);
    drawKeys(28, [
      ['K', 'Tasks'],
      ['P', state.data.paused ? 'Resume' : 'Pause'],
      ['T', 'Settings'],
      ['CTRL+O', 'CRT OSD'],
      ['ESC', 'Menu/Hub'],
    ]);
  }

  private drawModal(x: number, y: number, w: number, h: number, title: string, theme: ThemeDefinition): void {
    const b = this.buffer;
    b.drawDropShadow(x, y, w, h, '#000000');
    b.drawDoubleBox(x, y, w, h, theme.panelBorder, theme.panelBg, true);
    b.drawBorderLabel(x + 2, y, title, theme.panelBorder, theme.accentFg, theme.panelBg);
  }

  private drawFeedMenu(state: AquariumState, theme: ThemeDefinition): void {
    const x = 14;
    const y = 6;
    const w = 52;
    const h = 13;
    const b = this.buffer;
    this.drawModal(x, y, w, h, 'Feed Aquarium (F)', theme);

    FOOD_LIST.forEach((food, idx) => {
      const selected = idx === state.ui.feedFoodIndex;
      const have = state.data.foodInventory[food.id] ?? 0;
      const fg = selected ? '#FFFFFF' : have > 0 ? '#FFFFFF' : '#777777';
      const bg = selected ? '#006B7D' : theme.panelBg;
      b.fillRowBg(x + 1, y + 2 + idx, w - 2, bg, fg);
      b.writeText(x + 2, y + 2 + idx, selected ? '>' : ' ', '#FFFF55', bg);
      b.writeText(x + 3, y + 2 + idx, `${food.ch} ${food.name.padEnd(20, ' ')} x${String(have).padStart(2, ' ')}`, fg, bg);
      b.writeText(x + 32, y + 2 + idx, `+${food.nutrition} nut`, '#FFFF55', bg);
    });

    const qtyNames = ['Small (3)', 'Normal (5)', 'Generous (8)'];
    b.writeText(x + 3, y + 8, 'Portion:', theme.accentFg, theme.panelBg);
    qtyNames.forEach((label, idx) => {
      const active = idx === state.ui.feedQtyIndex;
      b.writeText(
        x + 12 + idx * 13,
        y + 8,
        label,
        active ? '#FFFFFF' : '#CCCCCC',
        active ? '#9E5500' : theme.barBg
      );
    });

    const selFood = FOOD_LIST[state.ui.feedFoodIndex];
    b.writeClipped(x + 3, y + 10, selFood.description, w - 6, '#99EEFF', theme.panelBg);
    b.writeCentered(x + 1, y + 11, w - 2, 'UP/DN: Food  L/R: Portion  ENT: Feed  ESC: Close', '#AAAAAA', theme.panelBg);
  }

  private drawCleanMenu(state: AquariumState, theme: ThemeDefinition): void {
    const x = 15;
    const y = 7;
    const w = 50;
    const h = 13;
    const b = this.buffer;
    const wq = state.data.water;
    this.drawModal(x, y, w, h, 'Tank Maintenance (C)', theme);

    const actions: [string, string][] = [
      ['Clean Glass (Algae)', `Algae: ${Math.round(wq.algae)}%`],
      ['Vacuum Bottom Waste', `Waste: ${Math.round(wq.waste)}%`],
      ['30% Water Change', `Clean: ${Math.round(wq.cleanliness)}%`],
      ['Rinse / Clean Filter', `Filter: ${Math.round(wq.filterCondition)}%`],
      ['Give Fish Tonic (Med)', `Stock: ${state.data.medicineCount}`],
    ];

    actions.forEach(([label, stat], idx) => {
      const selected = idx === state.ui.cleanCursor;
      const fg = '#FFFFFF';
      const bg = selected ? '#136B36' : theme.panelBg;
      b.fillRowBg(x + 1, y + 2 + idx, w - 2, bg, fg);
      b.writeText(x + 2, y + 2 + idx, selected ? '>' : ' ', '#FFFF55', bg);
      b.writeText(x + 3, y + 2 + idx, label, fg, bg);
      b.writeText(x + w - 3 - stat.length, y + 2 + idx, stat, selected ? '#FFFF55' : theme.accentFg, bg);
    });

    const eq = getEquipmentDef('cleaner', state.data.equipment.cleaner);
    b.writeClipped(x + 3, y + 8, `Tool: ${eq?.name ?? 'Hand Sponge'} (${eq?.benefitLabel ?? '1.0x'})`, w - 6, '#99EEFF', theme.panelBg);
    b.writeText(x + 3, y + 9, `Clarity: ${Math.round(wq.clarity)}%   Cleanliness: ${Math.round(wq.cleanliness)}%`, '#FFFFFF', theme.panelBg);
    b.writeCentered(x + 1, y + 11, w - 2, 'UP/DN: Select   ENTER: Perform   ESC: Close', '#AAAAAA', theme.panelBg);
  }

  private drawFishInspector(state: AquariumState, theme: ThemeDefinition): void {
    const x = 10;
    const y = 5;
    const w = 60;
    const h = 15;
    const b = this.buffer;
    const fish = state.data.fish[state.ui.selectedFishIndex] ?? state.data.fish[0];
    this.drawModal(x, y, w, h, `Fish Information (${state.ui.selectedFishIndex + 1}/${state.data.fish.length})`, theme);

    if (!fish) {
      b.writeCentered(x + 1, y + 7, w - 2, 'No fish in aquarium.', '#FFFFFF', theme.panelBg);
      return;
    }

    const sp = FISH_SPECIES[fish.species];
    // Header info
    b.writeText(x + 3, y + 2, `FISH:    ${fish.name.toUpperCase()}`, theme.accentFg, theme.panelBg);
    b.writeText(x + 3, y + 3, `SPECIES: ${sp.name.toUpperCase()}`, '#FFFFFF', theme.panelBg);
    b.writeText(x + 3, y + 4, `AGE:     ${fish.ageDays.toFixed(1)} DAYS`, '#99EEFF', theme.panelBg);
    b.writeText(
      x + 3,
      y + 5,
      `STATUS:  ${fish.isSick ? 'SICK (NEEDS TONIC!)' : fish.hunger < 30 ? 'HUNGRY' : 'HEALTHY & ACTIVE'}`,
      fish.isSick ? '#FF5555' : fish.hunger < 30 ? '#FFFF55' : '#55FF66',
      theme.panelBg
    );

    // Live animated ASCII fish preview box on the right
    b.drawSingleBox(x + 36, y + 2, 21, 6, '#55FFFF', theme.waterBg, true);
    const sprite = getFishFrame(fish.species, 1, Math.floor(fish.animPhase));
    const px = x + 36 + Math.floor((21 - sprite.width) / 2);
    const py = y + 2 + Math.floor((6 - sprite.height) / 2);
    for (let sy = 0; sy < sprite.height; sy++) {
      const line = sprite.lines[sy];
      for (let sx = 0; sx < line.chars.length; sx++) {
        const ch = line.chars[sx];
        if (ch === ' ') continue;
        b.setCell(px + sx, py + sy, ch, resolveFishRoleColor(fish.species, line.roles[sx], fish.isSick), theme.waterBg);
      }
    }

    // Classic progress bars
    const bars: [string, number][] = [
      ['HUNGER:', fish.hunger],
      ['HEALTH:', fish.health],
      ['HAPPINESS:', fish.happiness],
      ['ENERGY:', fish.energy],
    ];
    bars.forEach(([label, val], idx) => {
      b.writeText(x + 3, y + 7 + idx, label.padEnd(11, ' '), '#FFFFFF', theme.panelBg);
      b.writeText(x + 14, y + 7 + idx, makeAsciiBar(val, 10), barColor(val), theme.panelBg);
      b.writeText(x + 27, y + 7 + idx, `${String(Math.round(val)).padStart(3, ' ')}%`, '#FFFFFF', theme.panelBg);
    });

    const prefNames = sp.preferredFoods.map((fid) => FOOD_DEFS[fid].name).join(', ');
    b.writeClipped(x + 36, y + 9, `Food: ${prefNames}`, 22, '#FFFF55', theme.panelBg);
    b.writeClipped(x + 36, y + 10, `Temp: ${sp.preferredTempMinC}-${sp.preferredTempMaxC}C`, 22, '#99EEFF', theme.panelBg);
    b.writeClipped(x + 3, y + 12, `Trait: ${fish.personality}`, w - 6, '#CCDDFF', theme.panelBg);
    b.writeCentered(x + 1, y + 13, w - 2, 'L/R or UP/DN: Next Fish   M: Tonic   ESC: Close', '#AAAAAA', theme.panelBg);
  }

  private drawShopMenu(state: AquariumState, theme: ThemeDefinition, nowMs: number): void {
    const x = 6;
    const y = 4;
    const w = 68;
    const h = 18;
    const b = this.buffer;
    this.drawModal(x, y, w, h, `Aquarium Shop  |  Coins: ${state.data.coins}c`, theme);

    // Category tabs
    let cx = x + 2;
    SHOP_CATEGORIES.forEach((cat) => {
      const active = cat.id === state.ui.shopCategory;
      b.writeText(cx, y + 2, ` ${cat.label} `, active ? '#FFFFFF' : '#CCCCCC', active ? '#9E5500' : theme.barBg);
      cx += cat.label.length + 2;
    });

    const entries = getShopEntries(state, state.ui.shopCategory, nowMs);
    const visRows = 10;
    const scroll = Math.max(0, Math.min(Math.max(0, entries.length - visRows), state.ui.shopScroll));

    for (let i = 0; i < visRows; i++) {
      const idx = scroll + i;
      if (idx >= entries.length) break;
      const item = entries[idx];
      const selected = idx === state.ui.shopCursor;
      const bg = selected ? '#006B7D' : theme.panelBg;
      const fg = selected ? '#FFFFFF' : item.equipped ? '#55FF66' : item.canBuy ? '#FFFFFF' : '#888899';
      b.fillRowBg(x + 2, y + 4 + i, w - 4, bg, fg);
      b.writeText(x + 2, y + 4 + i, selected ? '>' : ' ', '#FFFF55', bg);
      b.writeClipped(x + 4, y + 4 + i, item.name, 26, fg, bg);

      const tag = item.equipped
        ? '[EQUIP]'
        : item.owned
          ? '[OWNED]'
          : `${item.price}c`;
      b.writeText(x + w - 12, y + 4 + i, tag.padStart(7, ' '), selected ? '#FFFF55' : item.equipped ? '#55FF66' : theme.accentFg, bg);
    }

    const sel = entries[state.ui.shopCursor];
    for (let col = x + 1; col < x + w - 1; col++) {
      b.setCell(col, y + 14, '─', theme.panelBorder, theme.panelBg);
    }
    if (sel) {
      b.writeClipped(x + 3, y + 15, sel.detail, w - 6, '#99EEFF', theme.panelBg);
    }
    b.writeCentered(x + 1, y + 16, w - 2, 'L/R: Category   UP/DN: Item   ENT: Buy/Equip   ESC: Close', '#AAAAAA', theme.panelBg);
  }

  private drawEquipMenu(state: AquariumState, theme: ThemeDefinition): void {
    const x = 11;
    const y = 6;
    const w = 58;
    const h = 15;
    const b = this.buffer;
    const eq = state.data.equipment;
    this.drawModal(x, y, w, h, 'Installed Equipment (E)', theme);

    const rows: [string, string, string][] = [
      ['Filter', getEquipmentDef('filter', eq.filter)?.name ?? eq.filter, `${Math.round(state.data.water.filterCondition)}%`],
      ['Lighting', getEquipmentDef('lighting', eq.lighting)?.name ?? eq.lighting, 'ON'],
      ['Heater', getEquipmentDef('heater', eq.heater)?.name ?? 'None', `${state.data.water.temperatureC.toFixed(1)}C`],
      ['Thermometer', getEquipmentDef('thermometer', eq.thermometer)?.name ?? 'None', eq.thermometer !== 'none' ? 'OK' : '--'],
      ['Test Kit', getEquipmentDef('testKit', eq.testKit)?.name ?? 'None', eq.testKit !== 'none' ? `pH ${state.data.water.ph.toFixed(1)}` : '--'],
      ['Auto-Feeder', getEquipmentDef('autoFeeder', eq.autoFeeder)?.name ?? 'None', `${eq.autoFeederCharges}/${eq.autoFeederMaxCharges}`],
      ['Cleaner', getEquipmentDef('cleaner', eq.cleaner)?.name ?? eq.cleaner, 'READY'],
    ];

    rows.forEach(([slot, name, stat], idx) => {
      const selected = idx === state.ui.equipCursor;
      const bg = selected ? '#006B7D' : theme.panelBg;
      const fg = '#FFFFFF';
      b.fillRowBg(x + 1, y + 2 + idx, w - 2, bg, fg);
      b.writeText(x + 2, y + 2 + idx, selected ? '>' : ' ', '#FFFF55', bg);
      b.writeText(x + 3, y + 2 + idx, slot.padEnd(13, ' '), fg, bg);
      b.writeClipped(x + 16, y + 2 + idx, name, 28, '#FFFF55', bg);
      b.writeText(x + w - 11, y + 2 + idx, stat.padStart(8, ' '), '#55FF66', bg);
    });

    b.writeText(x + 3, y + 10, 'R: Refill Auto-Feeder (uses Basic Flakes)', '#99EEFF', theme.panelBg);
    b.writeText(x + 3, y + 11, 'S: Open Shop to upgrade equipment', '#CCCCCC', theme.panelBg);
    b.writeCentered(x + 1, y + 13, w - 2, 'UP/DN: Inspect   R: Refill Feeder   ESC: Close', '#AAAAAA', theme.panelBg);
  }

  private drawDecorMenu(state: AquariumState, theme: ThemeDefinition): void {
    const x = 13;
    const y = 6;
    const w = 54;
    const h = 15;
    const b = this.buffer;
    const tier = TANK_TIER_DEFS[state.data.tankTier];
    this.drawModal(x, y, w, h, `Decor & Plants (${state.data.decorations.length}/${tier.maxDecorations} | ${state.data.plants.length}/${tier.maxPlants})`, theme);

    const items: string[] = [];
    state.data.decorations.forEach((d) => {
      items.push(`[${d.enabled ? 'ON ' : 'OFF'}] ${DECORATION_DEFS[d.type].name} (x=${d.x})`);
    });
    state.data.plants.forEach((p) => {
      items.push(`[PLT] ${PLANT_DEFS[p.type].name} (h=${Math.round(p.height)})`);
    });

    items.slice(0, 9).forEach((line, idx) => {
      const selected = idx === state.ui.decorCursor;
      const bg = selected ? '#006B7D' : theme.panelBg;
      b.fillRowBg(x + 1, y + 2 + idx, w - 2, bg, '#FFFFFF');
      b.writeText(x + 2, y + 2 + idx, selected ? '>' : ' ', '#FFFF55', bg);
      b.writeClipped(x + 3, y + 2 + idx, line, w - 6, '#FFFFFF', bg);
    });

    b.writeCentered(x + 1, y + 12, w - 2, 'ENT: Place Live   V: Show/Hide   U/D: Select', '#FFFF55', theme.panelBg);
    b.writeCentered(x + 1, y + 13, w - 2, 'L/R: Move Live   S: Shop   ESC: Close', '#99EEFF', theme.panelBg);
  }

  private drawTasksMenu(state: AquariumState, theme: ThemeDefinition): void {
    const x = 14;
    const y = 7;
    const w = 52;
    const h = 12;
    const b = this.buffer;
    this.drawModal(x, y, w, h, `Daily Care Objectives (${state.data.daily.dayKey})`, theme);

    state.data.daily.tasks.forEach((task, idx) => {
      const mark = task.claimed ? '[√]' : '[ ]';
      const fg = task.claimed ? '#55FF66' : '#FFFFFF';
      b.writeText(x + 3, y + 2 + idx * 2, `${mark} ${task.label}`, fg, theme.panelBg);
      b.writeText(x + w - 10, y + 2 + idx * 2, `+${task.rewardCoins}c`, task.claimed ? '#55FF66' : '#FFFF55', theme.panelBg);
    });
    b.writeCentered(x + 1, y + 10, w - 2, `Care Streak: ${state.data.careStreakDays} day(s)  |  ESC to close`, '#99EEFF', theme.panelBg);
  }

  private drawSettingsMenu(state: AquariumState, theme: ThemeDefinition): void {
    const x = 15;
    const y = 7;
    const w = 50;
    const h = 13;
    const b = this.buffer;
    this.drawModal(x, y, w, h, 'Aquarium Settings (T)', theme);

    const rows: [string, string][] = [
      ['Theme', `< ${theme.name} >`],
      ['Pause Simulation', state.data.paused ? '[PAUSED ]' : '[RUNNING]'],
      ['Buy Fish Tonic', `[${MEDICINE_PRICE}c]`],
      ['Reset Aquarium', state.ui.resetConfirmArmed ? '[CONFIRM!]' : '[RESET]'],
    ];

    rows.forEach(([label, val], idx) => {
      const selected = idx === state.ui.settingsCursor;
      const bg = selected ? '#006B7D' : theme.panelBg;
      const fg = '#FFFFFF';
      b.fillRowBg(x + 1, y + 2 + idx, w - 2, bg, fg);
      b.writeText(x + 2, y + 2 + idx, selected ? '>' : ' ', '#FFFF55', bg);
      b.writeText(x + 3, y + 2 + idx, label, fg, bg);
      b.writeText(x + w - 3 - val.length, y + 2 + idx, val, '#FFFF55', bg);
    });

    b.writeText(x + 3, y + 7, `Owned Themes: ${state.data.ownedThemes.length}/${THEME_LIST.length}`, '#99EEFF', theme.panelBg);
    b.writeText(x + 3, y + 8, 'Progress saves automatically to browser storage.', '#CCCCCC', theme.panelBg);
    b.writeText(x + 3, y + 9, 'Offline time progresses safely (fish never die).', '#55FF66', theme.panelBg);
    b.writeCentered(x + 1, y + 11, w - 2, 'UP/DN: Move   L/R/ENT: Change   ESC: Close', '#AAAAAA', theme.panelBg);
  }

  private drawExitConfirm(state: AquariumState, theme: ThemeDefinition): void {
    const x = 18;
    const y = 10;
    const w = 44;
    const h = 8;
    const b = this.buffer;
    this.drawModal(x, y, w, h, 'Return to DiskDeck Hub', theme);
    b.writeCentered(x + 1, y + 2, w - 2, 'Save aquarium & return to DiskDeck?', '#FFFFFF', theme.panelBg);
    b.writeCentered(x + 1, y + 4, w - 2, '[Y] Yes, Return    [N / ESC] Stay', '#FFFF55', theme.panelBg);
    b.writeCentered(x + 1, y + 6, w - 2, `Total coins earned: ${state.data.totalCoinsEarned}c`, '#99EEFF', theme.panelBg);
  }
}
