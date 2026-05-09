import { deriveQaGameEntryMode } from '../qa-game/defaultConfiguration';

export function createDefaultPuzzleSequenceConfiguration() {
  return {
    savePlayerData: false,
    playerDataSource: 'manualFill',
    entryMode: 'start',
    gridRows: 4,
    gridCols: 4,
    numberCount: 12,
    previewEnabled: true,
    previewDurationMs: 1200,
    scoringMode: 'time',
    leaderboard: false,
  };
}

export function derivePuzzleSequenceEntryMode(configuration) {
  return deriveQaGameEntryMode(configuration);
}
