import assert from 'node:assert/strict';
import test from 'node:test';
import { formatDosDate, GAME_GENRES, INITIAL_GAME_CATALOG, LAUNCHER_THEMES, SORT_MODES } from './games';
import { defaultGameLaunchAdapter } from './launchAdapter';
import {
  BOOT_DURATION_MS,
  createLauncherState,
  getFilteredSortedGames,
  getGenreCounts,
  getSelectedGame,
  launcherReducer,
} from './state';
import { TextBuffer } from './textBuffer';
import type { GameEntry } from './types';
import { hasGlyph } from './vgaFont';

// Fixture list for multi-entry sorting/filtering unit tests
const FIXTURE_GAMES: readonly GameEntry[] = [
  ...INITIAL_GAME_CATALOG,
  {
    id: 'test-rpg',
    title: 'Sample Quest',
    developer: 'Beta Labs',
    publisher: 'Beta Labs',
    year: 1991,
    genre: 'RPG',
    description: 'Unit test fixture entry.',
    executable: 'QUEST.EXE',
    installDir: 'C:\\GAMES\\QUEST',
    diskSizeKb: 420,
    launchTarget: 'dos-emulator',
    videoModes: ['VGA'],
    soundHardware: ['AdLib'],
    inputDevices: ['Keyboard'],
    playCount: 9,
    lastPlayed: '2026-12-20',
  },
  {
    id: 'test-puzzle',
    title: 'Block Solver',
    developer: 'Gamma Soft',
    publisher: 'Gamma Soft',
    year: 1995,
    genre: 'Puzzle',
    description: 'Unit test fixture entry.',
    executable: 'BLOCK.EXE',
    installDir: 'C:\\GAMES\\BLOCK',
    diskSizeKb: 256,
    launchTarget: 'builtin-planned',
    videoModes: ['EGA', 'VGA'],
    soundHardware: ['PC Speaker'],
    inputDevices: ['Keyboard'],
    playCount: 3,
    lastPlayed: '2026-12-10',
  },
];

test('production catalog contains ASCII Aquarium and MU ASCII', () => {
  assert.equal(INITIAL_GAME_CATALOG.length, 2);
  assert.equal(INITIAL_GAME_CATALOG[0].id, 'ascii-aquarium');
  assert.equal(INITIAL_GAME_CATALOG[0].title, 'ASCII Aquarium');
  assert.equal(INITIAL_GAME_CATALOG[0].launchTarget, 'builtin-aquarium');
  assert.equal(INITIAL_GAME_CATALOG[1].id, 'mu-ascii');
  assert.equal(INITIAL_GAME_CATALOG[1].title, 'MU ASCII');
  assert.equal(INITIAL_GAME_CATALOG[1].launchTarget, 'builtin-mu-ascii');
});

test('boot sequence advances to library and can be skipped immediately', () => {
  let st = createLauncherState(INITIAL_GAME_CATALOG, undefined, 1000, false);
  assert.equal(st.screen, 'boot');
  st = launcherReducer(st, { type: 'TICK_BOOT', nowMs: 1000 + BOOT_DURATION_MS / 2 });
  assert.equal(st.screen, 'boot');
  assert.ok(st.bootProgress > 0.45 && st.bootProgress < 0.55);

  st = launcherReducer(st, { type: 'TICK_BOOT', nowMs: 1000 + BOOT_DURATION_MS });
  assert.equal(st.screen, 'library');
  assert.equal(st.bootProgress, 1);

  const skipped = launcherReducer(createLauncherState(INITIAL_GAME_CATALOG, undefined, 0, false), {
    type: 'SKIP_BOOT',
    nowMs: 100,
  });
  assert.equal(skipped.screen, 'library');
});

test('genre filtering, counts, and search matching work accurately', () => {
  const st = createLauncherState(FIXTURE_GAMES, undefined, 0, true);
  const counts = getGenreCounts(st.games);
  assert.equal(counts.All, FIXTURE_GAMES.length);

  const rpgOnly = launcherReducer(st, { type: 'SET_GENRE', genre: 'RPG', nowMs: 10 });
  const rpgList = getFilteredSortedGames(rpgOnly);
  assert.equal(rpgList.length, counts.RPG);
  assert.ok(rpgList.every((g) => g.genre === 'RPG'));

  const searched = launcherReducer(st, { type: 'SET_SEARCH', query: 'aquarium', nowMs: 20 });
  const found = getFilteredSortedGames(searched);
  assert.equal(found.length, 1);
  assert.equal(found[0].id, 'ascii-aquarium');

  const cleared = launcherReducer(searched, { type: 'KEY_ESC', nowMs: 30 });
  assert.equal(cleared.searchQuery, '');
  assert.equal(getFilteredSortedGames(cleared).length, FIXTURE_GAMES.length);
});

test('all sort modes produce valid deterministic orderings', () => {
  const st = createLauncherState(FIXTURE_GAMES, undefined, 0, true);
  for (const mode of SORT_MODES) {
    const next = launcherReducer(st, { type: 'SET_SORT', sortMode: mode.id, nowMs: 5 });
    const list = getFilteredSortedGames(next);
    assert.equal(list.length, FIXTURE_GAMES.length);
    if (mode.id === 'year-asc') {
      assert.ok(list[0].year <= list[list.length - 1].year);
    }
    if (mode.id === 'year-desc') {
      assert.ok(list[0].year >= list[list.length - 1].year);
    }
    if (mode.id === 'most-played') {
      assert.ok(list[0].playCount >= list[list.length - 1].playCount);
    }
  }
});

