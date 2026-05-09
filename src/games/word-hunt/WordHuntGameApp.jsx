import { useEffect, useMemo, useState, useRef } from 'react';
import gsap from 'gsap';
import { games } from '../../data/games';
import { getGameConfiguration } from '../../lib/jsonDb';
import { readGameLaunchSession } from '../qa-game/launchToken';
import { fadeIn, slideUp, bounce, highlight, staggerIn } from '../../lib/animations';
import {
  createDefaultWordHuntConfiguration,
  deriveWordHuntEntryMode,
  normalizeWord,
} from './defaultConfiguration';

const PLAYER_DATA_KEY = 'gameswt-word-hunt-player-data';
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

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
    // Ignore localStorage failures.
  }
}

function randomLetter() {
  return LETTERS[Math.floor(Math.random() * LETTERS.length)];
}

function createEmptyGrid(rows, cols) {
  return Array.from({ length: rows }, () => Array.from({ length: cols }, () => null));
}

function canPlaceWord(grid, word, row, col, rowStep, colStep) {
  for (let index = 0; index < word.length; index += 1) {
    const nextRow = row + rowStep * index;
    const nextCol = col + colStep * index;

    if (nextRow < 0 || nextCol < 0 || nextRow >= grid.length || nextCol >= grid[0].length) {
      return false;
    }

    const existing = grid[nextRow][nextCol];
    if (existing && existing !== word[index]) {
      return false;
    }
  }

  return true;
}

function placeWord(grid, word, row, col, rowStep, colStep) {
  const positions = [];

  for (let index = 0; index < word.length; index += 1) {
    const nextRow = row + rowStep * index;
    const nextCol = col + colStep * index;
    grid[nextRow][nextCol] = word[index];
    positions.push(`${nextRow}:${nextCol}`);
  }

  return positions;
}

function buildWordHuntBoard(configuration) {
  const defaults = createDefaultWordHuntConfiguration();
  const rows = Math.min(16, Math.max(6, Number(configuration?.gridRows || defaults.gridRows)));
  const cols = Math.min(16, Math.max(6, Number(configuration?.gridCols || defaults.gridCols)));
  const diagonalAllowed = Boolean(configuration?.diagonalAllowed);

  const words = (Array.isArray(configuration?.wordList) ? configuration.wordList : defaults.wordList)
    .map(normalizeWord)
    .filter(Boolean)
    .filter((word) => word.length <= Math.max(rows, cols));

  const uniqueWords = Array.from(new Set(words)).slice(0, 12);
  const grid = createEmptyGrid(rows, cols);
  const placed = [];

  const directions = diagonalAllowed
    ? [
        [0, 1],
        [1, 0],
        [1, 1],
        [1, -1],
      ]
    : [
        [0, 1],
        [1, 0],
      ];

  uniqueWords
    .sort((left, right) => right.length - left.length)
    .forEach((word) => {
      let placedWord = false;
      for (let attempt = 0; attempt < 160 && !placedWord; attempt += 1) {
        const [rowStep, colStep] = directions[Math.floor(Math.random() * directions.length)];
        const startRow = Math.floor(Math.random() * rows);
        const startCol = Math.floor(Math.random() * cols);

        if (!canPlaceWord(grid, word, startRow, startCol, rowStep, colStep)) {
          continue;
        }

        const positions = placeWord(grid, word, startRow, startCol, rowStep, colStep);
        placed.push({ word, positions });
        placedWord = true;
      }
    });

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      if (!grid[row][col]) {
        grid[row][col] = randomLetter();
      }
    }
  }

  return {
    grid,
    placedWords: placed,
  };
}

