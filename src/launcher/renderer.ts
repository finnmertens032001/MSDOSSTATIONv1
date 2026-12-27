import {
  formatDosDate,
  GAME_GENRES,
  GENRE_SHORT_LABELS,
  LAUNCHER_THEMES,
  SOFTWARE_IDENTITY,
  SORT_MODES,
} from './games';
import {
  getFilteredSortedGames,
  getGenreCounts,
  getSelectedGame,
  getSortLabel,
  MENU_BAR_ITEMS,
  MENU_DROPDOWNS,
  VISIBLE_LIST_ROWS,
} from './state';
import { TEXT_CANVAS_H, TEXT_CANVAS_W, TextBuffer } from './textBuffer';
import type {
  GameEntry,
  InputDevice,
  LauncherState,
  LauncherThemeId,
  SoundDevice,
  VideoMode,
} from './types';

export interface LauncherPalette {
  bg: string;
  screenFg: string;
  border: string;
  borderMuted: string;
  titleFg: string;
  sectionBg: string;
  sectionFg: string;
  selectBg: string;
  selectFg: string;
  selectDimBg: string;
  selectDimFg: string;
  mutedFg: string;
  accentFg: string;
  menuBg: string;
  menuFg: string;
  menuHotkey: string;
  menuActiveBg: string;
  menuActiveFg: string;
  filterBg: string;
  filterFg: string;
  filterActiveBg: string;
  filterActiveFg: string;
  scrollArrow: string;
  scrollTrack: string;
  scrollThumb: string;
  dialogBg: string;
  dialogBorder: string;
  shadowBg: string;
  statusBg: string;
  statusFg: string;
  bootBg: string;
  bootFg: string;
  bootBright: string;
  bootDim: string;
}

export const LAUNCHER_PALETTES: Record<LauncherThemeId, LauncherPalette> = {
  'dos-blue': {
    bg: '#0000AA',
    screenFg: '#FFFFFF',
    border: '#FFFF55',
    borderMuted: '#AAAA00',
    titleFg: '#FFFF55',
    sectionBg: '#AA0000',
    sectionFg: '#FFFF55',
    selectBg: '#AA0000',
    selectFg: '#FFFF55',
    selectDimBg: '#550055',
    selectDimFg: '#FFFFFF',
    mutedFg: '#5A78E8',
    accentFg: '#55FFFF',
    menuBg: '#949494',
    menuFg: '#000000',
    menuHotkey: '#990000',
    menuActiveBg: '#000000',
    menuActiveFg: '#FFFFFF',
    filterBg: '#8A90A6',
    filterFg: '#000055',
    filterActiveBg: '#1FAEC4',
    filterActiveFg: '#000000',
    scrollArrow: '#55FFFF',
    scrollTrack: '#4444AA',
    scrollThumb: '#B8C8F5',
    dialogBg: '#0000AA',
    dialogBorder: '#FFFF55',
    shadowBg: '#000000',
    statusBg: '#000088',
    statusFg: '#AAAAAA',
    bootBg: '#000000',
    bootFg: '#AAAAAA',
    bootBright: '#FFFFFF',
    bootDim: '#555555',
  },
  'norton-cyan': {
    bg: '#000088',
    screenFg: '#55FFFF',
    border: '#55FFFF',
    borderMuted: '#00AAAA',
    titleFg: '#FFFF55',
    sectionBg: '#005555',
    sectionFg: '#FFFF55',
    selectBg: '#00AAAA',
    selectFg: '#000000',
    selectDimBg: '#005577',
    selectDimFg: '#FFFFFF',
    mutedFg: '#3B6DA8',
    accentFg: '#FFFF55',
    menuBg: '#00AAAA',
    menuFg: '#000000',
    menuHotkey: '#FFFF55',
    menuActiveBg: '#000000',
    menuActiveFg: '#55FFFF',
    filterBg: '#005555',
    filterFg: '#FFFFFF',
    filterActiveBg: '#FFFF55',
    filterActiveFg: '#000000',
    scrollArrow: '#FFFF55',
    scrollTrack: '#005577',
    scrollThumb: '#55FFFF',
    dialogBg: '#000088',
    dialogBorder: '#55FFFF',
    shadowBg: '#000000',
    statusBg: '#002255',
    statusFg: '#55FFFF',
    bootBg: '#000000',
    bootFg: '#00AAAA',
    bootBright: '#55FFFF',
    bootDim: '#005555',
  },
  'amber-mono': {
    bg: '#120800',
    screenFg: '#FFB000',
    border: '#FFB000',
    borderMuted: '#8A5A00',
    titleFg: '#FFE08A',
    sectionBg: '#4A2B00',
    sectionFg: '#FFE08A',
    selectBg: '#C48400',
    selectFg: '#120800',
    selectDimBg: '#663B00',
    selectDimFg: '#FFE08A',
    mutedFg: '#6D4800',
    accentFg: '#FFE08A',
    menuBg: '#C48400',
    menuFg: '#120800',
    menuHotkey: '#4A2B00',
    menuActiveBg: '#120800',
    menuActiveFg: '#FFE08A',
    filterBg: '#331D00',
    filterFg: '#FFB000',
    filterActiveBg: '#C48400',
    filterActiveFg: '#120800',
    scrollArrow: '#FFE08A',
    scrollTrack: '#663B00',
    scrollThumb: '#D99400',
    dialogBg: '#120800',
    dialogBorder: '#FFE08A',
    shadowBg: '#000000',
    statusBg: '#241200',
    statusFg: '#D69100',
    bootBg: '#000000',
    bootFg: '#D69100',
    bootBright: '#FFE08A',
    bootDim: '#6D4800',
  },
  'green-mono': {
    bg: '#021004',
    screenFg: '#33FF5E',
    border: '#33FF5E',
    borderMuted: '#147A29',
    titleFg: '#C0FFD0',
    sectionBg: '#0C4718',
    sectionFg: '#C0FFD0',
    selectBg: '#20B542',
    selectFg: '#021004',
    selectDimBg: '#146125',
    selectDimFg: '#C0FFD0',
    mutedFg: '#1A732D',
    accentFg: '#C0FFD0',
    menuBg: '#20B542',
    menuFg: '#021004',
    menuHotkey: '#0C4718',
    menuActiveBg: '#021004',
    menuActiveFg: '#C0FFD0',
    filterBg: '#082E10',
    filterFg: '#33FF5E',
    filterActiveBg: '#20B542',
    filterActiveFg: '#021004',
    scrollArrow: '#C0FFD0',
    scrollTrack: '#146125',
    scrollThumb: '#28CC4B',
    dialogBg: '#021004',
    dialogBorder: '#C0FFD0',
    shadowBg: '#000000',
    statusBg: '#051F09',
    statusFg: '#28CC4B',
    bootBg: '#000000',
    bootFg: '#28CC4B',
    bootBright: '#C0FFD0',
    bootDim: '#1A732D',
  },
  'ega-dark': {
    bg: '#000000',
    screenFg: '#CCCCCC',
    border: '#AAAAAA',
    borderMuted: '#555555',
    titleFg: '#FFFFFF',
    sectionBg: '#333333',
    sectionFg: '#FFFFFF',
    selectBg: '#FFFFFF',
    selectFg: '#000000',
    selectDimBg: '#555555',
    selectDimFg: '#FFFFFF',
    mutedFg: '#555555',
    accentFg: '#FFFFFF',
    menuBg: '#AAAAAA',
    menuFg: '#000000',
    menuHotkey: '#000000',
    menuActiveBg: '#000000',
    menuActiveFg: '#FFFFFF',
    filterBg: '#222222',
    filterFg: '#CCCCCC',
    filterActiveBg: '#FFFFFF',
    filterActiveFg: '#000000',
    scrollArrow: '#FFFFFF',
    scrollTrack: '#555555',
    scrollThumb: '#FFFFFF',
    dialogBg: '#000000',
    dialogBorder: '#FFFFFF',
    shadowBg: '#000000',
    statusBg: '#111111',
    statusFg: '#AAAAAA',
    bootBg: '#000000',
    bootFg: '#AAAAAA',
    bootBright: '#FFFFFF',
    bootDim: '#555555',
  },
};