test('keyboard navigation wraps, cycles focus zones, and supports type-to-jump', () => {
  let st = createLauncherState(FIXTURE_GAMES, undefined, 0, true);
  const firstGame = getSelectedGame(st);
  assert.ok(firstGame);

  st = launcherReducer(st, { type: 'KEY_UP', nowMs: 1 });
  assert.equal(st.selectedGameIndex, FIXTURE_GAMES.length - 1);

  st = launcherReducer(st, { type: 'KEY_DOWN', nowMs: 2 });
  assert.equal(st.selectedGameIndex, 0);

  st = launcherReducer(st, { type: 'KEY_CHAR', char: 's', nowMs: 3 });
  assert.ok(getSelectedGame(st)?.title.toLowerCase().startsWith('s'));

  st = launcherReducer(st, { type: 'KEY_TAB', nowMs: 4 });
  assert.equal(st.focusZone, 'filters');
  st = launcherReducer(st, { type: 'KEY_TAB', nowMs: 5 });
  assert.equal(st.focusZone, 'menu');
  st = launcherReducer(st, { type: 'KEY_TAB', nowMs: 6 });
  assert.equal(st.focusZone, 'info');
  st = launcherReducer(st, { type: 'KEY_TAB', nowMs: 7 });
  assert.equal(st.focusZone, 'list');
});

test('launch adapter launches ASCII Aquarium, MU ASCII, and handles other stubs honestly', () => {
  const aq = INITIAL_GAME_CATALOG[0];
  const mu = INITIAL_GAME_CATALOG[1];
  const dosGame = FIXTURE_GAMES.find((g) => g.launchTarget === 'dos-emulator')!;

  assert.equal(defaultGameLaunchAdapter.launch(aq, '2026-12-27').status, 'placeholder-ready');
  assert.equal(defaultGameLaunchAdapter.launch(mu, '2026-12-27').status, 'placeholder-ready');
  assert.equal(defaultGameLaunchAdapter.launch(dosGame, '2026-12-27').status, 'unsupported-native-exe');

  const st = createLauncherState(INITIAL_GAME_CATALOG, undefined, 0, true);
  const launched = launcherReducer(st, { type: 'KEY_ENTER', nowMs: 11 });
  assert.equal(launched.screen, 'launch');
  assert.equal(launched.launchedGame?.id, 'ascii-aquarium');
  assert.equal(launched.games[0].playCount, 1);
});

test('config themes cycle, stats reset, and exit -> DOS prompt -> return works', () => {
  let st = createLauncherState(INITIAL_GAME_CATALOG, undefined, 0, true);
  st = launcherReducer(st, { type: 'OPEN_SCREEN', screen: 'config', nowMs: 1 });
  assert.equal(st.screen, 'config');
  st = launcherReducer(st, { type: 'KEY_RIGHT', nowMs: 2 });
  assert.equal(st.config.theme, LAUNCHER_THEMES[1].id);

  st = { ...st, configCursorIndex: 4 };
  st = launcherReducer(st, { type: 'KEY_ENTER', nowMs: 3 });
  assert.ok(st.games.every((g) => g.playCount === 0 && g.lastPlayed === null));

  st = { ...st, configCursorIndex: 5 };
  st = launcherReducer(st, { type: 'KEY_ENTER', nowMs: 4 });
  assert.equal(st.config.testPatternActive, true);

  st = launcherReducer(st, { type: 'OPEN_SCREEN', screen: 'exit', nowMs: 5 });
  st = launcherReducer(st, { type: 'KEY_CHAR', char: 'y', nowMs: 6 });
  assert.equal(st.screen, 'dos-prompt');
  st = launcherReducer(st, { type: 'KEY_ENTER', nowMs: 7 });
  assert.equal(st.screen, 'library');
});

test('vga font covers all ASCII printable chars and box-drawing glyphs used by UI', () => {
  for (let code = 32; code <= 126; code++) {
    const ch = String.fromCharCode(code);
    assert.equal(hasGlyph(ch), true, `Missing ASCII glyph for code ${code} (${ch})`);
  }
  const specials = ['╔', '╗', '╚', '╝', '═', '║', '╠', '╣', '╦', '╩', '╢', '╟', '▲', '▼', '█', '░', '√', '•'];
  for (const s of specials) {
    assert.equal(hasGlyph(s), true, `Missing special glyph ${s}`);
  }
  assert.equal(GAME_GENRES.length, 10);
  assert.equal(formatDosDate('2026-12-22'), '22 Dec 2026');
  assert.equal(formatDosDate(null), 'Never');

  const buf = new TextBuffer();
  buf.writeClipped(0, 0, 'ABCDEFGHIJK', 6, '#FFFFFF', '#0000AA');
  assert.equal(buf.getCell(5, 0)?.ch, '.');
  assert.equal(buf.getCell(6, 0)?.ch, ' ');
});
