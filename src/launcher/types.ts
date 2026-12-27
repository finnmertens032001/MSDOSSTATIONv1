export type GameGenre =
  | 'All'
  | 'Action'
  | 'Adventure'
  | 'RPG'
  | 'Strategy'
  | 'Simulation'
  | 'Racing'
  | 'Puzzle'
  | 'Platformer'
  | 'Shooters';

export type VideoMode = 'CGA' | 'EGA' | 'VGA' | 'SVGA';
export type SoundDevice = 'Sound Blaster' | 'AdLib' | 'MT-32' | 'PC Speaker';
export type InputDevice = 'Keyboard' | 'Joystick' | 'Mouse';

export type SortMode =
  | 'name-asc'
  | 'name-desc'
  | 'year-asc'
  | 'year-desc'
  | 'developer'
  | 'recent'
  | 'most-played';

export type LauncherScreen =
  | 'boot'
  | 'library'
  | 'search'
  | 'categories'
  | 'sort'
  | 'help'
  | 'config'
  | 'about'
  | 'exit'
  | 'dos-prompt'
  | 'launch';

export type LibraryFocusZone = 'list' | 'filters' | 'menu' | 'info';

export type LauncherThemeId =
  | 'dos-blue'
  | 'norton-cyan'
  | 'amber-mono'
  | 'green-mono'
  | 'ega-dark';

export interface GameEntry {
  id: string;
  title: string;
  developer: string;
  publisher: string;
  year: number;
  genre: Exclude<GameGenre, 'All'>;
  description: string;
  executable: string;
  installDir: string;
  diskSizeKb: number;
  launchTarget: 'dos-emulator' | 'builtin-planned' | 'builtin-aquarium' | 'builtin-mu-ascii';
  videoModes: VideoMode[];
  soundHardware: SoundDevice[];
  inputDevices: InputDevice[];
  tags?: string[];
  playCount: number;
  lastPlayed: string | null; // ISO date string or null
}

export interface GameStatsRecord {
  playCount: number;
  lastPlayed: string | null;
}

export interface LauncherConfig {
  theme: LauncherThemeId;
  skipBoot: boolean;
  showDescriptions: boolean;
  soundClickHints: boolean;
  /** Optional hook to jump to Phase 1 CRT test pattern mode. */
  testPatternActive: boolean;
}

export interface LaunchResult {
  gameId: string;
  status: 'placeholder-ready' | 'unsupported-native-exe';
  messageLines: string[];
  timestampIso: string;
}

export interface LauncherState {
  screen: LauncherScreen;
  previousScreen: LauncherScreen;
  bootProgress: number; // 0..1
  bootStartMs: number;
  focusZone: LibraryFocusZone;
  menuIndex: number; // 0=File, 1=View, 2=Options, 3=Help
  menuDropdownOpen: boolean;
  menuDropdownIndex: number;
  selectedGenre: GameGenre;
  filterCursorIndex: number;
  sortMode: SortMode;
  sortCursorIndex: number;
  searchQuery: string;
  selectedGameIndex: number;
  listScrollOffset: number;
  categoryCursorIndex: number;
  configCursorIndex: number;
  exitConfirmChoice: 'yes' | 'no';
  statusMessage: string | null;
  statusMessageUntilMs: number;
  lastRefreshMs: number;
  games: GameEntry[];
  config: LauncherConfig;
  activeLaunch: LaunchResult | null;
  launchedGame: GameEntry | null;
}

export type LauncherAction =
  | { type: 'TICK_BOOT'; nowMs: number }
  | { type: 'SKIP_BOOT'; nowMs: number }
  | { type: 'KEY_UP'; nowMs: number }
  | { type: 'KEY_DOWN'; nowMs: number }
  | { type: 'KEY_LEFT'; nowMs: number }
  | { type: 'KEY_RIGHT'; nowMs: number }
  | { type: 'KEY_TAB'; shift?: boolean; nowMs: number }
  | { type: 'KEY_ENTER'; nowMs: number }
  | { type: 'KEY_ESC'; nowMs: number }
  | { type: 'KEY_CHAR'; char: string; nowMs: number }
  | { type: 'KEY_BACKSPACE'; nowMs: number }
  | { type: 'OPEN_SCREEN'; screen: LauncherScreen; nowMs: number }
  | { type: 'SET_GENRE'; genre: GameGenre; nowMs: number }
  | { type: 'SET_SORT'; sortMode: SortMode; nowMs: number }
  | { type: 'SET_SEARCH'; query: string; nowMs: number }
  | { type: 'REFRESH_LIBRARY'; nowMs: number }
  | { type: 'SET_CONFIG'; partial: Partial<LauncherConfig>; nowMs: number }
  | { type: 'SET_LAUNCH_RESULT'; game: GameEntry; result: LaunchResult; nowMs: number }
  | { type: 'RESET_STATS'; nowMs: number }
  | { type: 'CLEAR_STATUS' }
  | { type: 'SELECT_GAME_ID'; id: string; nowMs: number };
