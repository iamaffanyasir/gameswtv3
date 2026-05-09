import { deriveQaGameEntryMode } from '../qa-game/defaultConfiguration';

export function createDefaultWordHuntConfiguration() {
  return {
    savePlayerData: false,
    playerDataSource: 'manualFill',
    eventIntegration: {
      enabled: false,
      eventId: '',
    },
    ownApi: {
      enabled: false,
      externalApi: '',
      endpoint: '',
      secretKey: '',
    },
    manualFill: {
      enabled: true,
    },
    entryMode: 'start',
    gridRows: 10,
    gridCols: 10,
    diagonalAllowed: true,
    hintsEnabled: true,
    hintsCount: 2,
    scoringMode: 'words',
    wordList: ['REACT', 'EVENT', 'PLAYER', 'SCORE', 'GAMES', 'STORE'],
    leaderboard: true,
  };
}

export function normalizeWord(value) {
  return String(value || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z]/g, '');
}

export function deriveWordHuntEntryMode(configuration) {
  return deriveQaGameEntryMode(configuration);
}
