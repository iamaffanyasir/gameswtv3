import { useEffect, useMemo, useState, useRef } from 'react';
import gsap from 'gsap';
import { games } from '../../data/games';
import { getGameConfiguration } from '../../lib/jsonDb';
import { readGameLaunchSession } from '../qa-game/launchToken';
import { scaleIn, bounce, staggerIn, fadeIn, slideUp } from '../../lib/animations';
import {
  createDefaultPuzzleSequenceConfiguration,
  derivePuzzleSequenceEntryMode,
} from './defaultConfiguration';

const PLAYER_DATA_KEY = 'gameswt-puzzle-seq-player-data';

function readStoredPlayers() {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(PLAYER_DATA_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveStoredPlayer(record) {
  if (typeof window === 'undefined') return;
  try {
    const current = readStoredPlayers();
    current.push(record);
    window.localStorage.setItem(PLAYER_DATA_KEY, JSON.stringify(current));
  } catch {}
}

function shuffleArray(arr) {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildBoard(configuration) {
  const defaults = createDefaultPuzzleSequenceConfiguration();
  const rows = Math.max(2, Number(configuration?.gridRows ?? defaults.gridRows));
  const cols = Math.max(2, Number(configuration?.gridCols ?? defaults.gridCols));
  const maxCells = rows * cols;
  const count = Math.min(maxCells, Math.max(1, Number(configuration?.numberCount ?? defaults.numberCount)));

  // numbers 1..count placed randomly across grid
  const numbers = Array.from({ length: count }, (_, i) => i + 1);
  const positions = Array.from({ length: maxCells }, (_, i) => i);
  const shuffled = shuffleArray(positions).slice(0, count);

  const grid = Array.from({ length: rows }, () => Array.from({ length: cols }, () => null));
  const numberMap = {};
  shuffled.forEach((pos, idx) => {
    const r = Math.floor(pos / cols);
    const c = pos % cols;
    const num = numbers[idx];
    grid[r][c] = num;
    numberMap[num] = `${r}:${c}`;
  });

  return { grid, rows, cols, count, numberMap };
}

export default function PuzzleSequenceGameApp() {
  const [session, setSession] = useState(null);
  const [game, setGame] = useState(null);
  const [configuration, setConfiguration] = useState(null);
  const [phase, setPhase] = useState('loading');
  const [player, setPlayer] = useState({ name: '', email: '', qrCode: '', registrationCode: '' });
  const [boardData, setBoardData] = useState({ grid: [], rows: 0, cols: 0, count: 0 });
  const [expected, setExpected] = useState(1);
  const [found, setFound] = useState([]);
  const [startTime, setStartTime] = useState(null);
  const [result, setResult] = useState(null);

  const boardRef = useRef(null);
  const cellRefs = useRef({});
  const headerRef = useRef(null);
  const sidebarRef = useRef(null);

  useEffect(() => {
    const launchSession = readGameLaunchSession();
    if (!launchSession) {
      setPhase('error');
      return;
    }

    const nextGame = games.find((g) => g.id === launchSession.gameId) || null;
    const savedConfiguration = getGameConfiguration(launchSession.userId, launchSession.gameId);
    const nextConfiguration = {
      ...createDefaultPuzzleSequenceConfiguration(),
      ...(savedConfiguration?.configuration || {}),
    };

    setSession(launchSession);
    setGame(nextGame);
    setConfiguration(nextConfiguration);
    setPhase('entry');
  }, []);

  useEffect(() => {
    if (headerRef.current && phase === 'entry') {
      slideUp(headerRef.current, 0.6);
    }
  }, [phase]);

  const entryMode = derivePuzzleSequenceEntryMode(configuration || createDefaultPuzzleSequenceConfiguration());

  const startGame = () => {
    const next = buildBoard(configuration || createDefaultPuzzleSequenceConfiguration());
    setBoardData(next);
    setExpected(1);
    setFound([]);
    setStartTime(Date.now());
    setResult(null);
    setPhase('game');
  };

  // Animate board when game starts
  useEffect(() => {
    if (phase === 'game' && boardRef.current) {
      fadeIn(boardRef.current, 0.5);
      const cells = Array.from(boardRef.current.querySelectorAll('.puzzle-seq-cell'));
      if (cells.length) {
        staggerIn(cells, 0.4, 0.05);
      }
    }
  }, [phase, boardData.count]);

  // Animate when tile is found
  useEffect(() => {
    if (found.length > 0 && found[found.length - 1] > 0) {
      const lastFound = found[found.length - 1];
      const foundCell = document.querySelector(`[data-number="${lastFound}"]`);
      if (foundCell) {
        bounce(foundCell, 0.6);
      }
    }
  }, [found.length]);

  useEffect(() => {
    if (!boardData || !boardData.count) return;
    if (found.length >= boardData.count) {
      const durationSeconds = startTime ? Math.max(1, Math.floor((Date.now() - startTime) / 1000)) : 1;
      const pointsEarned = Math.max(5, boardData.count * 10 - durationSeconds);
      const nextResult = {
        won: true,
        itemsFound: found.length,
        totalItems: boardData.count,
        durationSeconds,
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
    }
  }, [found.length]);

  const handleTileClick = (r, c) => {
    if (phase !== 'game') return;
    const val = boardData.grid[r][c];
    if (!val) return;
    if (val === expected) {
      setFound((s) => [...s, val]);
      setExpected((k) => k + 1);
    } else {
      // wrong tile — optional: feedback
    }
  };

  const reset = () => {
    setPlayer({ name: '', email: '', qrCode: '', registrationCode: '' });
    setBoardData({ grid: [], rows: 0, cols: 0, count: 0 });
    setExpected(1);
    setFound([]);
    setStartTime(null);
    setResult(null);
    setPhase('entry');
  };

  if (phase === 'loading') return <div className="qa-game-shell">Loading game...</div>;
  if (phase === 'error') return <div className="qa-game-shell qa-game-shell--centered"><div className="qa-game-card"><h2>Unable to start Puzzle Sequence</h2></div></div>;

  return (
    <div className="qa-game-shell">
      <header ref={headerRef} className="qa-game-header" style={{ opacity: 0, y: 20 }}>
        <div>
          <p className="eyebrow">Puzzle Sequence Challenge</p>
          <h1>{game?.name || 'Puzzle Sequence Challenge'}</h1>
          <p>Tap tiles in numeric order as fast as you can.</p>
        </div>
        <div className="qa-game-header__meta">
          <span className="pill">Launch session</span>
          <span className="qa-game-header__session">User {session?.userId}</span>
        </div>
      </header>

      {phase === 'entry' ? (
        <section className="qa-game-card">
          <h2>Player entry</h2>
          <p>Entry mode: {entryMode}</p>
          {entryMode === 'manual' ? (
            <div className="qa-game-form">
              <label className="auth-label">Player name
                <input className="auth-input" value={player.name} onChange={(e) => setPlayer((c) => ({ ...c, name: e.target.value }))} />
              </label>
              <label className="auth-label">Email
                <input className="auth-input" value={player.email} onChange={(e) => setPlayer((c) => ({ ...c, email: e.target.value }))} />
              </label>
            </div>
          ) : null}
          <div className="modal__actions modal__Actions--stacked">
            <button className="primary-btn" type="button" onClick={startGame}>{entryMode === 'start' ? 'Start' : 'Continue to board'}</button>
          </div>
        </section>
      ) : null}

      {phase === 'game' ? (
        <section className="qa-game-card">
          <div className="qa-game-progress"><span>Next: {expected}/{boardData.count}</span><span>Found: {found.length}/{boardData.count}</span></div>
          <div className="word-hunt-layout">
            <div ref={boardRef} className="word-hunt-board puzzle-seq-board" style={{ '--word-hunt-cols': boardData.cols || 4, opacity: 0 }}>
              {boardData.grid.map((row, r) => (
                <div key={`r-${r}`} className="word-hunt-row">
                  {row.map((val, c) => (
                    <button
                      key={`c-${r}-${c}`}
                      data-number={val}
                      ref={(el) => { if (el) cellRefs.current[`${r}-${c}`] = el; }}
                      className={`word-hunt-cell puzzle-seq-cell ${found.includes(val) ? 'puzzle-seq-cell--found' : ''} ${val === expected ? 'puzzle-seq-cell--current' : ''}`}
                      onClick={() => handleTileClick(r, c)}
                    >
                      {val || ''}
                    </button>
                  ))}
                </div>
              ))}
            </div>

            <aside className="word-hunt-sidebar">
              <h3>Sequence</h3>
              <div className="word-hunt-word-list">
                {Array.from({ length: boardData.count }, (_, i) => i + 1).map((n) => (
                  <div key={n} className={`word-hunt-word ${found.includes(n) ? 'word-hunt-word--found' : ''}`}>{n}</div>
                ))}
              </div>
            </aside>
          </div>
        </section>
      ) : null}

      {phase === 'result' && result ? (
        <section className="qa-game-card qa-game-card--result">
          <p className="eyebrow">Game complete</p>
          <h2>Puzzle sequence complete</h2>
          <p>Found {result.itemsFound}/{result.totalItems} in {result.durationSeconds}s — Points: {result.pointsEarned}</p>
          <div className="qa-game-result__actions">
            <button className="primary-btn" type="button" onClick={reset}>Play again</button>
          </div>
        </section>
      ) : null}
    </div>
  );
}
