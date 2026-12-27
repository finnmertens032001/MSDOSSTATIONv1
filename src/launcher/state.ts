import {
  DEFAULT_LAUNCHER_CONFIG,
  GAME_GENRES,
  INITIAL_GAME_CATALOG,
  LAUNCHER_THEMES,
  SORT_MODES,
} from './games';
import { defaultGameLaunchAdapter } from './launchAdapter';
import type {
  GameEntry,
  GameGenre,
  LauncherAction,
  LauncherConfig,
  LauncherState,
  LibraryFocusZone,
  SortMode,
} from './types';

export const BOOT_DURATION_MS = 2200;
export const VISIBLE_LIST_ROWS = 18;

export const MENU_BAR_ITEMS = ['File', 'View', 'Options', 'Help'] as const;

export const MENU_DROPDOWNS: Record<number, ReadonlyArray<{ label: string; action: string }>> = {
  0: [
    { label: 'Launch Selected   Enter', action: 'launch' },
    { label: 'Refresh Library   F5', action: 'refresh' },
    { label: 'Exit to DOS       F10', action: 'exit' },
  ],
  1: [
    { label: 'Categories...', action: 'categories' },
    { label: 'Sort Order...     F2', action: 'sort' },
    { label: 'Search Games...   F3', action: 'search' },
  ],
  2: [
    { label: 'Configuration...', action: 'config' },
    { label: 'Reset Play Stats', action: 'reset-stats' },
  ],
  3: [
    { label: 'Keyboard Help     F1', action: 'help' },
    { label: 'About DiskDeck...', action: 'about' },
  ],
};

export function createLauncherState(
  games: readonly GameEntry[] = INITIAL_GAME_CATALOG,
  config: LauncherConfig = DEFAULT_LAUNCHER_CONFIG,
  nowMs = 0,
  skipBootOverride = false
): LauncherState {
  const skip = skipBootOverride || config.skipBoot;
  return {
    screen: skip ? 'library' : 'boot',
    previousScreen: 'library',
    bootProgress: skip ? 1 : 0,
    bootStartMs: nowMs,
    focusZone: 'list',
    menuIndex: 0,
    menuDropdownOpen: false,
    menuDropdownIndex: 0,
    selectedGenre: 'All',
    filterCursorIndex: 0,
    sortMode: 'name-asc',
    sortCursorIndex: 0,
    searchQuery: '',
    selectedGameIndex: 0,
    listScrollOffset: 0,
    categoryCursorIndex: 0,
    configCursorIndex: 0,
    exitConfirmChoice: 'no',
    statusMessage: null,
    statusMessageUntilMs: 0,
    lastRefreshMs: nowMs,
    games: games.map((g) => ({ ...g })),
    config: { ...config },
    activeLaunch: null,
    launchedGame: null,
  };
}