const ALL_SOUND_DEVICES: readonly SoundDevice[] = [
  'Sound Blaster',
  'AdLib',
  'MT-32',
  'PC Speaker',
];

const ALL_VIDEO_MODES: readonly VideoMode[] = ['CGA', 'EGA', 'VGA', 'SVGA'];

const ALL_INPUT_DEVICES: readonly InputDevice[] = ['Keyboard', 'Joystick', 'Mouse'];

// Column positions for top menu bar items
const MENU_ITEM_COLS: readonly number[] = [2, 9, 16, 26];

export class LauncherRenderer {
  readonly canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  readonly buffer: TextBuffer;

  constructor(width = TEXT_CANVAS_W, height = TEXT_CANVAS_H) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = width;
    this.canvas.height = height;
    const ctx = this.canvas.getContext('2d', { alpha: false });
    if (!ctx) {
      throw new Error('Unable to acquire 2D canvas context for DOS launcher');
    }
    ctx.imageSmoothingEnabled = false;
    this.ctx = ctx;
    this.buffer = new TextBuffer();
  }

  render(state: LauncherState, nowMs: number): HTMLCanvasElement {
    const pal = LAUNCHER_PALETTES[state.config.theme] ?? LAUNCHER_PALETTES['dos-blue'];
    const blinkOn = Math.floor(nowMs / 460) % 2 === 0;

    if (state.screen === 'boot') {
      this.drawBootScreen(state, pal, blinkOn);
    } else if (state.screen === 'dos-prompt') {
      this.drawDosPromptScreen(state, pal, blinkOn);
    } else {
      // Base library screen is always drawn beneath dialogs
      this.drawLibraryScreen(state, pal, nowMs);

      switch (state.screen) {
        case 'search':
          this.drawSearchDialog(state, pal, blinkOn);
          break;
        case 'categories':
          this.drawCategoriesDialog(state, pal);
          break;
        case 'sort':
          this.drawSortDialog(state, pal);
          break;
        case 'help':
          this.drawHelpDialog(pal);
          break;
        case 'config':
          this.drawConfigDialog(state, pal);
          break;
        case 'about':
          this.drawAboutDialog(pal);
          break;
        case 'exit':
          this.drawExitDialog(state, pal);
          break;
        case 'launch':
          this.drawLaunchDialog(state, pal);
          break;
      }

      if (state.screen === 'library' && state.menuDropdownOpen) {
        this.drawMenuDropdown(state, pal);
      }
    }

    this.buffer.renderToCanvas(this.ctx);
    return this.canvas;
  }

  private drawBootScreen(state: LauncherState, pal: LauncherPalette, blinkOn: boolean): void {
    const b = this.buffer;
    b.clear(pal.bootFg, pal.bootBg);
    const p = state.bootProgress;

    // Minimalist SAOTN / early-90s BIOS + DOS stub feel (overscan-safe cols 3..76, rows 2..27)
    b.writeText(3, 2, 'ALDERBYTE BIOS v3.10   640K Base Memory OK', pal.bootFg, pal.bootBg);
    if (p >= 0.14) {
      b.writeText(3, 3, 'Extended Memory Tested: 7168K OK', pal.bootFg, pal.bootBg);
    }
    if (p >= 0.28) {
      b.writeText(3, 5, 'C:\\>CD \\GAMES\\DISKDECK', pal.bootBright, pal.bootBg);
    }
    if (p >= 0.4) {
      b.writeText(3, 6, 'C:\\GAMES\\DISKDECK>DISKDECK.EXE /VGA', pal.bootBright, pal.bootBg);
    }

    if (p >= 0.5) {
      b.drawDoubleBox(14, 9, 52, 11, pal.bootBright, pal.bootBg, true);
      for (let col = 15; col < 65; col++) {
        b.setCell(col, 12, '═', pal.bootBright, pal.bootBg);
      }
      b.setCell(14, 12, '╠', pal.bootBright, pal.bootBg);
      b.setCell(65, 12, '╣', pal.bootBright, pal.bootBg);

      b.writeCentered(
        15,
        10,
        50,
        `${SOFTWARE_IDENTITY.name.toUpperCase()} v${SOFTWARE_IDENTITY.version}`,
        pal.bootBright,
        pal.bootBg
      );
      b.writeCentered(15, 11, 50, SOFTWARE_IDENTITY.author, pal.bootFg, pal.bootBg);

      b.writeText(17, 14, 'Config file  :', pal.bootFg, pal.bootBg);
      b.writeText(32, 14, `${SOFTWARE_IDENTITY.configFile} [OK]`, pal.bootBright, pal.bootBg);

      if (p >= 0.65) {
        b.writeText(17, 15, 'Catalog path :', pal.bootFg, pal.bootBg);
        b.writeText(32, 15, `${SOFTWARE_IDENTITY.rootDir} (${state.games.length} titles)`, pal.bootBright, pal.bootBg);
      }
      if (p >= 0.78) {
        b.writeText(17, 16, 'Video mode   :', pal.bootFg, pal.bootBg);
        b.writeText(32, 16, 'VGA 80x30 Text Mode', pal.bootBright, pal.bootBg);
      }
      if (p >= 0.88) {
        b.writeText(17, 17, 'Audio probe  :', pal.bootFg, pal.bootBg);
        b.writeText(32, 17, 'Sound Blaster / AdLib', pal.bootBright, pal.bootBg);
      }
    }

    // Simple DOS progress bar
    const barW = 48;
    const filled = Math.round(p * barW);
    b.writeText(15, 22, '[', pal.bootFg, pal.bootBg);
    for (let i = 0; i < barW; i++) {
      b.setCell(16 + i, 22, i < filled ? '█' : '░', i < filled ? pal.bootBright : pal.bootDim, pal.bootBg);
    }
    b.writeText(16 + barW, 22, ']', pal.bootFg, pal.bootBg);
    b.writeCentered(14, 24, 52, `Loading game library... ${Math.round(p * 100)}%`, pal.bootFg, pal.bootBg);

    b.writeText(3, 26, '══════════════════', pal.bootFg, pal.bootBg);
    b.writeText(3, 27, `START ${blinkOn ? '_' : ' '}`, pal.bootBright, pal.bootBg);
    b.writeText(46, 27, 'Press any key to skip startup', pal.bootDim, pal.bootBg);
  }

  private drawDosPromptScreen(state: LauncherState, pal: LauncherPalette, blinkOn: boolean): void {
    const b = this.buffer;
    b.clear(pal.bootFg, pal.bootBg);

    b.writeText(2, 2, `Exited ${SOFTWARE_IDENTITY.name} v${SOFTWARE_IDENTITY.version} (${SOFTWARE_IDENTITY.author})`, pal.bootFg, pal.bootBg);
    b.writeText(2, 3, 'Memory freed: 412K conventional, 0K EMS.', pal.bootDim, pal.bootBg);
    b.writeText(2, 5, `MS-DOS Version 6.22  (${state.games.length} cataloged titles in ${SOFTWARE_IDENTITY.rootDir})`, pal.bootBright, pal.bootBg);

    // Classic minimal box echoing Ref 2
    b.drawDoubleBox(2, 7, 48, 8, pal.bootBright, pal.bootBg, true);
    b.writeText(4, 8, 'SESSION SUMMARY', pal.bootBright, pal.bootBg);
    b.writeText(4, 10, `Current Filter : ${state.selectedGenre}`, pal.bootFg, pal.bootBg);
    b.writeText(4, 11, `Current Sort   : ${getSortLabel(state.sortMode)}`, pal.bootFg, pal.bootBg);
    b.writeText(4, 12, `Return command : DISKDECK.EXE`, pal.bootBright, pal.bootBg);
    b.writeText(4, 13, 'Press ENTER or ESC to return to DiskDeck.', pal.bootDim, pal.bootBg);

    b.writeText(2, 17, `C:\\GAMES>${blinkOn ? '_' : ' '}`, pal.bootBright, pal.bootBg);
    b.writeText(2, 27, 'CTRL+O: CRT Monitor OSD    ENTER/ESC: Restart DiskDeck', pal.bootDim, pal.bootBg);
  }

  private drawLibraryScreen(state: LauncherState, pal: LauncherPalette, nowMs: number): void {
    const b = this.buffer;
    b.clear(pal.screenFg, pal.bg);

    const games = getFilteredSortedGames(state);
    const selected = getSelectedGame(state);

    // Row 0 left blank as CRT overscan safe margin.
    // Row 1: Classic LaunchBox/Norton top menu bar inside safe cols 1..78
    b.fillRowBg(1, 1, 78, pal.menuBg, pal.menuFg);
    MENU_BAR_ITEMS.forEach((label, idx) => {
      const col = MENU_ITEM_COLS[idx] + 1;
      const active = state.focusZone === 'menu' && state.menuIndex === idx;
      if (active) {
        b.writeText(col - 1, 1, ` ${label} `, pal.menuActiveFg, pal.menuActiveBg);
      } else {
        b.writeText(col, 1, label, pal.menuFg, pal.menuBg);
        b.setCell(col, 1, label[0], pal.menuHotkey, pal.menuBg);
      }
    });
    b.writeText(68, 1, SOFTWARE_IDENTITY.rootDir, pal.menuFg, pal.menuBg);

    // Dual-panel outer double-line frame (cols 1..78, rows 2..24, divider at col 40)
    const frameX = 1;
    const frameW = 78;
    const frameRight = frameX + frameW - 1; // 78
    const divX = 40;
    const frameTop = 2;
    const frameBottom = 24;
    const frameH = frameBottom - frameTop + 1; // 23 rows (21 interior rows: 3..23)

    b.drawDoubleBox(frameX, frameTop, frameW, frameH, pal.border, pal.bg, false);
    b.setCell(divX, frameTop, '╦', pal.border, pal.bg);
    b.setCell(divX, frameBottom, '╩', pal.border, pal.bg);
    for (let r = frameTop + 1; r < frameBottom; r++) {
      b.setCell(divX, r, '║', pal.border, pal.bg);
    }

    // Highlight active panel border subtly if zone focus shifts to info
    const infoBorderFg = state.focusZone === 'info' ? pal.accentFg : pal.border;
    if (state.focusZone === 'info') {
      for (let col = divX + 1; col < frameRight; col++) {
        b.setCell(col, frameTop, '═', infoBorderFg, pal.bg);
        b.setCell(col, frameBottom, '═', infoBorderFg, pal.bg);
      }
      b.setCell(frameRight, frameTop, '╗', infoBorderFg, pal.bg);
      b.setCell(frameRight, frameBottom, '╝', infoBorderFg, pal.bg);
      for (let r = frameTop + 1; r < frameBottom; r++) {
        b.setCell(frameRight, r, '║', infoBorderFg, pal.bg);
      }
    }

    // Embedded top border titles (Ref 1 style: ╢ Title ╟)
    b.drawBorderLabel(
      3,
      frameTop,
      `${SOFTWARE_IDENTITY.name} v${SOFTWARE_IDENTITY.version} | Alderbyte`,
      pal.border,
      pal.titleFg,
      pal.bg
    );
    b.drawBorderLabel(
      divX + 3,
      frameTop,
      state.focusZone === 'info' ? 'Game Details [FOCUS]' : 'Game Details',
      infoBorderFg,
      state.focusZone === 'info' ? pal.accentFg : pal.titleFg,
      pal.bg
    );

    // Embedded bottom border labels
    b.drawBorderLabel(
      3,
      frameBottom,
      `Sort: ${getSortLabel(state.sortMode)}`,
      pal.border,
      pal.screenFg,
      pal.bg
    );
    b.drawBorderLabel(
      divX + 3,
      frameBottom,
      `Shown: ${games.length}/${state.games.length}`,
      infoBorderFg,
      pal.screenFg,
      pal.bg
    );

    // Left panel header row (row 3)
    const listTitle = state.searchQuery
      ? `Find: "${state.searchQuery}" (${games.length})`
      : state.selectedGenre === 'All'
        ? `All Games (${games.length})`
        : `${state.selectedGenre} (${games.length})`;
    b.writeClipped(3, 3, listTitle, 35, pal.accentFg, pal.bg);

    // Left panel game list (rows 4..21 => 18 rows)
    const listTop = 4;
    if (games.length === 0) {
      b.writeCentered(2, listTop + 6, 36, 'No matching games found.', pal.titleFg, pal.bg);
      b.writeCentered(2, listTop + 8, 36, 'Press ESC to clear search', pal.mutedFg, pal.bg);
      b.writeCentered(2, listTop + 9, 36, 'or pick <All> below.', pal.mutedFg, pal.bg);
    } else {
      for (let i = 0; i < VISIBLE_LIST_ROWS; i++) {
        const gameIdx = state.listScrollOffset + i;
        const row = listTop + i;
        if (gameIdx >= games.length) break;
        const game = games[gameIdx];
        const isSelected = gameIdx === state.selectedGameIndex;

        if (isSelected) {
          const rowBg = state.focusZone === 'list' ? pal.selectBg : pal.selectDimBg;
          const rowFg = state.focusZone === 'list' ? pal.selectFg : pal.selectDimFg;
          b.fillRowBg(2, row, 37, rowBg, rowFg);
          b.writeClipped(3, row, game.title, 35, rowFg, rowBg);
        } else {
          b.writeClipped(3, row, game.title, 35, pal.screenFg, pal.bg);
        }
      }
    }

    // Left panel vertical ASCII scrollbar (col 39, rows 4..21)
    b.drawVerticalScrollbar(
      39,
      listTop,
      VISIBLE_LIST_ROWS,
      games.length,
      VISIBLE_LIST_ROWS,
      state.listScrollOffset,
      pal.scrollArrow,
      pal.scrollTrack,
      pal.scrollThumb,
      pal.bg
    );

    // Left panel quick-metadata footer (rows 22..23)
    for (let col = 2; col < divX; col++) {
      b.setCell(col, 22, '─', pal.borderMuted, pal.bg);
    }
    if (selected) {
      const sizeStr = selected.diskSizeKb >= 1024
        ? `${(selected.diskSizeKb / 1024).toFixed(1)} MB`
        : `${selected.diskSizeKb} KB`;
      b.writeClipped(3, 23, selected.executable, 15, pal.titleFg, pal.bg);
      b.writeText(20, 23, sizeStr.padStart(8, ' '), pal.screenFg, pal.bg);
      b.writeText(33, 23, String(selected.year), pal.accentFg, pal.bg);
    } else {
      b.writeText(3, 23, 'No entry selected', pal.mutedFg, pal.bg);
    }

    // Right panel hardware & metadata inspector (cols 41..77, width 37)
    this.drawDetailsPanel(selected, pal, state.config.showDescriptions, divX + 1, frameRight - divX - 1);

    // Row 25: blank breathing row (pal.bg)
    // Row 26: Bracketed genre filter strip (Ref 3 style), centered cleanly inside cols 6..73
    // <All>  <Act>  <Adv>  <RPG>  <Str>  <Sim>  <Rac>  <Puz>  <Plt>  <Shm>
    let fx = 6;
    GAME_GENRES.forEach((genre, idx) => {
      const shortLabel = GENRE_SHORT_LABELS[genre];
      const active = state.selectedGenre === genre;
      const focused = state.focusZone === 'filters' && state.filterCursorIndex === idx;
      const btnText = focused ? `►${shortLabel}◄` : `<${shortLabel}>`;
      const fg = active
        ? pal.filterActiveFg
        : focused
          ? pal.titleFg
          : pal.filterFg;
      const bg = active
        ? pal.filterActiveBg
        : focused
          ? pal.selectBg
          : pal.filterBg;
      b.writeText(fx, 26, btnText, fg, bg, 5);
      fx += 7; // 5 chars + 2-col gap (10*7 - 2 = 68 chars -> cols 6..73)
    });

    // Row 27: Dynamic feedback / search / focus hint bar inside cols 1..78
    b.fillRowBg(1, 27, 78, pal.statusBg, pal.statusFg);
    const hasFlash = state.statusMessage && nowMs < state.statusMessageUntilMs;
    if (hasFlash && state.statusMessage) {
      b.writeClipped(2, 27, `» ${state.statusMessage}`, 56, pal.titleFg, pal.statusBg);
    } else if (state.searchQuery) {
      b.writeClipped(2, 27, `Search: "${state.searchQuery}"  (ESC clears)`, 56, pal.accentFg, pal.statusBg);
    } else {
      const zoneLabels: Record<typeof state.focusZone, string> = {
        list: 'Focus: List  |  A-Z: Jump  |  Tab: Next Zone',
        filters: 'Focus: Genres  |  L/R: Browse  |  Enter: Apply',
        menu: 'Focus: Menu  |  L/R: Switch  |  Down/Ent: Open',
        info: 'Focus: Details  |  Left/Tab: List  |  Ent: Run',
      };
      b.writeClipped(2, 27, zoneLabels[state.focusZone], 56, pal.statusFg, pal.statusBg);
    }
    b.writeText(62, 27, 'CTRL+O: CRT OSD', pal.screenFg, pal.statusBg);

    // Row 28: Classic Norton/DOS function key strip inside cols 1..78
    b.fillRowBg(1, 28, 78, pal.menuBg, pal.menuFg);
    const keys: ReadonlyArray<[string, string]> = [
      ['F1', 'Help'],
      ['F2', 'Sort'],
      ['F3', 'Find'],
      ['F5', 'Refresh'],
      ['F10', 'Exit'],
      ['Tab', 'Zone'],
      ['Ent', 'Launch'],
    ];
    let kx = 2;
    for (const [k, label] of keys) {
      b.writeText(kx, 28, k, pal.menuHotkey, pal.menuBg);
      kx += k.length + 1;
      b.writeText(kx, 28, label, pal.menuFg, pal.menuBg);
      kx += label.length + 2;
    }
    // Row 29 left blank as CRT overscan safe margin.
  }

  private drawDetailsPanel(
    game: GameEntry | null,
    pal: LauncherPalette,
    showDescriptions: boolean,
    x: number,
    w: number
  ): void {
    const b = this.buffer;
    const drawSectionHeader = (row: number, title: string) => {
      b.fillRowBg(x, row, w, pal.sectionBg, pal.sectionFg);
      b.writeText(x + 1, row, title, pal.sectionFg, pal.sectionBg, w - 2);
    };

    if (!game) {
      drawSectionHeader(2, 'Game Details');
      b.writeCentered(x, 12, w, 'Select a title from the list', pal.mutedFg, pal.bg);
      return;
    }

    // Sound Hardware (2x2 compact grid, starting row 3)
    drawSectionHeader(3, 'Sound Hardware');
    ALL_SOUND_DEVICES.forEach((dev, i) => {
      const supported = game.soundHardware.includes(dev);
      const col = i % 2 === 0 ? x + 1 : x + 19;
      const row = 4 + Math.floor(i / 2);
      const fg = supported ? pal.screenFg : pal.mutedFg;
      const mark = supported ? '√' : ' ';
      b.writeText(col, row, `${mark} ${dev}`, fg, pal.bg, 17);
    });

    // Video Modes (2x2 compact grid)
    drawSectionHeader(6, 'Video Modes');
    ALL_VIDEO_MODES.forEach((mode, i) => {
      const supported = game.videoModes.includes(mode);
      const col = i % 2 === 0 ? x + 1 : x + 19;
      const row = 7 + Math.floor(i / 2);
      const fg = supported ? pal.screenFg : pal.mutedFg;
      const mark = supported ? '√' : ' ';
      b.writeText(col, row, `${mark} ${mode}`, fg, pal.bg, 17);
    });

    // Input Devices (2x2 grid)
    drawSectionHeader(9, 'Input Devices');
    ALL_INPUT_DEVICES.forEach((dev, i) => {
      const supported = game.inputDevices.includes(dev);
      const col = i % 2 === 0 ? x + 1 : x + 19;
      const row = 10 + Math.floor(i / 2);
      const fg = supported ? pal.screenFg : pal.mutedFg;
      const mark = supported ? '√' : ' ';
      b.writeText(col, row, `${mark} ${dev}`, fg, pal.bg, 17);
    });

    // Info block
    drawSectionHeader(12, 'Info');
    b.writeText(x + 1, 13, 'Developer:', pal.accentFg, pal.bg);
    b.writeClipped(x + 12, 13, game.developer, w - 13, pal.screenFg, pal.bg);
    b.writeText(x + 1, 14, 'Publisher:', pal.accentFg, pal.bg);
    b.writeClipped(x + 12, 14, game.publisher, w - 13, pal.screenFg, pal.bg);
    b.writeText(x + 1, 15, 'Released :', pal.accentFg, pal.bg);
    b.writeText(x + 12, 15, String(game.year), pal.screenFg, pal.bg);
    b.writeText(x + 19, 15, 'Genre:', pal.accentFg, pal.bg);
    b.writeClipped(x + 26, 15, game.genre, w - 27, pal.screenFg, pal.bg);
    b.writeText(x + 1, 16, 'Folder   :', pal.accentFg, pal.bg);
    b.writeClipped(x + 12, 16, game.installDir, w - 13, pal.screenFg, pal.bg);

    // Play stats block
    drawSectionHeader(18, 'Play stats');
    b.writeText(x + 1, 19, `Played     : ${game.playCount} time${game.playCount === 1 ? '' : 's'}`, pal.screenFg, pal.bg, w - 2);
    b.writeText(x + 1, 20, `Last played: ${formatDosDate(game.lastPlayed)}`, pal.screenFg, pal.bg, w - 2);

    if (showDescriptions) {
      b.writeWrapped(x + 1, 22, w - 2, 2, game.description, pal.accentFg, pal.bg);
    }
  }

  private drawMenuDropdown(state: LauncherState, pal: LauncherPalette): void {
    const items = MENU_DROPDOWNS[state.menuIndex] ?? [];
    if (items.length === 0) return;
    const x = Math.max(1, MENU_ITEM_COLS[state.menuIndex]);
    const w = 27;
    const h = items.length + 2;
    const b = this.buffer;

    b.drawDropShadow(x, 2, w, h, pal.shadowBg);
    b.drawSingleBox(x, 2, w, h, pal.menuFg, pal.menuBg, true);
    items.forEach((item, idx) => {
      const selected = idx === state.menuDropdownIndex;
      const fg = selected ? pal.menuActiveFg : pal.menuFg;
      const bg = selected ? pal.menuActiveBg : pal.menuBg;
      b.fillRowBg(x + 1, 3 + idx, w - 2, bg, fg);
      b.writeClipped(x + 2, 3 + idx, item.label, w - 4, fg, bg);
    });
  }

  private drawModalFrame(
    x: number,
    y: number,
    w: number,
    h: number,
    title: string,
    pal: LauncherPalette
  ): void {
    const b = this.buffer;
    b.drawDropShadow(x, y, w, h, pal.shadowBg);
    b.drawDoubleBox(x, y, w, h, pal.dialogBorder, pal.dialogBg, true);
    b.drawBorderLabel(x + 2, y, title, pal.dialogBorder, pal.titleFg, pal.dialogBg);
  }

  private drawSearchDialog(state: LauncherState, pal: LauncherPalette, blinkOn: boolean): void {
    const x = 14;
    const y = 9;
    const w = 52;
    const h = 9;
    const b = this.buffer;
    const matches = getFilteredSortedGames(state).length;

    this.drawModalFrame(x, y, w, h, 'Search Library (F3)', pal);
    b.writeText(x + 3, y + 2, 'Enter title, developer, genre, or keyword:', pal.screenFg, pal.dialogBg);

    // Text input box
    b.fillRect(x + 3, y + 4, w - 6, 1, ' ', pal.menuActiveFg, pal.menuActiveBg);
    const cursor = blinkOn ? '_' : ' ';
    b.writeClipped(x + 4, y + 4, `${state.searchQuery}${cursor}`, w - 8, pal.accentFg, pal.menuActiveBg);

    b.writeText(x + 3, y + 6, `Matches: ${matches} game${matches === 1 ? '' : 's'}`, pal.titleFg, pal.dialogBg);
    b.writeText(x + 22, y + 6, 'ENTER: Apply   ESC: Return', pal.mutedFg, pal.dialogBg);
  }

  private drawCategoriesDialog(state: LauncherState, pal: LauncherPalette): void {
    const x = 22;
    const y = 6;
    const w = 36;
    const h = GAME_GENRES.length + 5;
    const b = this.buffer;
    const counts = getGenreCounts(state.games);

    this.drawModalFrame(x, y, w, h, 'Browse Categories', pal);
    GAME_GENRES.forEach((genre, idx) => {
      const row = y + 2 + idx;
      const selected = idx === state.categoryCursorIndex;
      const activeMark = genre === state.selectedGenre ? '•' : ' ';
      const fg = selected ? pal.selectFg : pal.screenFg;
      const bg = selected ? pal.selectBg : pal.dialogBg;
      b.fillRowBg(x + 1, row, w - 2, bg, fg);
      b.writeText(x + 3, row, `${activeMark} ${genre.padEnd(18, ' ')}`, fg, bg);
      b.writeText(x + w - 8, row, `(${String(counts[genre]).padStart(2, ' ')})`, selected ? pal.selectFg : pal.accentFg, bg);
    });
    b.writeCentered(x + 1, y + h - 2, w - 2, 'ENTER: Select   ESC: Cancel', pal.mutedFg, pal.dialogBg);
  }

  private drawSortDialog(state: LauncherState, pal: LauncherPalette): void {
    const x = 24;
    const y = 8;
    const w = 32;
    const h = SORT_MODES.length + 5;
    const b = this.buffer;

    this.drawModalFrame(x, y, w, h, 'Sort Order (F2)', pal);
    SORT_MODES.forEach((mode, idx) => {
      const row = y + 2 + idx;
      const selected = idx === state.sortCursorIndex;
      const activeMark = mode.id === state.sortMode ? '√' : ' ';
      const fg = selected ? pal.selectFg : pal.screenFg;
      const bg = selected ? pal.selectBg : pal.dialogBg;
      b.fillRowBg(x + 1, row, w - 2, bg, fg);
      b.writeText(x + 3, row, `${activeMark} ${mode.label}`, fg, bg);
    });
    b.writeCentered(x + 1, y + h - 2, w - 2, 'ENTER: Apply   ESC: Cancel', pal.mutedFg, pal.dialogBg);
  }

  private drawHelpDialog(pal: LauncherPalette): void {
    const x = 10;
    const y = 4;
    const w = 60;
    const h = 21;
    const b = this.buffer;

    this.drawModalFrame(x, y, w, h, 'Keyboard Reference (F1)', pal);
    const rows: ReadonlyArray<[string, string]> = [
      ['UP / DOWN', 'Move selection in active list or dialog'],
      ['LEFT / RIGHT', 'Switch zones, menus, or cycle values'],
      ['TAB / SHIFT+TAB', 'Cycle List -> Filters -> Menu -> Details'],
      ['A - Z', 'Jump to matching title in game list'],
      ['ENTER', 'Launch game or confirm selection'],
      ['ESC', 'Close dialog, clear search, or exit'],
      ['F1', 'Open this keyboard help screen'],
      ['F2', 'Change library sort order'],
      ['F3', 'Search games by title, dev, or tag'],
      ['F5', 'Refresh game catalog directory'],
      ['F10', 'Open exit confirmation'],
      ['CTRL + O', 'Open CRT monitor hardware OSD menu'],
      ['CTRL + SHIFT + T', 'Toggle Phase 1 CRT test pattern mode'],
    ];

    rows.forEach(([key, desc], idx) => {
      b.writeText(x + 3, y + 2 + idx, key.padEnd(18, ' '), pal.titleFg, pal.dialogBg);
      b.writeClipped(x + 21, y + 2 + idx, desc, w - 24, pal.screenFg, pal.dialogBg);
    });

    for (let col = x + 1; col < x + w - 1; col++) {
      b.setCell(col, y + 16, '─', pal.borderMuted, pal.dialogBg);
    }
    b.writeCentered(x + 1, y + 18, w - 2, 'Press ENTER or ESC to close help', pal.accentFg, pal.dialogBg);
  }

  private drawConfigDialog(state: LauncherState, pal: LauncherPalette): void {
    const x = 12;
    const y = 7;
    const w = 56;
    const h = 15;
    const b = this.buffer;
    const themeLabel =
      LAUNCHER_THEMES.find((t) => t.id === state.config.theme)?.label ?? state.config.theme;

    this.drawModalFrame(x, y, w, h, 'Configuration (DISKDECK.CFG)', pal);
    const items: ReadonlyArray<[string, string]> = [
      ['Color Theme', `< ${themeLabel} >`],
      ['Skip Startup Screen', state.config.skipBoot ? '[ON ]' : '[OFF]'],
      ['Show Descriptions', state.config.showDescriptions ? '[ON ]' : '[OFF]'],
      ['Key Click Hints', state.config.soundClickHints ? '[ON ]' : '[OFF]'],
      ['Reset Play Statistics', '[EXECUTE]'],
      ['CRT Test Patterns', '[SWITCH]'],
    ];

    items.forEach(([label, val], idx) => {
      const row = y + 2 + idx;
      const selected = idx === state.configCursorIndex;
      const fg = selected ? pal.selectFg : pal.screenFg;
      const bg = selected ? pal.selectBg : pal.dialogBg;
      b.fillRowBg(x + 1, row, w - 2, bg, fg);
      b.writeText(x + 3, row, label, fg, bg);
      b.writeText(x + w - 3 - val.length, row, val, selected ? pal.selectFg : pal.accentFg, bg);
    });

    for (let col = x + 1; col < x + w - 1; col++) {
      b.setCell(col, y + 9, '─', pal.borderMuted, pal.dialogBg);
    }
    b.writeCentered(x + 1, y + 11, w - 2, 'Changes save automatically to local storage.', pal.screenFg, pal.dialogBg);
    b.writeCentered(x + 1, y + 12, w - 2, 'UP/DN: Move   LEFT/RIGHT/ENT: Change   ESC: Done', pal.mutedFg, pal.dialogBg);
  }

  private drawAboutDialog(pal: LauncherPalette): void {
    const x = 16;
    const y = 7;
    const w = 48;
    const h = 14;
    const b = this.buffer;

    this.drawModalFrame(x, y, w, h, 'About DiskDeck', pal);
    b.writeCentered(x + 1, y + 2, w - 2, `${SOFTWARE_IDENTITY.name} v${SOFTWARE_IDENTITY.version}`, pal.titleFg, pal.dialogBg);
    b.writeCentered(x + 1, y + 3, w - 2, SOFTWARE_IDENTITY.edition, pal.accentFg, pal.dialogBg);
    b.writeCentered(x + 1, y + 5, w - 2, SOFTWARE_IDENTITY.copyright, pal.screenFg, pal.dialogBg);
    b.writeCentered(x + 1, y + 7, w - 2, 'MS-DOS Game Collection Manager', pal.screenFg, pal.dialogBg);
    b.writeCentered(x + 1, y + 8, w - 2, 'VGA 80x30 Text Mode Interface', pal.mutedFg, pal.dialogBg);
    b.writeCentered(x + 1, y + 10, w - 2, 'Built on the 4:3 CRT Display Simulation', pal.mutedFg, pal.dialogBg);
    b.writeCentered(x + 1, y + 12, w - 2, 'Press ENTER or ESC to continue', pal.titleFg, pal.dialogBg);
  }

  private drawExitDialog(state: LauncherState, pal: LauncherPalette): void {
    const x = 19;
    const y = 10;
    const w = 42;
    const h = 9;
    const b = this.buffer;

    this.drawModalFrame(x, y, w, h, 'Exit to MS-DOS', pal);
    b.writeCentered(x + 1, y + 2, w - 2, `Leave ${SOFTWARE_IDENTITY.name} and drop to C:\\GAMES>?`, pal.screenFg, pal.dialogBg);

    const yesSelected = state.exitConfirmChoice === 'yes';
    const noSelected = state.exitConfirmChoice === 'no';
    b.writeText(
      x + 9,
      y + 5,
      ' [ Yes ] ',
      yesSelected ? pal.selectFg : pal.screenFg,
      yesSelected ? pal.selectBg : pal.menuBg
    );
    b.writeText(
      x + 24,
      y + 5,
      ' [  No ] ',
      noSelected ? pal.selectFg : pal.screenFg,
      noSelected ? pal.selectBg : pal.menuBg
    );
    b.writeCentered(x + 1, y + 7, w - 2, 'Press Y / N, or arrows + ENTER', pal.mutedFg, pal.dialogBg);
  }

  private drawLaunchDialog(state: LauncherState, pal: LauncherPalette): void {
    const x = 11;
    const y = 6;
    const w = 58;
    const h = 16;
    const b = this.buffer;
    const game = state.launchedGame;
    const result = state.activeLaunch;

    this.drawModalFrame(x, y, w, h, 'Launch Game', pal);

    if (!game || !result) {
      b.writeCentered(x + 1, y + 7, w - 2, 'No launch session active.', pal.screenFg, pal.dialogBg);
    } else {
      b.fillRowBg(x + 1, y + 2, w - 2, pal.sectionBg, pal.sectionFg);
      b.writeClipped(x + 3, y + 2, game.title, w - 6, pal.sectionFg, pal.sectionBg);

      result.messageLines.slice(0, 8).forEach((line, idx) => {
        const isNotice = line.startsWith('Notice:') || line.startsWith('Module slot');
        b.writeClipped(
          x + 3,
          y + 4 + idx,
          line,
          w - 6,
          isNotice ? pal.titleFg : pal.screenFg,
          pal.dialogBg
        );
      });

      const statusLine =
        result.status === 'placeholder-ready'
          ? 'Status: Reserved built-in module slot'
          : 'Status: Emulator adapter required (.EXE)';
      b.writeText(x + 3, y + 12, statusLine, pal.accentFg, pal.dialogBg);
    }

    b.writeCentered(x + 1, y + 14, w - 2, 'Press ENTER or ESC to return to library', pal.titleFg, pal.dialogBg);
  }
}
