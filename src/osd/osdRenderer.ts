import {
  drawOSDBitmapText,
  drawOSDIcon,
  measureOSDTextWidth,
} from './bitmapFont';
import {
  COLOR_TEMP_PRESETS,
  computeDisplayInfo,
  OSD_CATEGORIES,
  SETTING_SPECS,
} from './calibration';
import {
  COLOR_ROWS,
  GEOMETRY_ROWS,
  getActiveCategoryId,
  IMAGE_ROWS,
} from './state';
import type { NumericSettingKey, OSDState } from './types';

/** Authentic late-90s CRT monitor firmware palette — sharp, flat, zero modern gradients. */
const PALETTE = {
  outerBorder: '#FFFFFF',
  innerBorder: '#00E2F0',
  bodyBlue: '#0032B8',
  panelBlue: '#002186',
  cellBlue: '#003CD4',
  cyanHeader: '#0098BC',
  greenFooter: '#0C9638',
  magentaSel: '#E800A8',
  white: '#FFFFFF',
  dimWhite: '#C6E2FF',
  darkInk: '#001238',
  barTrack: '#001452',
  barTick: '#3864C8',
  barRed: '#FF2A2A',
  barGreen: '#26F042',
  barBlue: '#3A90FF',
  barCyan: '#00F0FF',
  barWhite: '#FFFFFF',
  warnYellow: '#FFE62B',
  warnRed: '#FF3648',
} as const;

export interface OSDRenderContext {
  sourceWidth: number;
  sourceHeight: number;
  scanlineCount: number;
  maskType: 'aperture' | 'shadow' | 'slot';
  nowMs: number;
}

function drawSegmentedBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  value: number,
  fillColor: string,
  bipolar = false
): void {
  const segments = 20;
  const gap = 2;
  const segW = Math.floor((width - (segments - 1) * gap) / segments);
  const clamped = Math.max(0, Math.min(100, value));
  const filledCount = Math.round((clamped / 100) * segments);

  // Sharp track frame
  ctx.fillStyle = PALETTE.barTrack;
  ctx.fillRect(x - 2, y - 2, segments * segW + (segments - 1) * gap + 4, height + 4);
  ctx.strokeStyle = PALETTE.barTick;
  ctx.lineWidth = 1;
  ctx.strokeRect(x - 1.5, y - 1.5, segments * segW + (segments - 1) * gap + 3, height + 3);

  for (let i = 0; i < segments; i++) {
    const sx = x + i * (segW + gap);
    let active = false;
    if (bipolar) {
      const center = segments / 2;
      if (filledCount >= center) {
        active = i >= center && i < filledCount;
      } else {
        active = i >= filledCount && i < center;
      }
    } else {
      active = i < filledCount;
    }
    ctx.fillStyle = active ? fillColor : '#0B2472';
    ctx.fillRect(sx, y, segW, height);
  }

  // Center marker pip for bipolar controls (position, size, geometry)
  if (bipolar) {
    const midX = x + Math.floor((segments / 2) * (segW + gap)) - 1;
    ctx.fillStyle = PALETTE.white;
    ctx.fillRect(midX, y - 4, 2, 2);
    ctx.fillRect(midX, y + height + 2, 2, 2);
  }
}

function getBarColor(key: NumericSettingKey): string {
  const tint = SETTING_SPECS[key].tint;
  switch (tint) {
    case 'red':
      return PALETTE.barRed;
    case 'green':
      return PALETTE.barGreen;
    case 'blue':
      return PALETTE.barBlue;
    case 'cyan':
      return PALETTE.barCyan;
    default:
      return PALETTE.barWhite;
  }
}

function padNum(val: number): string {
  return String(Math.round(val)).padStart(3, '0');
}

/**
 * Renders the vintage 1990s CRT monitor OSD firmware directly onto a crisp
 * 640x480 transparent Canvas2D overlay so it passes through the FULL WebGL2
 * CRT pipeline (scanlines, RGB mask, curvature, bloom, halation, bezel bounce).
 */
export class OSDRenderer {
  public readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;

