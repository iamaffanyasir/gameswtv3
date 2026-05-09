import { useEffect, useMemo, useState } from 'react';
import { games } from '../../data/games';
import { getGameConfiguration } from '../../lib/jsonDb';
import { createDefaultQaGameConfiguration, deriveQaGameEntryMode } from './defaultConfiguration';
import { readQaGameLaunchSession } from './launchToken';

const PLAYER_DATA_KEY = 'gameswt-qa-player-data';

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

export default function QaGameApp() {
  const [session, setSession] = useState(null);
  const [game, setGame] = useState(null);
  const [configuration, setConfiguration] = useState(null);
  const [phase, setPhase] = useState('loading');
  const [error, setError] = useState('');
  const [player, setPlayer] = useState({ name: '', email: '', qrCode: '', registrationCode: '' });
  const [activeQuestionIndex, setActiveQuestionIndex] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [result, setResult] = useState(null);

  useEffect(() => {
    const launchSession = readQaGameLaunchSession();
    if (!launchSession || (launchSession.scope !== 'qa-game' && launchSession.scope !== 'game-launch')) {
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
    setSession(launchSession);
    setGame(nextGame);
    setConfiguration(savedConfiguration?.configuration || createDefaultQaGameConfiguration());
    setPhase('entry');
  }, []);

  const questions = useMemo(() => {
    return configuration?.questions?.length ? configuration.questions : createDefaultQaGameConfiguration().questions;
  }, [configuration]);

  const requiredCorrectAnswers = Number(configuration?.requiredCorrectAnswers || 1);
  const entryMode = deriveQaGameEntryMode(configuration || createDefaultQaGameConfiguration());

  const resetForNextPlayer = () => {
    setPlayer({ name: '', email: '', qrCode: '', registrationCode: '' });
    setActiveQuestionIndex(0);
    setCorrectCount(0);
    setResult(null);
    setPhase('entry');
  };

  const finalizeGame = (won, nextCorrectCount = correctCount) => {
    const nextResult = {
      won,
      pointsEarned: won ? 1 : 0,
      correctCount: nextCorrectCount,
      requiredCorrectAnswers,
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
  };

  const handleEntryContinue = () => {
    if (entryMode === 'manual' && (!player.name.trim() || !player.email.trim())) {
      return;
    }

    if (entryMode === 'qr' && !player.qrCode.trim() && !player.registrationCode.trim()) {
      return;
    }

    setActiveQuestionIndex(0);
    setCorrectCount(0);
    setPhase('game');
  };

  const handleAnswer = (optionIndex) => {
    const currentQuestion = questions[activeQuestionIndex];
    const isCorrect = Number(currentQuestion?.correctOptionIndex) === Number(optionIndex);
    const nextCorrectCount = correctCount + (isCorrect ? 1 : 0);
    const nextQuestionIndex = activeQuestionIndex + 1;

    if (nextCorrectCount >= requiredCorrectAnswers) {
      setCorrectCount(nextCorrectCount);
      finalizeGame(true, nextCorrectCount);
      return;
    }

    if (nextQuestionIndex >= questions.length) {
      setCorrectCount(nextCorrectCount);
      finalizeGame(false, nextCorrectCount);
      return;
    }

    setCorrectCount(nextCorrectCount);
    setActiveQuestionIndex(nextQuestionIndex);
  };

  if (phase === 'loading') {
    return <div className="qa-game-shell">Loading game...</div>;
  }

  if (phase === 'error') {
    return (
      <div className="qa-game-shell qa-game-shell--centered">
        <div className="qa-game-card">
          <p className="eyebrow">Launch error</p>
          <h1>Could not start Quiz Quest</h1>
          <p>{error}</p>
        </div>
      </div>
    );
  }

  const currentQuestion = questions[activeQuestionIndex];

  return (
    <div className="qa-game-shell">
      <header className="qa-game-header">
        <div>
          <p className="eyebrow">Quiz Quest</p>
          <h1>{game?.name || 'Quiz Quest'}</h1>
          <p>
            Answer at least {requiredCorrectAnswers} question{requiredCorrectAnswers === 1 ? '' : 's'} correctly to win.
          </p>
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

          {configuration?.savePlayerData ? (
            <div className="qa-game-summary">
              <strong>Player data mode</strong>
              {configuration.playerDataSource === 'eventIntegration' ? (
                <p>Event integration enabled. Event ID: {configuration.eventIntegration?.eventId || 'not set'}</p>
              ) : configuration.playerDataSource === 'ownApi' ? (
                <p>
                  External API: {configuration.ownApi?.externalApi || 'not set'} | Endpoint:{' '}
                  {configuration.ownApi?.endpoint || 'not set'}
                </p>
              ) : (
                <p>Manual fill is enabled. The player can enter details directly on the tablet.</p>
              )}
            </div>
          ) : null}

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
                <p>Use the registration QR or enter the registration code below if scanning is not available.</p>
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
              {entryMode === 'start' ? 'Start game' : 'Continue to questions'}
            </button>
          </div>
        </section>
      ) : null}

      {phase === 'game' && currentQuestion ? (
        <section className="qa-game-card">
          <div className="qa-game-progress">
            <span>
              Question {activeQuestionIndex + 1} of {questions.length}
            </span>
            <span>
              Correct answers: {correctCount}/{requiredCorrectAnswers}
            </span>
          </div>

          <h2>{currentQuestion.question}</h2>

          <div className="qa-game-options">
            {currentQuestion.options.map((option, index) => (
              <button key={option} className="qa-game-option" type="button" onClick={() => handleAnswer(index)}>
                {option}
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {phase === 'result' && result ? (
        <section className="qa-game-card qa-game-card--result">
          <p className="eyebrow">Game complete</p>
          <h2>{result.won ? 'You won the round' : 'No win this round'}</h2>
          <p>
            Correct answers: {result.correctCount} | Required to win: {result.requiredCorrectAnswers}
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
