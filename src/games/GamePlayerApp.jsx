import { games } from '../data/games';
import { MemoryPairGameApp } from './memory-pair';
import { WordHuntGameApp } from './word-hunt';
import { PuzzleSequenceGameApp } from './puzzle-sequence';
import { QaGameApp } from './qa-game';
import { readGameLaunchSession } from './qa-game/launchToken';

export default function GamePlayerApp() {
  const session = readGameLaunchSession();
  const game = session ? games.find((entry) => entry.id === session.gameId) : null;

  if (game?.engine === 'memory-pair') {
    return <MemoryPairGameApp />;
  }

  if (game?.engine === 'word-hunt') {
    return <WordHuntGameApp />;
  }

  if (game?.engine === 'puzzle-sequence') {
    return <PuzzleSequenceGameApp />;
  }

  return <QaGameApp />;
}
