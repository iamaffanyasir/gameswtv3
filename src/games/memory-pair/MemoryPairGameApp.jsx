import { useEffect, useMemo, useState, useRef } from 'react';
import gsap from 'gsap';
import { games } from '../../data/games';
import { getGameConfiguration } from '../../lib/jsonDb';
import { readGameLaunchSession } from '../qa-game/launchToken';
import { flipCard, slideUp, bounce, fadeIn, staggerIn } from '../../lib/animations';
import { createDefaultMemoryPairConfiguration, deriveMemoryPairEntryMode } from './defaultConfiguration';

const PLAYER_DATA_KEY = 'gameswt-memory-pair-player-data';

function readStoredPlayers() {
  if (typeof window === 'undefined') {
    return [];
  }

  try {
    const raw = window.localStorage.getItem(PLAYER_DATA_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveStoredPlayer(record) {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    const current = readStoredPlayers();
    current.push(record);
    window.localStorage.setItem(PLAYER_DATA_KEY, JSON.stringify(current));
  } catch {
    // Ignore localStorage failures for now.
  }
}

function shuffle(items) {
  const copied = [...items];
  for (let index = copied.length - 1; index > 0; index -= 1) {
    const next = Math.floor(Math.random() * (index + 1));
    const temp = copied[index];
    copied[index] = copied[next];
    copied[next] = temp;
  }
  return copied;
}

function buildBoard(configuration) {
  const defaults = createDefaultMemoryPairConfiguration();
  const pairCount = Math.max(2, Number(configuration?.pairCount || defaults.pairCount));
  const imagePairs = Array.isArray(configuration?.imagePairs) && configuration.imagePairs.length
    ? configuration.imagePairs
    : defaults.imagePairs;

  const selectedImages = imagePairs.slice(0, pairCount);
  const cardSet = selectedImages.flatMap((entry, index) => {
    const pairId = entry.id || `pair-${index + 1}`;
    return [
      {
        id: `${pairId}-a-${index}`,
        pairId,
        label: entry.label || `Pair ${index + 1}`,
        imageDataUrl: entry.imageDataUrl,
      },
      {
        id: `${pairId}-b-${index}`,
        pairId,
        label: entry.label || `Pair ${index + 1}`,
        imageDataUrl: entry.imageDataUrl,
      },
    ];
  });

  return shuffle(cardSet);
}

function getCardStatus(card, firstPick, secondPick, matchedPairs, revealAll) {
  if (revealAll) {
    return true;
  }

  if (matchedPairs.has(card.pairId)) {
    return true;
  }

  return firstPick?.id === card.id || secondPick?.id === card.id;
}

export default function MemoryPairGameApp() {
  const [session, setSession] = useState(null);
  const [game, setGame] = useState(null);
  const [configuration, setConfiguration] = useState(null);
  const [phase, setPhase] = useState('loading');
  const [error, setError] = useState('');
  const [player, setPlayer] = useState({ name: '', email: '', qrCode: '', registrationCode: '' });
  const [board, setBoard] = useState([]);
  const [firstPick, setFirstPick] = useState(null);
  const [secondPick, setSecondPick] = useState(null);
  const [matchedPairs, setMatchedPairs] = useState(() => new Set());
  const [moves, setMoves] = useState(0);
  const [previewActive, setPreviewActive] = useState(false);
  const [result, setResult] = useState(null);

  const boardRef = useRef(null);
  const headerRef = useRef(null);
  const cardRefs = useRef({});

  useEffect(() => {
    const launchSession = readGameLaunchSession();
    if (!launchSession) {
      setError('Missing or invalid game launch token.');
      setPhase('error');
      return;
    }

    const nextGame = games.find((entry) => entry.id === launchSession.gameId) || null;
    if (!nextGame) {
      setError('Game not found.');
      setPhase('error');
      return;
    }

    const savedConfiguration = getGameConfiguration(launchSession.userId, launchSession.gameId);
    const nextConfiguration = {
      ...createDefaultMemoryPairConfiguration(),
      ...(savedConfiguration?.configuration || {}),
    };

    setSession(launchSession);
    setGame(nextGame);
    setConfiguration(nextConfiguration);
    setBoard(buildBoard(nextConfiguration));
    setPhase('entry');
  }, []);

  const entryMode = deriveMemoryPairEntryMode(configuration || createDefaultMemoryPairConfiguration());
  const pairCount = Math.max(2, Number(configuration?.pairCount || 4));

  const matchedCount = matchedPairs.size;
  const completed = matchedCount >= pairCount;

  useEffect(() => {
    if (!configuration) {
      return;
    }

    if (phase !== 'game') {
      return;
    }

    const previewSeconds = Math.max(0, Number(configuration.showPreviewSeconds || 0));
    if (!previewSeconds) {
      setPreviewActive(false);
      return;
    }

    setPreviewActive(true);
    const timer = window.setTimeout(() => setPreviewActive(false), previewSeconds * 1000);
    return () => window.clearTimeout(timer);
  }, [configuration, phase]);

  // Animate header on entry phase
  useEffect(() => {
    if (headerRef.current && phase === 'entry') {
      slideUp(headerRef.current, 0.6);
    }
  }, [phase]);

  // Animate board when game starts
  useEffect(() => {
    if (phase === 'game' && boardRef.current) {
      fadeIn(boardRef.current, 0.5);
      const cards = Array.from(boardRef.current.querySelectorAll('.memory-card'));
      if (cards.length) {
        staggerIn(cards, 0.4, 0.04);
      }
    }
  }, [phase, board.length]);

  // Animate matched pairs
  useEffect(() => {
    if (matchedPairs.size > 0) {
      matchedPairs.forEach((pairId) => {
        const cards = document.querySelectorAll(`[data-pair-id="${pairId}"]`);
        cards.forEach((card) => {
          bounce(card, 0.6);
        });
      });
    }
  }, [matchedPairs.size]);

  useEffect(() => {
    if (!firstPick || !secondPick) {
      return;
    }

    if (firstPick.pairId === secondPick.pairId) {
      setMatchedPairs((current) => {
        const next = new Set(current);
        next.add(firstPick.pairId);
        return next;
      });
      setFirstPick(null);
      setSecondPick(null);
      return;
    }

    const delay = Math.max(250, Number(configuration?.flipBackDelayMs || 900));
    const timer = window.setTimeout(() => {
      setFirstPick(null);
      setSecondPick(null);
    }, delay);

    return () => window.clearTimeout(timer);
  }, [firstPick, secondPick, configuration]);

  useEffect(() => {
    if (!completed || phase !== 'game') {
      return;
    }

    const mismatchCount = Math.max(0, moves - pairCount);
    const penalty = mismatchCount * Math.max(0, Number(configuration?.mismatchPenalty || 0));
    const pointsEarned = Math.max(1, pairCount * 5 - penalty);

    const nextResult = {
      won: true,
      pairCount,
      moves,
      pointsEarned,
      finishedAt: new Date().toISOString(),
    };

    if (configuration?.savePlayerData) {
      saveStoredPlayer({
        userId: session?.userId,
        gameId: session?.gameId,
        gameName: game?.name,
        player,
        result: nextResult,
        configuration,
      });
    }

    setResult(nextResult);
    setPhase('result');
  }, [completed, configuration, game?.name, moves, pairCount, phase, player, session?.gameId, session?.userId]);

  const handleEntryContinue = () => {
    if (entryMode === 'manual' && (!player.name.trim() || !player.email.trim())) {
      return;
    }

    if (entryMode === 'qr' && !player.qrCode.trim() && !player.registrationCode.trim()) {
      return;
    }

    setBoard(buildBoard(configuration || createDefaultMemoryPairConfiguration()));
    setMatchedPairs(new Set());
    setFirstPick(null);
    setSecondPick(null);
    setMoves(0);
    setResult(null);
    setPhase('game');
  };

  const handleCardClick = (card) => {
    if (previewActive || secondPick) {
      return;
    }

    if (firstPick?.id === card.id) {
      return;
    }

    if (matchedPairs.has(card.pairId)) {
      return;
    }

    if (!firstPick) {
      setFirstPick(card);
      return;
    }

    setSecondPick(card);
    setMoves((current) => current + 1);
  };

  const resetForNextPlayer = () => {
    setPlayer({ name: '', email: '', qrCode: '', registrationCode: '' });
    setMatchedPairs(new Set());
    setFirstPick(null);
    setSecondPick(null);
    setMoves(0);
    setResult(null);
    setPhase('entry');
  };

  const boardColumns = Math.min(6, Math.max(2, Math.ceil(Math.sqrt(board.length || 4))));
  const boardStyle = {
    gridTemplateColumns: `repeat(${boardColumns}, minmax(0, 1fr))`,
  };

  if (phase === 'loading') {
    return <div className="qa-game-shell">Loading game...</div>;
  }

  if (phase === 'error') {
    return (
      <div className="qa-game-shell qa-game-shell--centered">
        <div className="qa-game-card">
          <p className="eyebrow">Launch error</p>
          <h1>Could not start Memory Pair Challenge</h1>
          <p>{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="qa-game-shell">
      <header ref={headerRef} className="qa-game-header" style={{ opacity: 0, y: 20 }}>
        <div>
          <p className="eyebrow">Memory Pair Challenge</p>
          <h1>{game?.name || 'Memory Pair Challenge'}</h1>
          <p>Match all {pairCount} pairs in as few moves as possible.</p>
        </div>
        <div className="qa-game-header__meta">
          <span className="pill">Launch session</span>
          <span className="qa-game-header__session">User {session?.userId}</span>
        </div>
      </header>

      {phase === 'entry' ? (
        <section className="qa-game-card">
          <h2>Player entry</h2>
          <p>
            Entry mode: {entryMode === 'qr' ? 'QR scan' : entryMode === 'manual' ? 'Manual name/email' : 'Start only'}
          </p>

          {entryMode === 'manual' ? (
            <div className="qa-game-form">
              <label className="auth-label">
                Player name
                <input
                  className="auth-input"
                  value={player.name}
                  onChange={(event) => setPlayer((current) => ({ ...current, name: event.target.value }))}
                  placeholder="Enter player name"
                />
              </label>
              <label className="auth-label">
                Email
                <input
                  className="auth-input"
                  type="email"
                  value={player.email}
                  onChange={(event) => setPlayer((current) => ({ ...current, email: event.target.value }))}
                  placeholder="Enter player email"
                />
              </label>
            </div>
          ) : null}

          {entryMode === 'qr' ? (
            <div className="qa-game-form">
              <div className="qa-game-qr">
                <strong>Scan QR to continue</strong>
                <p>Use registration QR or enter registration code below.</p>
              </div>
              <label className="auth-label">
                Registration code
                <input
                  className="auth-input"
                  value={player.registrationCode}
                  onChange={(event) => setPlayer((current) => ({ ...current, registrationCode: event.target.value }))}
                  placeholder="Scan or type code"
                />
              </label>
            </div>
          ) : null}

          <div className="modal__actions modal__actions--stacked">
            <button className="primary-btn" type="button" onClick={handleEntryContinue}>
              {entryMode === 'start' ? 'Start game' : 'Continue to board'}
            </button>
          </div>
        </section>
      ) : null}

      {phase === 'game' ? (
        <section className="qa-game-card">
          <div className="qa-game-progress">
            <span>Matched pairs: {matchedCount}/{pairCount}</span>
            <span>Moves: {moves}</span>
          </div>

          <div ref={boardRef} className="memory-board" style={{ ...boardStyle, opacity: 0 }}>
            {board.map((card) => {
              const revealed = getCardStatus(card, firstPick, secondPick, matchedPairs, previewActive);
              return (
                <button
                  key={card.id}
                  type="button"
                  data-pair-id={card.pairId}
                  className={`memory-card ${revealed ? 'memory-card--revealed' : ''}`}
                  onClick={() => handleCardClick(card)}
                  disabled={matchedPairs.has(card.pairId)}
                >
                  {revealed ? (
                    <img src={card.imageDataUrl} alt={card.label} className="memory-card__image" />
                  ) : (
                    <span className="memory-card__back">?</span>
                  )}
                </button>
              );
            })}
          </div>
        </section>
      ) : null}

      {phase === 'result' && result ? (
        <section className="qa-game-card qa-game-card--result">
          <p className="eyebrow">Game complete</p>
          <h2>All pairs matched</h2>
          <p>
            Moves: {result.moves} | Points earned: {result.pointsEarned}
          </p>

          <div className="qa-game-result__actions">
            <button className="primary-btn" type="button" onClick={resetForNextPlayer}>
              {entryMode === 'qr' ? 'Scan next player' : 'Play again'}
            </button>
          </div>
        </section>
      ) : null}
    </div>
  );
}
