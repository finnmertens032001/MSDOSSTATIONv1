import type { GameEntry, LaunchResult } from './types';

export interface GameLaunchAdapter {
  launch: (game: GameEntry, nowIso?: string) => LaunchResult;
}

/**
 * Default execution stub adapter.
 * Browser code cannot directly run native local MS-DOS executables; this cleanly
 * defines the integration boundary where future DOSBox/js-dos emulators or built-in
 * web experiences (ASCII dungeon, aquarium, 3D chess, etc.) plug in.
 */
export const defaultGameLaunchAdapter: GameLaunchAdapter = {
  launch(game: GameEntry, nowIso = new Date().toISOString()): LaunchResult {
    const exePath = `${game.installDir}\\${game.executable}`;
    if (game.launchTarget === 'builtin-aquarium') {
      return {
        gameId: game.id,
        status: 'placeholder-ready',
        timestampIso: nowIso,
        messageLines: [
          `Launching ${game.title}...`,
          `Entry point: ${exePath}`,
          `Video mode: ${game.videoModes.join(', ')}`,
          '',
          'Starting ASCII Aquarium simulation.',
        ],
      };
    }
    if (game.launchTarget === 'builtin-mu-ascii') {
      return {
        gameId: game.id,
        status: 'placeholder-ready',
        timestampIso: nowIso,
        messageLines: [
          `Launching ${game.title}...`,
          `Entry point: ${exePath}`,
          `Video mode: ${game.videoModes.join(', ')}`,
          '',
          'Entering MU ASCII realm.',
        ],
      };
    }
    if (game.launchTarget === 'builtin-planned') {
      return {
        gameId: game.id,
        status: 'placeholder-ready',
        timestampIso: nowIso,
        messageLines: [
          `Preparing module: ${game.title}`,
          `Entry point: ${exePath}`,
          `Video mode: ${game.videoModes.join(', ')}`,
          `Audio target: ${game.soundHardware.join(', ')}`,
          '',
          'Module slot reserved for next project phase.',
          'Game runtime is not yet installed in DiskDeck.',
        ],
      };
    }

    return {
      gameId: game.id,
      status: 'unsupported-native-exe',
      timestampIso: nowIso,
      messageLines: [
        `Command: ${exePath}`,
        `Video mode: ${game.videoModes.join(', ')}`,
        `Audio target: ${game.soundHardware.join(', ')}`,
        '',
        'Notice: Browser sandbox cannot execute native',
        'MS-DOS binaries directly. Connect a DOS emulator',
        'backend to defaultGameLaunchAdapter to run.',
      ],
    };
  },
};
