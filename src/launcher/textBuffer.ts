import { drawVgaGlyph, VGA_CELL_H, VGA_CELL_W } from './vgaFont';

export const TEXT_COLS = 80;
export const TEXT_ROWS = 30;
export const TEXT_CANVAS_W = TEXT_COLS * VGA_CELL_W; // 640
export const TEXT_CANVAS_H = TEXT_ROWS * VGA_CELL_H; // 480

export interface TextCell {
  ch: string;
  fg: string;
  bg: string;
}

/**
 * Pure 80x30 VGA text-mode character cell buffer.
 * Supports clipped writes, box drawing, word wrapping, embedded border labels,
 * ASCII vertical scrollbars, and pixel-exact Canvas2D rasterization.
 */
export class TextBuffer {
  readonly cols = TEXT_COLS;
  readonly rows = TEXT_ROWS;
  private cells: TextCell[];

  constructor() {
    this.cells = new Array<TextCell>(this.cols * this.rows);
    for (let i = 0; i < this.cells.length; i++) {
      this.cells[i] = { ch: ' ', fg: '#FFFFFF', bg: '#000000' };
    }
  }

  private index(col: number, row: number): number {
    return row * this.cols + col;
  }

  inBounds(col: number, row: number): boolean {
    return col >= 0 && col < this.cols && row >= 0 && row < this.rows;
  }

  getCell(col: number, row: number): TextCell | null {
    if (!this.inBounds(col, row)) return null;
    return this.cells[this.index(col, row)];
  }

  clear(fg: string, bg: string): void {
    for (let i = 0; i < this.cells.length; i++) {
      this.cells[i].ch = ' ';
      this.cells[i].fg = fg;
      this.cells[i].bg = bg;
    }
  }

  setCell(col: number, row: number, ch: string, fg: string, bg: string): void {
    if (!this.inBounds(col, row)) return;
    const cell = this.cells[this.index(col, row)];
    cell.ch = ch.length > 0 ? ch[0] : ' ';
    cell.fg = fg;
    cell.bg = bg;
  }

  fillRect(
    x: number,
    y: number,
    w: number,
    h: number,
    ch: string,
    fg: string,
    bg: string
  ): void {
    const x0 = Math.max(0, x);
    const y0 = Math.max(0, y);
    const x1 = Math.min(this.cols, x + w);
    const y1 = Math.min(this.rows, y + h);
    const c = ch.length > 0 ? ch[0] : ' ';
    for (let r = y0; r < y1; r++) {
      for (let col = x0; col < x1; col++) {
        const cell = this.cells[this.index(col, r)];
        cell.ch = c;
        cell.fg = fg;
        cell.bg = bg;
      }
    }
  }

  fillRowBg(x: number, y: number, w: number, bg: string, fg?: string): void {
    if (y < 0 || y >= this.rows) return;
    const x0 = Math.max(0, x);
    const x1 = Math.min(this.cols, x + w);
    for (let col = x0; col < x1; col++) {
      const cell = this.cells[this.index(col, y)];
      cell.bg = bg;
      if (fg !== undefined) cell.fg = fg;
    }
  }

  writeText(
    x: number,
    y: number,
    text: string,
    fg: string,
    bg?: string,
    maxWidth?: number
  ): void {
    if (y < 0 || y >= this.rows) return;
    const limit = maxWidth !== undefined ? Math.min(text.length, Math.max(0, maxWidth)) : text.length;
    for (let i = 0; i < limit; i++) {
      const col = x + i;
      if (col < 0) continue;
      if (col >= this.cols) break;
      const cell = this.cells[this.index(col, y)];
      cell.ch = text[i];
      cell.fg = fg;
      if (bg !== undefined) cell.bg = bg;
    }
  }

  writeClipped(
    x: number,
    y: number,
    text: string,
    maxWidth: number,
    fg: string,
    bg?: string
  ): void {
    if (maxWidth <= 0) return;
    const out =
      text.length > maxWidth
        ? maxWidth > 2
          ? `${text.slice(0, maxWidth - 2)}..`
          : text.slice(0, maxWidth)
        : text;
    this.writeText(x, y, out, fg, bg, maxWidth);
  }

  writeCentered(
    x: number,
    y: number,
    width: number,
    text: string,
    fg: string,
    bg?: string
  ): void {
    const trimmed = text.length > width ? text.slice(0, width) : text;
    const startX = x + Math.floor((width - trimmed.length) / 2);
    this.writeText(startX, y, trimmed, fg, bg, width);
  }