  constructor(width = 640, height = 480) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = width;
    this.canvas.height = height;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize 2D context for OSD renderer');
    }
    ctx.imageSmoothingEnabled = false;
    this.ctx = ctx;
  }

  public clear(): void {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  public render(state: OSDState, infoCtx: OSDRenderContext): HTMLCanvasElement {
    const ctx = this.ctx;
    const W = this.canvas.width;
    const H = this.canvas.height;
    ctx.clearRect(0, 0, W, H);

    if (!state.isOpen) {
      return this.canvas;
    }

    // Authentic compact hardware window centered strictly inside the 4:3 tube raster
    const boxW = 468;
    const boxH = 312;
    const bx = Math.round((W - boxW) / 2);
    const by = Math.round((H - boxH) / 2);

    // Crisp outer solid pixel borders (NO rounded corners, NO drop shadow, NO blur)
    ctx.fillStyle = PALETTE.outerBorder;
    ctx.fillRect(bx - 2, by - 2, boxW + 4, boxH + 4);
    ctx.fillStyle = PALETTE.darkInk;
    ctx.fillRect(bx, by, boxW, boxH);
    ctx.fillStyle = PALETTE.innerBorder;
    ctx.fillRect(bx + 2, by + 2, boxW - 4, boxH - 4);
    ctx.fillStyle = PALETTE.bodyBlue;
    ctx.fillRect(bx + 4, by + 4, boxW - 8, boxH - 8);

    // Top CYAN header bar
    const headerH = 30;
    ctx.fillStyle = PALETTE.cyanHeader;
    ctx.fillRect(bx + 4, by + 4, boxW - 8, headerH);
    ctx.fillStyle = PALETTE.darkInk;
    ctx.fillRect(bx + 4, by + 4 + headerH, boxW - 8, 2);

    const activeCat = OSD_CATEGORIES[state.selectedCategoryIndex] ?? OSD_CATEGORIES[0];
    drawOSDBitmapText(ctx, 'CRT-43  DISPLAY SETUP', bx + 14, by + 12, PALETTE.white, 2, 1);

    const badge = activeCat.label;
    const badgeW = measureOSDTextWidth(badge, 1, 1);
    ctx.fillStyle = PALETTE.bodyBlue;
    ctx.fillRect(bx + boxW - badgeW - 22, by + 9, badgeW + 12, 18);
    drawOSDBitmapText(
      ctx,
      badge,
      bx + boxW - badgeW - 16,
      by + 14,
      PALETTE.white,
      1,
      1
    );

    // Compact 2-row hardware icon category selector (7 top, 6 bottom)
    const gridX = bx + 12;
    const gridY = by + 42;
    const cellW = 60;
    const cellH = 38;
    const cellGapX = 4;
    const cellGapY = 4;

    for (let i = 0; i < OSD_CATEGORIES.length; i++) {
      const cat = OSD_CATEGORIES[i];
      const col = i < 7 ? i : i - 7;
      const row = i < 7 ? 0 : 1;
      const cx = gridX + col * (cellW + cellGapX);
      const cy = gridY + row * (cellH + cellGapY);
      const isSelected = i === state.selectedCategoryIndex;

      if (isSelected) {
        // Bright magenta firmware highlight box
        ctx.fillStyle =
          state.focusMode === 'category' ? PALETTE.magentaSel : '#9E007A';
        ctx.fillRect(cx, cy, cellW, cellH);
        ctx.fillStyle = PALETTE.white;
        ctx.fillRect(cx, cy, cellW, 2);
        ctx.fillRect(cx, cy + cellH - 2, cellW, 2);
        ctx.fillRect(cx, cy, 2, cellH);
        ctx.fillRect(cx + cellW - 2, cy, 2, cellH);
      } else {
        ctx.fillStyle = PALETTE.cellBlue;
        ctx.fillRect(cx, cy, cellW, cellH);
        ctx.fillStyle = '#1E5CE6';
        ctx.fillRect(cx, cy, cellW, 1);
      }

      drawOSDIcon(
        ctx,
        cat.id,
        cx + Math.round((cellW - 24) / 2),
        cy + 4,
        isSelected ? PALETTE.white : PALETTE.dimWhite,
        2
      );
      const lw = measureOSDTextWidth(cat.shortLabel, 1, 1);
      drawOSDBitmapText(
        ctx,
        cat.shortLabel,
        cx + Math.round((cellW - lw) / 2),
        cy + 27,
        isSelected ? PALETTE.white : PALETTE.dimWhite,
        1,
        1
      );
    }

    // Inner deep royal-blue adjustment panel
    const panelX = bx + 12;
    const panelY = gridY + 2 * (cellH + cellGapY) + 5;
    const panelW = boxW - 24;
    const panelH = 144;
    ctx.fillStyle = PALETTE.darkInk;
    ctx.fillRect(panelX - 2, panelY - 2, panelW + 4, panelH + 4);
    ctx.fillStyle = PALETTE.innerBorder;
    ctx.fillRect(panelX - 1, panelY - 1, panelW + 2, panelH + 2);
    ctx.fillStyle = PALETTE.panelBlue;
    ctx.fillRect(panelX, panelY, panelW, panelH);

    // Subtle top sub-rule inside panel
    drawOSDBitmapText(
      ctx,
      activeCat.label,
      panelX + 12,
      panelY + 10,
      PALETTE.cyanHeader,
      2,
      1
    );
    ctx.fillStyle = PALETTE.cyanHeader;
    ctx.fillRect(panelX + 12, panelY + 28, panelW - 24, 2);

    const catId = getActiveCategoryId(state);
    this.renderCategoryPanel(ctx, state, catId, panelX, panelY, panelW, panelH, infoCtx);

    // Bottom bright GREEN technical status/footer bar
    const footH = 26;
    const fy = by + boxH - 4 - footH;
    ctx.fillStyle = PALETTE.darkInk;
    ctx.fillRect(bx + 4, fy - 2, boxW - 8, 2);
    ctx.fillStyle = PALETTE.greenFooter;
    ctx.fillRect(bx + 4, fy, boxW - 8, footH);

    const hasActiveFeedback = state.feedback && infoCtx.nowMs < state.feedbackUntilMs;
    const leftFooter = hasActiveFeedback
      ? state.feedback!
      : state.focusMode === 'category'
        ? '<>^V MOVE  ENTER SELECT  ESC EXIT'
        : '^V ITEM  <> ADJUST  ESC BACK';
    drawOSDBitmapText(ctx, leftFooter, bx + 14, fy + 9, PALETTE.white, 1, 1);

    const infoSummary = computeDisplayInfo(
      infoCtx.sourceWidth,
      infoCtx.sourceHeight,
      infoCtx.scanlineCount,
      state.settings,
      infoCtx.maskType
    );
    const freqText = `${infoSummary.horizontalFreq.replace(' KHZ', 'KHZ')} 60HZ`;
    const fw = measureOSDTextWidth(freqText, 1, 1);
    drawOSDBitmapText(
      ctx,
      freqText,
      bx + boxW - fw - 14,
      fy + 9,
      PALETTE.white,
      1,
      1
    );

    return this.canvas;
  }

  private renderCategoryPanel(
    ctx: CanvasRenderingContext2D,
    state: OSDState,
    catId: ReturnType<typeof getActiveCategoryId>,
    px: number,
    py: number,
    pw: number,
    _ph: number,
    infoCtx: OSDRenderContext
  ): void {
    const inPanel = state.focusMode === 'panel';

    switch (catId) {
      case 'brightness':
      case 'contrast':
      case 'hPos':
      case 'vPos':
      case 'hSize':
      case 'vSize': {
        const spec = SETTING_SPECS[catId];
        const val = state.settings[catId];
        const rowY = py + 58;
        if (inPanel) {
          ctx.fillStyle = PALETTE.magentaSel;
          ctx.fillRect(px + 10, rowY - 10, pw - 20, 42);
        }
        drawOSDBitmapText(ctx, spec.shortLabel, px + 22, rowY + 4, PALETTE.white, 2, 1);
        drawSegmentedBar(
          ctx,
          px + 106,
          rowY + 2,
          248,
          18,
          val,
          getBarColor(catId),
          Boolean(spec.bipolar)
        );
        drawOSDBitmapText(
          ctx,
          padNum(val),
          px + pw - 58,
          rowY + 4,
          inPanel ? PALETTE.white : PALETTE.cyanHeader,
          2,
          1
        );
        const hint = spec.bipolar
          ? 'CENTER: 050   RANGE: 000 - 100'
          : 'DEFAULT: 050  RANGE: 000 - 100';
        drawOSDBitmapText(ctx, hint, px + 14, py + 122, PALETTE.dimWhite, 1, 1);
        break;
      }

      case 'color': {
        for (let i = 0; i < COLOR_ROWS.length; i++) {
          const key = COLOR_ROWS[i];
          const val = state.settings[key];
          const ry = py + 44 + i * 32;
          const active = inPanel && state.selectedRowIndex === i;
          if (active) {
            ctx.fillStyle = PALETTE.magentaSel;
            ctx.fillRect(px + 10, ry - 4, pw - 20, 26);
          }
          drawOSDBitmapText(
            ctx,
            `${active ? '>' : ' '}${key.toUpperCase()}`,
            px + 16,
            ry + 2,
            PALETTE.white,
            2,
            1
          );
          drawSegmentedBar(
            ctx,
            px + 114,
            ry + 2,
            240,
            14,
            val,
            getBarColor(key),
            false
          );
          drawOSDBitmapText(ctx, padNum(val), px + pw - 58, ry + 2, PALETTE.white, 2, 1);
        }
        break;
      }

      case 'colorTemp': {
        for (let i = 0; i < COLOR_TEMP_PRESETS.length; i++) {
          const preset = COLOR_TEMP_PRESETS[i];
          const ry = py + 40 + i * 25;
          const focused = inPanel && state.selectedRowIndex === i;
          const selected = state.settings.colorTemp === preset;
          if (focused) {
            ctx.fillStyle = PALETTE.magentaSel;
            ctx.fillRect(px + 10, ry - 3, pw - 20, 21);
          }
          const marker = selected ? '*' : ' ';
          const desc =
            preset === '9300K'
              ? 'COOL / BROADCAST'
              : preset === '6500K'
                ? 'D65 STANDARD'
                : preset === '5000K'
                  ? 'WARM / PAPER'
                  : `RGB ${padNum(state.settings.red)}/${padNum(state.settings.green)}/${padNum(state.settings.blue)}`;
          drawOSDBitmapText(ctx, `[${marker}] ${preset}`, px + 18, ry + 2, PALETTE.white, 2, 1);
          drawOSDBitmapText(
            ctx,
            desc,
            px + 206,
            ry + 6,
            selected || focused ? PALETTE.white : PALETTE.dimWhite,
            1,
            1
          );
        }
        break;
      }

      case 'geometry': {
        for (let i = 0; i < GEOMETRY_ROWS.length; i++) {
          const item = GEOMETRY_ROWS[i];
          const ry = py + 36 + i * 18;
          const active = inPanel && state.selectedRowIndex === i;
          if (active) {
            ctx.fillStyle = PALETTE.magentaSel;
            ctx.fillRect(px + 10, ry - 2, pw - 20, 16);
          }
          if (item === 'center') {
            drawOSDBitmapText(
              ctx,
              `${active ? '>' : ' '}CENTER ALL GEOMETRY [ENTER]`,
              px + 18,
              ry + 3,
              active ? PALETTE.white : PALETTE.cyanHeader,
              1,
              1
            );
          } else {
            const spec = SETTING_SPECS[item];
            const val = state.settings[item];
            drawOSDBitmapText(
              ctx,
              `${active ? '>' : ' '}${spec.label}`,
              px + 14,
              ry + 3,
              PALETTE.white,
              1,
              1
            );
            drawSegmentedBar(ctx, px + 162, ry + 2, 200, 9, val, PALETTE.barCyan, true);
            drawOSDBitmapText(ctx, padNum(val), px + pw - 52, ry + 3, PALETTE.white, 1, 1);
          }
        }
        break;
      }

      case 'image': {
        for (let i = 0; i < IMAGE_ROWS.length; i++) {
          const key = IMAGE_ROWS[i];
          const spec = SETTING_SPECS[key];
          const val = state.settings[key];
          const ry = py + 40 + i * 25;
          const active = inPanel && state.selectedRowIndex === i;
          if (active) {
            ctx.fillStyle = PALETTE.magentaSel;
            ctx.fillRect(px + 10, ry - 3, pw - 20, 21);
          }
          drawOSDBitmapText(
            ctx,
            `${active ? '>' : ' '}${spec.label}`,
            px + 14,
            ry + 3,
            PALETTE.white,
            1,
            1
          );
          drawSegmentedBar(
            ctx,
            px + 150,
            ry + 2,
            210,
            11,
            val,
            PALETTE.barWhite,
            false
          );
          drawOSDBitmapText(ctx, padNum(val), px + pw - 52, ry + 3, PALETTE.white, 1, 1);
        }
        break;
      }

      case 'info': {
        const info = computeDisplayInfo(
          infoCtx.sourceWidth,
          infoCtx.sourceHeight,
          infoCtx.scanlineCount,
          state.settings,
          infoCtx.maskType
        );
        const lines: Array<[string, string]> = [
          ['RESOLUTION', info.resolution],
          ['H-FREQ', info.horizontalFreq],
          ['V-FREQ', info.verticalFreq],
          ['SIGNAL', info.signalStandard],
          ['COLOR MODE', info.colorMode],
          ['COLOR TEMP', info.colorTemp],
        ];
        for (let i = 0; i < lines.length; i++) {
          const [k, v] = lines[i];
          const ry = py + 38 + i * 17;
          drawOSDBitmapText(ctx, `${k}:`, px + 18, ry + 2, PALETTE.cyanHeader, 1, 1);
          drawOSDBitmapText(ctx, v, px + 138, ry + 2, PALETTE.white, 1, 1);
        }
        break;
      }

      case 'reset': {
        drawOSDBitmapText(
          ctx,
          'RECALL FACTORY DEFAULTS?',
          px + 54,
          py + 50,
          PALETTE.warnYellow,
          2,
          1
        );
        drawOSDBitmapText(
          ctx,
          'ALL CALIBRATION VALUES WILL BE RESTORED.',
          px + 84,
          py + 76,
          PALETTE.dimWhite,
          1,
          1
        );

        const cancelSel = inPanel && state.resetConfirmIndex === 0;
        const resetSel = inPanel && state.resetConfirmIndex === 1;

        ctx.fillStyle = cancelSel ? PALETTE.magentaSel : PALETTE.cellBlue;
        ctx.fillRect(px + 96, py + 98, 108, 28);
        ctx.fillStyle = PALETTE.white;
        if (cancelSel) ctx.strokeRect(px + 96.5, py + 98.5, 107, 27);
        drawOSDBitmapText(ctx, 'CANCEL', px + 118, py + 106, PALETTE.white, 2, 1);

        ctx.fillStyle = resetSel ? PALETTE.warnRed : PALETTE.cellBlue;
        ctx.fillRect(px + 240, py + 98, 108, 28);
        if (resetSel) ctx.strokeRect(px + 240.5, py + 98.5, 107, 27);
        drawOSDBitmapText(ctx, 'RESET', px + 266, py + 106, PALETTE.white, 2, 1);
        break;
      }

      case 'exit': {
        drawOSDBitmapText(
          ctx,
          'PRESS ENTER TO EXIT OSD',
          px + 68,
          py + 66,
          PALETTE.white,
          2,
          1
        );
        drawOSDBitmapText(
          ctx,
          'OR PRESS CTRL+O / ESC AT ANY TIME',
          px + 106,
          py + 96,
          PALETTE.dimWhite,
          1,
          1
        );
        break;
      }
    }
  }
}
