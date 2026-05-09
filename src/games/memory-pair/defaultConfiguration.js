import { deriveQaGameEntryMode } from '../qa-game/defaultConfiguration';

function createPlaceholderImage(index) {
  const hue = (index * 47) % 360;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${hue} 88% 58%)"/><stop offset="1" stop-color="hsl(${(hue + 52) % 360} 88% 40%)"/></linearGradient></defs><rect width="400" height="400" fill="url(#g)"/><text x="50%" y="52%" dominant-baseline="middle" text-anchor="middle" fill="rgba(255,255,255,0.92)" font-size="86" font-family="Arial">${index}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function createDefaultMemoryPairConfiguration() {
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
    pairCount: 4,
    flipBackDelayMs: 900,
    showPreviewSeconds: 4,
    mismatchPenalty: 0,
    leaderboard: true,
    imagePairs: Array.from({ length: 6 }, (_, index) => ({
      id: `mem-${index + 1}`,
      label: `Card ${index + 1}`,
      imageDataUrl: createPlaceholderImage(index + 1),
    })),
  };
}

export function deriveMemoryPairEntryMode(configuration) {
  return deriveQaGameEntryMode(configuration);
}