export function getFilteredSortedGames(state: Pick<LauncherState, 'games' | 'selectedGenre' | 'searchQuery' | 'sortMode'>): GameEntry[] {
  const q = state.searchQuery.trim().toLowerCase();
  const filtered = state.games.filter((g) => {
    if (state.selectedGenre !== 'All' && g.genre !== state.selectedGenre) {
      return false;
    }
    if (q) {
      const hay = `${g.title} ${g.developer} ${g.publisher} ${g.genre} ${(g.tags ?? []).join(' ')} ${g.description}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const sorted = [...filtered];
  sorted.sort((a, b) => {
    switch (state.sortMode) {
      case 'name-asc':
        return a.title.localeCompare(b.title);
      case 'name-desc':
        return b.title.localeCompare(a.title);
      case 'year-asc':
        return a.year - b.year || a.title.localeCompare(b.title);
      case 'year-desc':
        return b.year - a.year || a.title.localeCompare(b.title);
      case 'developer':
        return a.developer.localeCompare(b.developer) || a.title.localeCompare(b.title);
      case 'recent': {
        const da = a.lastPlayed ?? '';
        const db = b.lastPlayed ?? '';
        return db.localeCompare(da) || a.title.localeCompare(b.title);
      }
      case 'most-played':
        return b.playCount - a.playCount || a.title.localeCompare(b.title);
    }
  });
  return sorted;
}

export function getSelectedGame(state: LauncherState): GameEntry | null {
  const list = getFilteredSortedGames(state);
  if (list.length === 0) return null;
  const idx = Math.max(0, Math.min(list.length - 1, state.selectedGameIndex));
  return list[idx];
}

export function getSortLabel(sortMode: SortMode): string {
  return SORT_MODES.find((s) => s.id === sortMode)?.label ?? 'Name Asc';
}

export function getGenreCounts(games: readonly GameEntry[]): Record<GameGenre, number> {
  const counts = {} as Record<GameGenre, number>;
  for (const g of GAME_GENRES) {
    counts[g] = 0;
  }
  counts.All = games.length;
  for (const game of games) {
    counts[game.genre] = (counts[game.genre] ?? 0) + 1;
  }
  return counts;
}

function clampListSelection(state: LauncherState): LauncherState {
  const list = getFilteredSortedGames(state);
  if (list.length === 0) {
    return { ...state, selectedGameIndex: 0, listScrollOffset: 0 };
  }
  const idx = Math.max(0, Math.min(list.length - 1, state.selectedGameIndex));
  let scroll = state.listScrollOffset;
  if (idx < scroll) scroll = idx;
  if (idx >= scroll + VISIBLE_LIST_ROWS) scroll = idx - VISIBLE_LIST_ROWS + 1;
  scroll = Math.max(0, Math.min(Math.max(0, list.length - VISIBLE_LIST_ROWS), scroll));
  return { ...state, selectedGameIndex: idx, listScrollOffset: scroll };
}

function flashStatus(state: LauncherState, msg: string, nowMs: number): LauncherState {
  return {
    ...state,
    statusMessage: msg,
    statusMessageUntilMs: nowMs + 2200,
  };
}

function triggerMenuDropdownAction(state: LauncherState, actionKey: string, nowMs: number): LauncherState {
  const base = { ...state, menuDropdownOpen: false, focusZone: 'list' as LibraryFocusZone };
  switch (actionKey) {
    case 'launch': {
      const game = getSelectedGame(base);
      if (!game) return flashStatus(base, 'No game selected', nowMs);
      return performLaunch(base, game, nowMs);
    }
    case 'refresh':
      return flashStatus({ ...base, lastRefreshMs: nowMs }, 'Library refreshed (C:\\GAMES\\)', nowMs);
    case 'exit':
      return { ...base, previousScreen: 'library', screen: 'exit', exitConfirmChoice: 'no' };
    case 'categories':
      return {
        ...base,
        previousScreen: 'library',
        screen: 'categories',
        categoryCursorIndex: Math.max(0, GAME_GENRES.indexOf(base.selectedGenre)),
      };
    case 'sort':
      return {
        ...base,
        previousScreen: 'library',
        screen: 'sort',
        sortCursorIndex: Math.max(0, SORT_MODES.findIndex((s) => s.id === base.sortMode)),
      };
    case 'search':
      return { ...base, previousScreen: 'library', screen: 'search' };
    case 'config':
      return { ...base, previousScreen: 'library', screen: 'config', configCursorIndex: 0 };
    case 'reset-stats':
      return launcherReducer(base, { type: 'RESET_STATS', nowMs });
    case 'help':
      return { ...base, previousScreen: 'library', screen: 'help' };
    case 'about':
      return { ...base, previousScreen: 'library', screen: 'about' };
    default:
      return base;
  }
}

function performLaunch(state: LauncherState, game: GameEntry, nowMs: number): LauncherState {
  const nowIso = new Date().toISOString().slice(0, 10);
  const result = defaultGameLaunchAdapter.launch(game, nowIso);
  const updatedGames = state.games.map((g) =>
    g.id === game.id ? { ...g, playCount: g.playCount + 1, lastPlayed: nowIso } : g
  );
  const updatedGame = updatedGames.find((g) => g.id === game.id) ?? game;
  return flashStatus(
    {
      ...state,
      games: updatedGames,
      previousScreen: 'library',
      screen: 'launch',
      activeLaunch: result,
      launchedGame: updatedGame,
    },
    `Launching ${game.executable}...`,
    nowMs
  );
}

export const CONFIG_ITEM_COUNT = 6;

export function launcherReducer(state: LauncherState, action: LauncherAction): LauncherState {
  switch (action.type) {
    case 'TICK_BOOT': {
      if (state.screen !== 'boot') return state;
      const progress = Math.min(1, Math.max(0, (action.nowMs - state.bootStartMs) / BOOT_DURATION_MS));
      if (progress >= 1) {
        return { ...state, bootProgress: 1, screen: 'library' };
      }
      return { ...state, bootProgress: progress };
    }

    case 'SKIP_BOOT': {
      if (state.screen !== 'boot') return state;
      return { ...state, bootProgress: 1, screen: 'library' };
    }

    case 'OPEN_SCREEN': {
      if (action.screen === 'sort') {
        return {
          ...state,
          previousScreen: state.screen === 'boot' ? 'library' : state.screen,
          screen: 'sort',
          menuDropdownOpen: false,
          sortCursorIndex: Math.max(0, SORT_MODES.findIndex((s) => s.id === state.sortMode)),
        };
      }
      if (action.screen === 'categories') {
        return {
          ...state,
          previousScreen: state.screen === 'boot' ? 'library' : state.screen,
          screen: 'categories',
          menuDropdownOpen: false,
          categoryCursorIndex: Math.max(0, GAME_GENRES.indexOf(state.selectedGenre)),
        };
      }
      if (action.screen === 'exit') {
        return {
          ...state,
          previousScreen: state.screen === 'boot' ? 'library' : state.screen,
          screen: 'exit',
          menuDropdownOpen: false,
          exitConfirmChoice: 'no',
        };
      }
      return {
        ...state,
        previousScreen: state.screen === 'boot' ? 'library' : state.screen,
        screen: action.screen,
        menuDropdownOpen: false,
      };
    }

    case 'SET_GENRE': {
      const idx = Math.max(0, GAME_GENRES.indexOf(action.genre));
      return clampListSelection(
        flashStatus(
          {
            ...state,
            selectedGenre: action.genre,
            filterCursorIndex: idx,
            selectedGameIndex: 0,
            listScrollOffset: 0,
          },
          `Filter: ${action.genre}`,
          action.nowMs
        )
      );
    }

    case 'SET_SORT': {
      const idx = Math.max(0, SORT_MODES.findIndex((s) => s.id === action.sortMode));
      return clampListSelection(
        flashStatus(
          {
            ...state,
            sortMode: action.sortMode,
            sortCursorIndex: idx,
            selectedGameIndex: 0,
            listScrollOffset: 0,
          },
          `Sort: ${getSortLabel(action.sortMode)}`,
          action.nowMs
        )
      );
    }

    case 'SET_SEARCH': {
      return clampListSelection({
        ...state,
        searchQuery: action.query.slice(0, 28),
        selectedGameIndex: 0,
        listScrollOffset: 0,
      });
    }

    case 'REFRESH_LIBRARY': {
      return flashStatus(
        { ...state, lastRefreshMs: action.nowMs },
        `Refreshed ${state.games.length} entries in C:\\GAMES\\`,
        action.nowMs
      );
    }

    case 'SET_CONFIG': {
      return { ...state, config: { ...state.config, ...action.partial } };
    }

    case 'RESET_STATS': {
      const resetGames = state.games.map((g) => ({ ...g, playCount: 0, lastPlayed: null }));
      return flashStatus({ ...state, games: resetGames }, 'Play statistics cleared', action.nowMs);
    }

    case 'SET_LAUNCH_RESULT': {
      return {
        ...state,
        previousScreen: 'library',
        screen: 'launch',
        launchedGame: action.game,
        activeLaunch: action.result,
      };
    }

    case 'CLEAR_STATUS': {
      return { ...state, statusMessage: null, statusMessageUntilMs: 0 };
    }

    case 'SELECT_GAME_ID': {
      const list = getFilteredSortedGames(state);
      const idx = list.findIndex((g) => g.id === action.id);
      if (idx === -1) return state;
      return clampListSelection({ ...state, selectedGameIndex: idx });
    }

    case 'KEY_TAB': {
      if (state.screen !== 'library') return state;
      const order: LibraryFocusZone[] = ['list', 'filters', 'menu', 'info'];
      const cur = order.indexOf(state.focusZone);
      const next = (cur + (action.shift ? -1 : 1) + order.length) % order.length;
      return { ...state, focusZone: order[next], menuDropdownOpen: false };
    }

    case 'KEY_UP': {
      if (state.screen === 'boot') return { ...state, bootProgress: 1, screen: 'library' };
      if (state.screen === 'sort') {
        const next = (state.sortCursorIndex - 1 + SORT_MODES.length) % SORT_MODES.length;
        return { ...state, sortCursorIndex: next };
      }
      if (state.screen === 'categories') {
        const next = (state.categoryCursorIndex - 1 + GAME_GENRES.length) % GAME_GENRES.length;
        return { ...state, categoryCursorIndex: next };
      }
      if (state.screen === 'config') {
        const next = (state.configCursorIndex - 1 + CONFIG_ITEM_COUNT) % CONFIG_ITEM_COUNT;
        return { ...state, configCursorIndex: next };
      }
      if (state.screen === 'library') {
        if (state.menuDropdownOpen) {
          const items = MENU_DROPDOWNS[state.menuIndex] ?? [];
          return {
            ...state,
            menuDropdownIndex: (state.menuDropdownIndex - 1 + items.length) % items.length,
          };
        }
        if (state.focusZone === 'list') {
          const list = getFilteredSortedGames(state);
          if (list.length === 0) return state;
          const next = (state.selectedGameIndex - 1 + list.length) % list.length;
          return clampListSelection({ ...state, selectedGameIndex: next });
        }
        if (state.focusZone === 'filters') {
          return { ...state, focusZone: 'list' };
        }
      }
      return state;
    }

    case 'KEY_DOWN': {
      if (state.screen === 'boot') return { ...state, bootProgress: 1, screen: 'library' };
      if (state.screen === 'sort') {
        const next = (state.sortCursorIndex + 1) % SORT_MODES.length;
        return { ...state, sortCursorIndex: next };
      }
      if (state.screen === 'categories') {
        const next = (state.categoryCursorIndex + 1) % GAME_GENRES.length;
        return { ...state, categoryCursorIndex: next };
      }
      if (state.screen === 'config') {
        const next = (state.configCursorIndex + 1) % CONFIG_ITEM_COUNT;
        return { ...state, configCursorIndex: next };
      }
      if (state.screen === 'library') {
        if (state.menuDropdownOpen) {
          const items = MENU_DROPDOWNS[state.menuIndex] ?? [];
          return {
            ...state,
            menuDropdownIndex: (state.menuDropdownIndex + 1) % items.length,
          };
        }
        if (state.focusZone === 'menu') {
          return { ...state, menuDropdownOpen: true, menuDropdownIndex: 0 };
        }
        if (state.focusZone === 'list') {
          const list = getFilteredSortedGames(state);
          if (list.length === 0) return state;
          const next = (state.selectedGameIndex + 1) % list.length;
          return clampListSelection({ ...state, selectedGameIndex: next });
        }
      }
      return state;
    }

    case 'KEY_LEFT': {
      if (state.screen === 'boot') return { ...state, bootProgress: 1, screen: 'library' };
      if (state.screen === 'exit') {
        return { ...state, exitConfirmChoice: 'yes' };
      }
      if (state.screen === 'config') {
        return cycleConfigRow(state, -1, action.nowMs);
      }
      if (state.screen === 'library') {
        if (state.focusZone === 'menu') {
          const next = (state.menuIndex - 1 + MENU_BAR_ITEMS.length) % MENU_BAR_ITEMS.length;
          return { ...state, menuIndex: next, menuDropdownIndex: 0 };
        }
        if (state.focusZone === 'filters') {
          const next = (state.filterCursorIndex - 1 + GAME_GENRES.length) % GAME_GENRES.length;
          return clampListSelection({
            ...state,
            filterCursorIndex: next,
            selectedGenre: GAME_GENRES[next],
            selectedGameIndex: 0,
            listScrollOffset: 0,
          });
        }
        if (state.focusZone === 'info') {
          return { ...state, focusZone: 'list' };
        }
      }
      return state;
    }

    case 'KEY_RIGHT': {
      if (state.screen === 'boot') return { ...state, bootProgress: 1, screen: 'library' };
      if (state.screen === 'exit') {
        return { ...state, exitConfirmChoice: 'no' };
      }
      if (state.screen === 'config') {
        return cycleConfigRow(state, 1, action.nowMs);
      }
      if (state.screen === 'library') {
        if (state.focusZone === 'menu') {
          const next = (state.menuIndex + 1) % MENU_BAR_ITEMS.length;
          return { ...state, menuIndex: next, menuDropdownIndex: 0 };
        }
        if (state.focusZone === 'filters') {
          const next = (state.filterCursorIndex + 1) % GAME_GENRES.length;
          return clampListSelection({
            ...state,
            filterCursorIndex: next,
            selectedGenre: GAME_GENRES[next],
            selectedGameIndex: 0,
            listScrollOffset: 0,
          });
        }
        if (state.focusZone === 'list') {
          return { ...state, focusZone: 'info' };
        }
      }
      return state;
    }

    case 'KEY_ENTER': {
      if (state.screen === 'boot') return { ...state, bootProgress: 1, screen: 'library' };
      if (state.screen === 'dos-prompt') return { ...state, screen: 'library' };
      if (state.screen === 'launch' || state.screen === 'help' || state.screen === 'about') {
        return { ...state, screen: 'library' };
      }
      if (state.screen === 'search') {
        return { ...state, screen: 'library' };
      }
      if (state.screen === 'sort') {
        const chosen = SORT_MODES[state.sortCursorIndex]?.id ?? 'name-asc';
        return {
          ...launcherReducer(state, { type: 'SET_SORT', sortMode: chosen, nowMs: action.nowMs }),
          screen: 'library',
        };
      }
      if (state.screen === 'categories') {
        const genre = GAME_GENRES[state.categoryCursorIndex] ?? 'All';
        return {
          ...launcherReducer(state, { type: 'SET_GENRE', genre, nowMs: action.nowMs }),
          screen: 'library',
        };
      }
      if (state.screen === 'config') {
        return cycleConfigRow(state, 1, action.nowMs);
      }
      if (state.screen === 'exit') {
        if (state.exitConfirmChoice === 'yes') {
          return { ...state, screen: 'dos-prompt' };
        }
        return { ...state, screen: 'library' };
      }
      if (state.screen === 'library') {
        if (state.focusZone === 'menu') {
          if (state.menuDropdownOpen) {
            const item = (MENU_DROPDOWNS[state.menuIndex] ?? [])[state.menuDropdownIndex];
            if (item) {
              return triggerMenuDropdownAction(state, item.action, action.nowMs);
            }
            return { ...state, menuDropdownOpen: false };
          }
          return { ...state, menuDropdownOpen: true, menuDropdownIndex: 0 };
        }
        if (state.focusZone === 'filters') {
          const genre = GAME_GENRES[state.filterCursorIndex] ?? 'All';
          return {
            ...launcherReducer(state, { type: 'SET_GENRE', genre, nowMs: action.nowMs }),
            focusZone: 'list',
          };
        }
        const game = getSelectedGame(state);
        if (!game) return flashStatus(state, 'No games match current filter', action.nowMs);
        return performLaunch(state, game, action.nowMs);
      }
      return state;
    }

    case 'KEY_ESC': {
      if (state.screen === 'boot') return { ...state, bootProgress: 1, screen: 'library' };
      if (state.screen === 'dos-prompt') return { ...state, screen: 'library' };
      if (state.screen === 'library') {
        if (state.menuDropdownOpen) {
          return { ...state, menuDropdownOpen: false };
        }
        if (state.focusZone !== 'list') {
          return { ...state, focusZone: 'list' };
        }
        if (state.searchQuery) {
          return clampListSelection(
            flashStatus({ ...state, searchQuery: '' }, 'Search cleared', action.nowMs)
          );
        }
        return { ...state, previousScreen: 'library', screen: 'exit', exitConfirmChoice: 'no' };
      }
      return { ...state, screen: 'library' };
    }

    case 'KEY_CHAR': {
      if (state.screen === 'boot') {
        return { ...state, bootProgress: 1, screen: 'library' };
      }
      if (state.screen === 'exit') {
        const lower = action.char.toLowerCase();
        if (lower === 'y') return { ...state, screen: 'dos-prompt' };
        if (lower === 'n') return { ...state, screen: 'library' };
        return state;
      }
      if (state.screen === 'search') {
        if (action.char.length === 1 && action.char >= ' ' && action.char <= '~') {
          return clampListSelection({
            ...state,
            searchQuery: (state.searchQuery + action.char).slice(0, 28),
            selectedGameIndex: 0,
            listScrollOffset: 0,
          });
        }
      }
      if (state.screen === 'library' && state.focusZone === 'list' && !state.menuDropdownOpen) {
        // Classic DOS type-to-jump first letter match inside game list
        const ch = action.char.toLowerCase();
        if (ch >= 'a' && ch <= 'z') {
          const list = getFilteredSortedGames(state);
          const matchIdx = list.findIndex(
            (g, i) => i > state.selectedGameIndex && g.title.toLowerCase().startsWith(ch)
          );
          const wrapIdx =
            matchIdx !== -1
              ? matchIdx
              : list.findIndex((g) => g.title.toLowerCase().startsWith(ch));
          if (wrapIdx !== -1) {
            return clampListSelection({ ...state, selectedGameIndex: wrapIdx });
          }
        }
      }
      return state;
    }

    case 'KEY_BACKSPACE': {
      if (state.screen === 'search' && state.searchQuery.length > 0) {
        return clampListSelection({
          ...state,
          searchQuery: state.searchQuery.slice(0, -1),
          selectedGameIndex: 0,
          listScrollOffset: 0,
        });
      }
      return state;
    }
  }
}

function cycleConfigRow(state: LauncherState, delta: number, nowMs: number): LauncherState {
  switch (state.configCursorIndex) {
    case 0: {
      const idx = LAUNCHER_THEMES.findIndex((t) => t.id === state.config.theme);
      const next = LAUNCHER_THEMES[(idx + delta + LAUNCHER_THEMES.length) % LAUNCHER_THEMES.length];
      return flashStatus(
        { ...state, config: { ...state.config, theme: next.id } },
        `Theme: ${next.label}`,
        nowMs
      );
    }
    case 1:
      return {
        ...state,
        config: { ...state.config, skipBoot: !state.config.skipBoot },
      };
    case 2:
      return {
        ...state,
        config: { ...state.config, showDescriptions: !state.config.showDescriptions },
      };
    case 3:
      return {
        ...state,
        config: { ...state.config, soundClickHints: !state.config.soundClickHints },
      };
    case 4:
      return launcherReducer(state, { type: 'RESET_STATS', nowMs });
    case 5:
      return {
        ...state,
        config: { ...state.config, testPatternActive: !state.config.testPatternActive },
      };
    default:
      return state;
  }
}