  writeWrapped(
    x: number,
    y: number,
    maxWidth: number,
    maxLines: number,
    text: string,
    fg: string,
    bg?: string
  ): number {
    if (maxWidth <= 0 || maxLines <= 0) return 0;
    const words = text.split(/\s+/).filter(Boolean);
    const lines: string[] = [];
    let current = '';

    for (const word of words) {
      if (word.length > maxWidth) {
        if (current) {
          lines.push(current);
          current = '';
        }
        lines.push(word.slice(0, maxWidth));
        continue;
      }
      if (!current) {
        current = word;
      } else if (current.length + 1 + word.length <= maxWidth) {
        current = `${current} ${word}`;
      } else {
        lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);

    const count = Math.min(maxLines, lines.length);
    for (let i = 0; i < count; i++) {
      let line = lines[i];
      if (i === count - 1 && lines.length > maxLines && maxWidth >= 3) {
        line = `${line.slice(0, maxWidth - 2)}..`;
      }
      this.writeText(x, y + i, line, fg, bg, maxWidth);
    }
    return count;
  }

  drawDoubleBox(
    x: number,
    y: number,
    w: number,
    h: number,
    fg: string,
    bg: string,
    fillInterior = false
  ): void {
    if (w < 2 || h < 2) return;
    if (fillInterior) {
      this.fillRect(x + 1, y + 1, w - 2, h - 2, ' ', fg, bg);
    }
    this.setCell(x, y, '╔', fg, bg);
    this.setCell(x + w - 1, y, '╗', fg, bg);
    this.setCell(x, y + h - 1, '╚', fg, bg);
    this.setCell(x + w - 1, y + h - 1, '╝', fg, bg);
    for (let col = x + 1; col < x + w - 1; col++) {
      this.setCell(col, y, '═', fg, bg);
      this.setCell(col, y + h - 1, '═', fg, bg);
    }
    for (let r = y + 1; r < y + h - 1; r++) {
      this.setCell(x, r, '║', fg, bg);
      this.setCell(x + w - 1, r, '║', fg, bg);
    }
  }

  drawSingleBox(
    x: number,
    y: number,
    w: number,
    h: number,
    fg: string,
    bg: string,
    fillInterior = false
  ): void {
    if (w < 2 || h < 2) return;
    if (fillInterior) {
      this.fillRect(x + 1, y + 1, w - 2, h - 2, ' ', fg, bg);
    }
    this.setCell(x, y, '┌', fg, bg);
    this.setCell(x + w - 1, y, '┐', fg, bg);
    this.setCell(x, y + h - 1, '└', fg, bg);
    this.setCell(x + w - 1, y + h - 1, '┘', fg, bg);
    for (let col = x + 1; col < x + w - 1; col++) {
      this.setCell(col, y, '─', fg, bg);
      this.setCell(col, y + h - 1, '─', fg, bg);
    }
    for (let r = y + 1; r < y + h - 1; r++) {
      this.setCell(x, r, '│', fg, bg);
      this.setCell(x + w - 1, r, '│', fg, bg);
    }
  }

  /**
   * Classic Gameminder/Norton border header badge: ╢ Title ╟
   */
  drawBorderLabel(
    x: number,
    y: number,
    label: string,
    borderFg: string,
    textFg: string,
    bg: string
  ): void {
    const inner = ` ${label} `;
    this.setCell(x, y, '╢', borderFg, bg);
    this.writeText(x + 1, y, inner, textFg, bg);
    this.setCell(x + 1 + inner.length, y, '╟', borderFg, bg);
  }

  drawDropShadow(x: number, y: number, w: number, h: number, shadowBg = '#000000'): void {
    // Classic DOS right & bottom half-cell shadow (1 col right, 1 row bottom)
    for (let r = y + 1; r <= y + h; r++) {
      if (this.inBounds(x + w, r)) {
        const cell = this.cells[this.index(x + w, r)];
        cell.bg = shadowBg;
        cell.fg = '#555555';
      }
      if (this.inBounds(x + w + 1, r)) {
        const cell = this.cells[this.index(x + w + 1, r)];
        cell.bg = shadowBg;
        cell.fg = '#555555';
      }
    }
    for (let col = x + 2; col <= x + w + 1; col++) {
      if (this.inBounds(col, y + h)) {
        const cell = this.cells[this.index(col, y + h)];
        cell.bg = shadowBg;
        cell.fg = '#555555';
      }
    }
  }

  drawVerticalScrollbar(
    x: number,
    y: number,
    height: number,
    totalItems: number,
    visibleItems: number,
    scrollOffset: number,
    arrowFg: string,
    trackFg: string,
    thumbFg: string,
    bg: string
  ): void {
    if (height < 3) return;
    this.setCell(x, y, '▲', arrowFg, bg);
    this.setCell(x, y + height - 1, '▼', arrowFg, bg);

    const trackH = height - 2;
    for (let i = 0; i < trackH; i++) {
      this.setCell(x, y + 1 + i, '░', trackFg, bg);
    }

    if (totalItems <= visibleItems || totalItems <= 0) {
      for (let i = 0; i < trackH; i++) {
        this.setCell(x, y + 1 + i, '█', thumbFg, bg);
      }
      return;
    }

    const thumbH = Math.max(1, Math.round((visibleItems / totalItems) * trackH));
    const maxOffset = Math.max(1, totalItems - visibleItems);
    const maxThumbTop = Math.max(0, trackH - thumbH);
    const thumbTop = Math.min(maxThumbTop, Math.max(0, Math.round((scrollOffset / maxOffset) * maxThumbTop)));

    for (let i = 0; i < thumbH; i++) {
      this.setCell(x, y + 1 + thumbTop + i, '█', thumbFg, bg);
    }
  }

  renderToCanvas(ctx: CanvasRenderingContext2D): void {
    ctx.imageSmoothingEnabled = false;
    for (let r = 0; r < this.rows; r++) {
      const py = r * VGA_CELL_H;
      for (let col = 0; col < this.cols; col++) {
        const cell = this.cells[this.index(col, r)];
        const px = col * VGA_CELL_W;
        ctx.fillStyle = cell.bg;
        ctx.fillRect(px, py, VGA_CELL_W, VGA_CELL_H);
        if (cell.ch !== ' ') {
          drawVgaGlyph(ctx, cell.ch, col, r, cell.fg);
        }
      }
    }
  }
}
