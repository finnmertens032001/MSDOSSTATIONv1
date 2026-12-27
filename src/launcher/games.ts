import type {
  GameEntry,
  GameGenre,
  GameStatsRecord,
  LauncherConfig,
  LauncherThemeId,
  SortMode,
} from './types';

export const SOFTWARE_IDENTITY = {
  name: 'DiskDeck',
  version: '2.4',
  author: 'Alderbyte Software',
  copyright: 'Copyright (c) 1993-1995 Alderbyte Software',
  edition: 'Shareware Evaluation Copy',
  configFile: 'DISKDECK.CFG',
  rootDir: 'C:\\GAMES\\',
} as const;

export const GAME_GENRES: readonly GameGenre[] = [
  'All',
  'Action',
  'Adventure',
  'RPG',
  'Strategy',
  'Simulation',
  'Racing',
  'Puzzle',
  'Platformer',
  'Shooters',
];

export const GENRE_SHORT_LABELS: Record<GameGenre, string> = {
  All: 'All',
  Action: 'Act',
  Adventure: 'Adv',
  RPG: 'RPG',
  Strategy: 'Str',
  Simulation: 'Sim',
  Racing: 'Rac',
  Puzzle: 'Puz',
  Platformer: 'Plt',
  Shooters: 'Shm',
};

export const SORT_MODES: ReadonlyArray<{ id: SortMode; label: string }> = [
  { id: 'name-asc', label: 'Name Asc' },
  { id: 'name-desc', label: 'Name Desc' },
  { id: 'year-asc', label: 'Year Asc' },
  { id: 'year-desc', label: 'Year Desc' },
  { id: 'developer', label: 'Developer' },
  { id: 'recent', label: 'Recent' },
  { id: 'most-played', label: 'Most Played' },
];

export const LAUNCHER_THEMES: ReadonlyArray<{ id: LauncherThemeId; label: string }> = [
  { id: 'dos-blue', label: 'Classic DOS Blue' },
  { id: 'norton-cyan', label: 'Norton Cyan' },
  { id: 'amber-mono', label: 'Amber Phosphor' },
  { id: 'green-mono', label: 'Green P31 Mono' },
  { id: 'ega-dark', label: 'EGA Minimal Black' },
];

export const DEFAULT_LAUNCHER_CONFIG: LauncherConfig = {
  theme: 'dos-blue',
  skipBoot: false,
  showDescriptions: true,
  soundClickHints: true,
  testPatternActive: false,
};

/**
 * Game catalog — lists only real games added to DiskDeck.
 */
export const INITIAL_GAME_CATALOG: readonly GameEntry[] = [
  {
    id: 'ascii-aquarium',
    title: 'ASCII Aquarium',
    developer: 'Alderbyte Software',
    publisher: 'Alderbyte Software',
    year: 1994,
    genre: 'Simulation',
    description:
      'Interactive colored ASCII virtual aquarium with living fish, plants, feeding, cleaning, shop, and persistent real-time care.',
    executable: 'AQUARIUM.EXE',
    installDir: 'C:\\GAMES\\AQUARIUM',
    diskSizeKb: 640,
    launchTarget: 'builtin-aquarium',
    videoModes: ['CGA', 'EGA', 'VGA'],
    soundHardware: ['Sound Blaster', 'AdLib', 'PC Speaker'],
    inputDevices: ['Keyboard'],
    tags: ['aquarium', 'ascii', 'pet', 'sim'],
    playCount: 0,
    lastPlayed: null,
  },
  {
    id: 'mu-ascii',
    title: 'MU ASCII',
    developer: 'Alderbyte Software',
    publisher: 'Alderbyte Software',
    year: 1994,
    genre: 'RPG',
    description:
      'Persistent colored ASCII action RPG with 4 classes, 8 realms, set bonuses, jewel upgrades (+9), quests, vault, and multi-slot saves.',
    executable: 'MUASCII.EXE',
    installDir: 'C:\\GAMES\\MUASCII',
    diskSizeKb: 1280,
    launchTarget: 'builtin-mu-ascii',
    videoModes: ['EGA', 'VGA'],
    soundHardware: ['Sound Blaster', 'AdLib', 'PC Speaker'],
    inputDevices: ['Keyboard'],
    tags: ['mu', 'rpg', 'ascii', 'roguelike', 'dungeon'],
    playCount: 0,
    lastPlayed: null,
  },
];

const STATS_STORAGE_KEY = 'diskdeck-library-stats-v1';
const CONFIG_STORAGE_KEY = 'diskdeck-config-v1';

export function loadGameCatalogWithStats(): GameEntry[] {
  let saved: Record<string, GameStatsRecord> = {};
  try {
    const raw = window.localStorage.getItem(STATS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        saved = parsed as Record<string, GameStatsRecord>;
      }
    }
  } catch {
    // Ignore storage restrictions
  }

  return INITIAL_GAME_CATALOG.map((entry) => {
    const rec = saved[entry.id];
    if (!rec) return { ...entry };
    return {
      ...entry,
      playCount:
        typeof rec.playCount === 'number' && Number.isFinite(rec.playCount)
          ? Math.max(0, Math.round(rec.playCount))
          : entry.playCount,
      lastPlayed:
        typeof rec.lastPlayed === 'string' || rec.lastPlayed === null
          ? rec.lastPlayed
          : entry.lastPlayed,
    };
  });
}

export function saveGameStats(games: readonly GameEntry[]): void {
  try {
    const map: Record<string, GameStatsRecord> = {};
    for (const g of games) {
      map[g.id] = { playCount: g.playCount, lastPlayed: g.lastPlayed };
    }
    window.localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage restrictions
  }
}

export function loadLauncherConfig(): LauncherConfig {
  try {
    const raw = window.localStorage.getItem(CONFIG_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_LAUNCHER_CONFIG };
    const parsed = JSON.parse(raw) as Partial<LauncherConfig>;
    const validTheme = LAUNCHER_THEMES.some((t) => t.id === parsed.theme)
      ? (parsed.theme as LauncherThemeId)
      : DEFAULT_LAUNCHER_CONFIG.theme;
    return {
      theme: validTheme,
      skipBoot: Boolean(parsed.skipBoot),
      showDescriptions:
        typeof parsed.showDescriptions === 'boolean'
          ? parsed.showDescriptions
          : DEFAULT_LAUNCHER_CONFIG.showDescriptions,
      soundClickHints:
        typeof parsed.soundClickHints === 'boolean'
          ? parsed.soundClickHints
          : DEFAULT_LAUNCHER_CONFIG.soundClickHints,
      testPatternActive: false,
    };
  } catch {
    return { ...DEFAULT_LAUNCHER_CONFIG };
  }
}

export function saveLauncherConfig(config: LauncherConfig): void {
  try {
    window.localStorage.setItem(
      CONFIG_STORAGE_KEY,
      JSON.stringify({
        theme: config.theme,
        skipBoot: config.skipBoot,
        showDescriptions: config.showDescriptions,
        soundClickHints: config.soundClickHints,
      })
    );
  } catch {
    // Ignore storage restrictions
  }
}

export function formatDosDate(isoDate: string | null): string {
  if (!isoDate) return 'Never';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];
  const m = Number(parts[1]) - 1;
  const d = Number(parts[2]);
  if (!Number.isFinite(m) || m < 0 || m > 11 || !Number.isFinite(d)) {
    return isoDate;
  }
  return `${d} ${months[m]} ${parts[0]}`;
}
