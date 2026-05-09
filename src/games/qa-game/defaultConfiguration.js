export function createDefaultQaGameConfiguration() {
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
    requiredCorrectAnswers: 3,
    leaderboard: false,
    questions: [
      {
        id: 'q1',
        question: 'Which color is the sky on a clear day?',
        options: ['Blue', 'Green', 'Red', 'Yellow'],
        correctOptionIndex: 0,
      },
      {
        id: 'q2',
        question: 'How many sides does a triangle have?',
        options: ['2', '3', '4', '5'],
        correctOptionIndex: 1,
      },
      {
        id: 'q3',
        question: 'Which planet is known as the Red Planet?',
        options: ['Earth', 'Mars', 'Venus', 'Jupiter'],
        correctOptionIndex: 1,
      },
    ],
  };
}

export function deriveQaGameEntryMode(configuration) {
  if (!configuration?.savePlayerData) {
    return 'start';
  }

  if (configuration.playerDataSource === 'manualFill') {
    return 'manual';
  }

  if (configuration.playerDataSource === 'eventIntegration' || configuration.playerDataSource === 'ownApi') {
    return 'qr';
  }

  return 'start';
}