export default function WordHuntGameApp() {
  const [session, setSession] = useState(null);
  const [game, setGame] = useState(null);
  const [configuration, setConfiguration] = useState(null);
  const [phase, setPhase] = useState('loading');
  const [error, setError] = useState('');
  const [player, setPlayer] = useState({ name: '', email: '', qrCode: '', registrationCode: '' });
  const [boardData, setBoardData] = useState({ grid: [], placedWords: [] });
  const [foundWords, setFoundWords] = useState([]);
  const [isSelecting, setIsSelecting] = useState(false);
  const [selectedPositions, setSelectedPositions] = useState([]); // array of "r:c"
  const [selectedDir, setSelectedDir] = useState(null); // {dr, dc}
  const [inputWord, setInputWord] = useState('');
  const [hintsLeft, setHintsLeft] = useState(0);
  const [hintWord, setHintWord] = useState('');
  const [startTime, setStartTime] = useState(null);
  const [result, setResult] = useState(null);

  const boardRef = useRef(null);
  const headerRef = useRef(null);
  const sidebarRef = useRef(null);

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
      ...createDefaultWordHuntConfiguration(),
      ...(savedConfiguration?.configuration || {}),
    };

    setSession(launchSession);
    setGame(nextGame);
    setConfiguration(nextConfiguration);
    setHintsLeft(Math.max(0, Number(nextConfiguration.hintsCount || 0)));
    setPhase('entry');
  }, []);

  const entryMode = deriveWordHuntEntryMode(configuration || createDefaultWordHuntConfiguration());

  const targetWords = useMemo(
    () => boardData.placedWords.map((entry) => entry.word),
    [boardData.placedWords],
  );

  const boardStyle = {
    '--word-hunt-cols': Math.max(1, boardData.grid[0]?.length || 10),
  };

  const completed = targetWords.length > 0 && foundWords.length >= targetWords.length;

  useEffect(() => {
    if (!completed || phase !== 'game') {
      return;
    }

    const durationSeconds = startTime ? Math.max(1, Math.floor((Date.now() - startTime) / 1000)) : 1;
    const scoringMode = configuration?.scoringMode || 'words';

    const pointsEarned = scoringMode === 'time'
      ? Math.max(5, targetWords.length * 15 - durationSeconds)
      : Math.max(5, foundWords.length * 10 - (Number(configuration?.hintsCount || 0) - hintsLeft) * 2);

    const nextResult = {
      won: true,
      wordsFound: foundWords.length,
      totalWords: targetWords.length,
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
  }, [completed, configuration, foundWords.length, game?.name, hintsLeft, phase, player, session?.gameId, session?.userId, startTime, targetWords.length]);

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
      const cells = Array.from(boardRef.current.querySelectorAll('.word-hunt-cell'));
      if (cells.length) {
        staggerIn(cells, 0.4, 0.03);
      }
    }
  }, [phase, boardData.grid.length]);

  // Highlight found words in sidebar
  useEffect(() => {
    if (foundWords.length > 0) {
      const lastFoundCell = sidebarRef.current?.querySelector('.word-hunt-word--found:last-child');
      if (lastFoundCell) {
        bounce(lastFoundCell, 0.6);
      }
    }
  }, [foundWords.length]);

  useEffect(() => {
    const onPointerUp = () => {
      if (isSelecting) {
        endSelection();
      }
    };

    window.addEventListener('pointerup', onPointerUp);
    return () => window.removeEventListener('pointerup', onPointerUp);
  }, [isSelecting, selectedPositions, boardData, foundWords]);

  function normalizeWordLocal(s) {
    return String(s || '').toUpperCase().replace(/[^A-Z]/g, '');
  }

  const startSelection = (r, c) => {
    setIsSelecting(true);
    const pos = `${r}:${c}`;
    setSelectedPositions([pos]);
    setSelectedDir(null);
  };

  const continueSelection = (r, c) => {
    if (!isSelecting) return;
    const pos = `${r}:${c}`;
    setSelectedPositions((current) => {
      if (current[current.length - 1] === pos) return current;

      // if first cell, just add
      if (current.length === 1) {
        // ensure adjacency
        const [pr, pc] = current[0].split(':').map(Number);
        const dr = r - pr;
        const dc = c - pc;
        if (Math.abs(dr) > 1 || Math.abs(dc) > 1 || (dr === 0 && dc === 0)) return current;
        setSelectedDir({ dr: Math.sign(dr), dc: Math.sign(dc) });
        return [...current, pos];
      }

      // enforce straight-line direction
      const [lr, lc] = current[current.length - 1].split(':').map(Number);
      const dr = r - lr;
      const dc = c - lc;
      const dir = selectedDir;
      if (!dir) return current; // safety

      if (Math.sign(dr) !== dir.dr || Math.sign(dc) !== dir.dc) {
        return current;
      }

      // expected next cell should be previous + dir
      const expectedR = lr + dir.dr;
      const expectedC = lc + dir.dc;
      if (expectedR !== r || expectedC !== c) {
        return current;
      }

      return [...current, pos];
    });
  };

  const endSelection = () => {
    if (!isSelecting) return;
    setIsSelecting(false);

    const word = selectedPositions
      .map((p) => {
        const [rr, cc] = p.split(':').map(Number);
        return (boardData.grid[rr] || [])[cc] || '';
      })
      .join('');

    const normalized = normalizeWordLocal(word);
    const reversed = normalizeWordLocal(word.split('').reverse().join(''));

    const target = boardData.placedWords.map((p) => p.word);
    if (normalized && (target.includes(normalized) || target.includes(reversed))) {
      const found = target.includes(normalized) ? normalized : reversed;
      if (!foundWords.includes(found)) {
        setFoundWords((current) => [...current, found]);
      }
    }

    setSelectedPositions([]);
    setSelectedDir(null);
  };

  const handleEntryContinue = () => {
    if (entryMode === 'manual' && (!player.name.trim() || !player.email.trim())) {
      return;
    }

    if (entryMode === 'qr' && !player.qrCode.trim() && !player.registrationCode.trim()) {
      return;
    }

    const nextBoardData = buildWordHuntBoard(configuration || createDefaultWordHuntConfiguration());
    setBoardData(nextBoardData);
    setFoundWords([]);
    setInputWord('');
    setHintWord('');
    setHintsLeft(Math.max(0, Number(configuration?.hintsCount || 0)));
    setStartTime(Date.now());
    setResult(null);
    setPhase('game');
  };

  const handleMarkWord = () => {
    const normalized = normalizeWord(inputWord);
    if (!normalized) {
      return;
    }

    if (!targetWords.includes(normalized)) {
      setInputWord('');
      return;
    }

    if (foundWords.includes(normalized)) {
      setInputWord('');
      return;
    }

    setFoundWords((current) => [...current, normalized]);
    setInputWord('');
  };

  const handleUseHint = () => {
    if (!configuration?.hintsEnabled || hintsLeft <= 0) {
      return;
    }

    const remaining = targetWords.filter((word) => !foundWords.includes(word));
    if (!remaining.length) {
      return;
    }

    const next = remaining[Math.floor(Math.random() * remaining.length)];
    setHintWord(`${next[0]}... (${next.length} letters)`);
    setHintsLeft((current) => Math.max(0, current - 1));
  };

  const resetForNextPlayer = () => {
    setPlayer({ name: '', email: '', qrCode: '', registrationCode: '' });
    setBoardData({ grid: [], placedWords: [] });
    setFoundWords([]);
    setInputWord('');
    setHintWord('');
    setStartTime(null);
    setResult(null);
    setPhase('entry');
  };

  if (phase === 'loading') {
    return <div className="qa-game-shell">Loading game...</div>;
  }

  if (phase === 'error') {
    return (
      <div className="qa-game-shell qa-game-shell--centered">
        <div className="qa-game-card">
          <p className="eyebrow">Launch error</p>
          <h1>Could not start Word Hunt Arena</h1>
          <p>{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="qa-game-shell">
      <header ref={headerRef} className="qa-game-header" style={{ opacity: 0, y: 20 }}>
        <div>
          <p className="eyebrow">Word Hunt Arena</p>
          <h1>{game?.name || 'Word Hunt Arena'}</h1>
          <p>Find every hidden word in the grid as fast as possible.</p>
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
            <span>Found: {foundWords.length}/{targetWords.length}</span>
            <span>Hints left: {configuration?.hintsEnabled ? hintsLeft : 0}</span>
          </div>

          <div className="word-hunt-layout">
            <div ref={boardRef} className="word-hunt-board" style={{ ...boardStyle, opacity: 0 }}>
              {boardData.grid.map((row, rowIndex) => (
                <div className="word-hunt-row" key={`row-${rowIndex}`}>
                  {row.map((letter, colIndex) => {
                    const posKey = `${rowIndex}:${colIndex}`;
                    const isSelected = selectedPositions.includes(posKey);
                    const cellFound = boardData.placedWords.some((entry) =>
                      entry.positions.includes(posKey) && foundWords.includes(entry.word),
                    );

                    return (
                      <span
                        className={`word-hunt-cell ${isSelected ? 'word-hunt-cell--selected' : ''} ${cellFound ? 'word-hunt-cell--found' : ''}`}
                        key={`cell-${rowIndex}-${colIndex}`}
                        onPointerDown={(e) => { e.preventDefault(); startSelection(rowIndex, colIndex); }}
                        onPointerEnter={() => continueSelection(rowIndex, colIndex)}
                      >
                        {letter}
                      </span>
                    );
                  })}
                </div>
              ))}
            </div>

            <aside ref={sidebarRef} className="word-hunt-sidebar">
              <h3>Target words</h3>
              <div className="word-hunt-word-list">
                {targetWords.map((word) => (
                  <div
                    key={word}
                    className={`word-hunt-word ${foundWords.includes(word) ? 'word-hunt-word--found' : ''}`}
                  >
                    {word}
                  </div>
                ))}
              </div>

              <label className="auth-label">
                Mark found word
                <input
                  className="auth-input"
                  value={inputWord}
                  onChange={(event) => setInputWord(event.target.value)}
                  placeholder="Type found word"
                />
              </label>

              <div className="word-hunt-actions">
                <button className="secondary-btn" type="button" onClick={handleMarkWord}>
                  Mark found
                </button>
                {configuration?.hintsEnabled ? (
                  <button className="ghost-btn" type="button" onClick={handleUseHint} disabled={hintsLeft <= 0}>
                    Use hint
                  </button>
                ) : null}
              </div>

              {hintWord ? <div className="config-source-empty">Hint: {hintWord}</div> : null}
            </aside>
          </div>
        </section>
      ) : null}

      {phase === 'result' && result ? (
        <section className="qa-game-card qa-game-card--result">
          <p className="eyebrow">Game complete</p>
          <h2>Word hunt complete</h2>
          <p>
            Found {result.wordsFound} words in {result.durationSeconds}s | Points earned: {result.pointsEarned}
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
