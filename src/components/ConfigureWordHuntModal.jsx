import { useEffect, useState } from 'react';
import { createDefaultWordHuntConfiguration, deriveWordHuntEntryMode, normalizeWord } from '../games/word-hunt';
import { saveGameConfiguration } from '../lib/jsonDb';

function createInitialConfiguration(savedConfiguration) {
  const defaults = createDefaultWordHuntConfiguration();
  const saved = savedConfiguration || {};

  return {
    ...defaults,
    ...saved,
    wordList: Array.isArray(saved.wordList) && saved.wordList.length ? saved.wordList : defaults.wordList,
  };
}

export default function ConfigureWordHuntModal({ game, user, savedConfiguration, onClose, onSaved, onLaunch }) {
  const [configuration, setConfiguration] = useState(() => createInitialConfiguration(savedConfiguration));
  const [status, setStatus] = useState('idle');
  const [currentStep, setCurrentStep] = useState(0);

  useEffect(() => {
    setConfiguration(createInitialConfiguration(savedConfiguration));
    setStatus('idle');
    setCurrentStep(0);
  }, [savedConfiguration]);

  if (!game) {
    return null;
  }

  const updateConfiguration = (updater) => {
    setConfiguration((current) => updater(current));
  };

  const updatePlayerDataSource = (nextSource) => {
    updateConfiguration((current) => ({
      ...current,
      playerDataSource: nextSource,
      entryMode: deriveWordHuntEntryMode({ ...current, playerDataSource: nextSource }),
      eventIntegration: {
        ...current.eventIntegration,
        enabled: nextSource === 'eventIntegration',
      },
      ownApi: {
        ...current.ownApi,
        enabled: nextSource === 'ownApi',
      },
      manualFill: {
        ...current.manualFill,
        enabled: nextSource === 'manualFill',
      },
    }));
  };

  const updateWord = (index, value) => {
    updateConfiguration((current) => ({
      ...current,
      wordList: current.wordList.map((word, wordIndex) => (wordIndex === index ? value : word)),
    }));
  };

  const addWord = () => {
    updateConfiguration((current) => ({
      ...current,
      wordList: ['', ...current.wordList],
    }));
  };

  const removeWord = (index) => {
    updateConfiguration((current) => ({
      ...current,
      wordList: current.wordList.filter((_, wordIndex) => wordIndex !== index),
    }));
  };

  const steps = [
    { label: 'Player setup' },
    { label: 'Grid settings' },
    { label: 'Word list' },
    { label: 'Review & save' },
  ];

  const rows = Math.min(16, Math.max(6, Number(configuration.gridRows || 10)));
  const cols = Math.min(16, Math.max(6, Number(configuration.gridCols || 10)));

  const normalizedWords = configuration.wordList
    .map(normalizeWord)
    .filter(Boolean)
    .filter((word, index, list) => list.indexOf(word) === index);

  const getStepValidationError = (stepIndex) => {
    if (stepIndex === 0) {
      if (!configuration.savePlayerData) {
        return null;
      }

      if (configuration.playerDataSource === 'eventIntegration') {
        return configuration.eventIntegration.eventId.trim() ? null : 'Event ID is required for Eventegration mode.';
      }

      if (configuration.playerDataSource === 'ownApi') {
        const hasExternalApi = configuration.ownApi.externalApi.trim();
        const hasEndpoint = configuration.ownApi.endpoint.trim();
        const hasSecretKey = configuration.ownApi.secretKey.trim();
        return hasExternalApi && hasEndpoint && hasSecretKey
          ? null
          : 'External API, endpoint, and secret key are required for own API mode.';
      }

      return null;
    }

    if (stepIndex === 1) {
      if (rows < 6 || rows > 16 || cols < 6 || cols > 16) {
        return 'Grid size must stay between 6 and 16.';
      }

      if (Number(configuration.hintsCount || 0) < 0 || Number(configuration.hintsCount || 0) > 8) {
        return 'Hints count must be between 0 and 8.';
      }

      return null;
    }

    if (stepIndex === 2) {
      if (normalizedWords.length < 4) {
        return 'Add at least 4 valid words.';
      }

      const longestWord = normalizedWords.reduce((max, word) => Math.max(max, word.length), 0);
      if (longestWord > Math.max(rows, cols)) {
        return `Longest word must be ${Math.max(rows, cols)} letters or fewer for this grid size.`;
      }

      return null;
    }

    return null;
  };

  const stepIsComplete = (stepIndex) => !getStepValidationError(stepIndex);

  const goToPreviousStep = () => {
    setStatus('idle');
    setCurrentStep((step) => Math.max(0, step - 1));
  };

  const goToNextStep = () => {
    const validationError = getStepValidationError(currentStep);
    if (validationError) {
      setStatus(validationError);
      return;
    }

    setStatus('idle');
    setCurrentStep((step) => Math.min(steps.length - 1, step + 1));
  };

  const handleSave = (launchAfterSave = false) => {
    if (!user?.id) {
      setStatus('Please sign in again before saving.');
      return;
    }

    const reviewValidationError = getStepValidationError(0) || getStepValidationError(1) || getStepValidationError(2);
    if (reviewValidationError) {
      setStatus(reviewValidationError);
      return;
    }

    const result = saveGameConfiguration({
      userId: user.id,
      gameId: game.id,
      configuration: {
        ...configuration,
        gridRows: rows,
        gridCols: cols,
        hintsCount: Math.max(0, Number(configuration.hintsCount || 0)),
        wordList: normalizedWords,
        entryMode: deriveWordHuntEntryMode(configuration),
      },
    });

    if (!result.ok) {
      setStatus(result.error || 'Could not save configuration.');
      return;
    }

    setStatus('saved');
    if (onSaved) {
      onSaved(result.gameConfiguration);
    }

    if (launchAfterSave && onLaunch) {
      onLaunch(result.gameConfiguration);
      onClose();
      return;
    }

    onClose();
  };

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="modal modal--wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="configure-word-hunt-title"
        onClick={(event) => event.stopPropagation()}
      >
        <button className="modal__close" type="button" onClick={onClose} aria-label="Close dialog">
          ×
        </button>

        {game.thumbnail ? <img className="modal__hero" src={game.thumbnail} alt={`${game.name} preview`} /> : null}

        <div className="modal__header">
          <span className="pill">Configure Word Hunt Arena</span>
          <h3 id="configure-word-hunt-title">{game.name}</h3>
          <p>Configure player entry, grid difficulty, and the custom word list used in gameplay.</p>
        </div>

        <div className="config-wizard">
          <div className="config-stepper" aria-label="Configuration progress">
            {steps.map((step, stepIndex) => {
              const isActive = stepIndex === currentStep;
              const isComplete = stepIndex < currentStep && stepIsComplete(stepIndex);

              return (
                <div
                  key={step.label}
                  className={`config-stepper__item ${isActive ? 'config-stepper__item--active' : ''} ${isComplete ? 'config-stepper__item--complete' : ''}`}
                >
                  <span className="config-stepper__index">{stepIndex + 1}</span>
                  <span className="config-stepper__label">{step.label}</span>
                </div>
              );
            })}
          </div>

          {currentStep === 0 ? (
            <section className="config-group config-group--source">
              <div className="config-group__header">
                <div>
                  <p className="config-group__eyebrow">Step 1</p>
                  <h4 className="config-group__title">How players join the game</h4>
                </div>
                <div className="config-group__badge">Entry mode: {deriveWordHuntEntryMode(configuration)}</div>
              </div>

              <label className="auth-label auth-label--toggle">
                <input
                  type="checkbox"
                  checked={configuration.savePlayerData}
                  onChange={(event) =>
                    updateConfiguration((current) => {
                      const nextSavePlayerData = event.target.checked;
                      const nextConfiguration = {
                        ...current,
                        savePlayerData: nextSavePlayerData,
                        playerDataSource: nextSavePlayerData ? current.playerDataSource : 'manualFill',
                      };

                      return {
                        ...nextConfiguration,
                        entryMode: deriveWordHuntEntryMode(nextConfiguration),
                        eventIntegration: {
                          ...current.eventIntegration,
                          enabled: nextSavePlayerData && current.playerDataSource === 'eventIntegration',
                        },
                        ownApi: {
                          ...current.ownApi,
                          enabled: nextSavePlayerData && current.playerDataSource === 'ownApi',
                        },
                        manualFill: {
                          ...current.manualFill,
                          enabled: !nextSavePlayerData || current.playerDataSource === 'manualFill',
                        },
                      };
                    })
                  }
                />
                Save player data
                <span className="auth-helper">Store player details before the puzzle starts.</span>
              </label>

              {configuration.savePlayerData ? (
                <div className="config-source-list">
                  <button
                    className={`config-source-card ${configuration.playerDataSource === 'eventIntegration' ? 'config-source-card--active' : ''}`}
                    type="button"
                    onClick={() => updatePlayerDataSource('eventIntegration')}
                  >
                    <span className="config-source-card__title">Using Eventegration</span>
                    <span className="config-source-card__meta">QR-based registration lookup</span>
                    <span className="auth-helper auth-helper--inline">Recommended when players already check in through Eventegration.</span>
                  </button>

                  <button
                    className={`config-source-card ${configuration.playerDataSource === 'ownApi' ? 'config-source-card--active' : ''}`}
                    type="button"
                    onClick={() => updatePlayerDataSource('ownApi')}
                  >
                    <span className="config-source-card__title">Use own API</span>
                    <span className="config-source-card__meta">External API + endpoint + secret key</span>
                    <span className="auth-helper auth-helper--inline">Useful if your system stores player registration data elsewhere.</span>
                  </button>

                  <button
                    className={`config-source-card ${configuration.playerDataSource === 'manualFill' ? 'config-source-card--active' : ''}`}
                    type="button"
                    onClick={() => updatePlayerDataSource('manualFill')}
                  >
                    <span className="config-source-card__title">Manual fill</span>
                    <span className="config-source-card__meta">Player enters name and email on the tablet</span>
                    <span className="auth-helper auth-helper--inline">Fastest option for one-off kiosk sessions or demos.</span>
                  </button>
                </div>
              ) : (
                <div className="config-source-empty">
                  Player data capture is off, so the game starts immediately without a join step.
                </div>
              )}

              {configuration.savePlayerData && configuration.playerDataSource === 'eventIntegration' ? (
                <label className="auth-label config-source-field">
                  Event ID
                  <input
                    className="auth-input"
                    value={configuration.eventIntegration.eventId}
                    onChange={(event) =>
                      updateConfiguration((current) => ({
                        ...current,
                        eventIntegration: { ...current.eventIntegration, eventId: event.target.value, enabled: true },
                      }))
                    }
                    placeholder="Enter event ID"
                  />
                </label>
              ) : null}

              {configuration.savePlayerData && configuration.playerDataSource === 'ownApi' ? (
                <div className="config-nested-grid config-source-fields">
                  <label className="auth-label">
                    External API
                    <input
                      className="auth-input"
                      value={configuration.ownApi.externalApi}
                      onChange={(event) =>
                        updateConfiguration((current) => ({
                          ...current,
                          ownApi: { ...current.ownApi, externalApi: event.target.value, enabled: true },
                        }))
                      }
                      placeholder="https://api.example.com"
                    />
                  </label>
                  <label className="auth-label">
                    Endpoint
                    <input
                      className="auth-input"
                      value={configuration.ownApi.endpoint}
                      onChange={(event) =>
                        updateConfiguration((current) => ({
                          ...current,
                          ownApi: { ...current.ownApi, endpoint: event.target.value, enabled: true },
                        }))
                      }
                      placeholder="/player/lookup"
                    />
                  </label>
                  <label className="auth-label">
                    Secret key
                    <input
                      className="auth-input"
                      value={configuration.ownApi.secretKey}
                      onChange={(event) =>
                        updateConfiguration((current) => ({
                          ...current,
                          ownApi: { ...current.ownApi, secretKey: event.target.value, enabled: true },
                        }))
                      }
                      placeholder="Secret key"
                    />
                  </label>
                </div>
              ) : null}
            </section>
          ) : null}

          {currentStep === 1 ? (
            <section className="config-group">
              <div className="config-group__header">
                <div>
                  <p className="config-group__eyebrow">Step 2</p>
                  <h4 className="config-group__title">Grid settings</h4>
                </div>
              </div>

              <div className="config-nested-grid">
                <label className="auth-label">
                  Grid rows
                  <input
                    className="auth-input"
                    type="number"
                    min="6"
                    max="16"
                    value={configuration.gridRows}
                    onChange={(event) =>
                      updateConfiguration((current) => ({
                        ...current,
                        gridRows: Number(event.target.value || 10),
                      }))
                    }
                  />
                  <span className="auth-helper">How many letter rows the word search grid should use.</span>
                </label>

                <label className="auth-label">
                  Grid columns
                  <input
                    className="auth-input"
                    type="number"
                    min="6"
                    max="16"
                    value={configuration.gridCols}
                    onChange={(event) =>
                      updateConfiguration((current) => ({
                        ...current,
                        gridCols: Number(event.target.value || 10),
                      }))
                    }
                  />
                  <span className="auth-helper">How many columns the puzzle grid should use.</span>
                </label>

                <label className="auth-label">
                  Hints count
                  <input
                    className="auth-input"
                    type="number"
                    min="0"
                    max="8"
                    value={configuration.hintsCount}
                    onChange={(event) =>
                      updateConfiguration((current) => ({
                        ...current,
                        hintsCount: Number(event.target.value || 0),
                      }))
                    }
                  />
                  <span className="auth-helper">The number of hints a player can spend during the game.</span>
                </label>

                <label className="auth-label">
                  Scoring mode
                  <select
                    className="auth-input"
                    value={configuration.scoringMode}
                    onChange={(event) =>
                      updateConfiguration((current) => ({
                        ...current,
                        scoringMode: event.target.value,
                      }))
                    }
                  >
                    <option value="words">Words found</option>
                    <option value="time">Time-based</option>
                  </select>
                  <span className="auth-helper">Choose whether points favor speed or the number of words found.</span>
                </label>
              </div>

              <label className="auth-label auth-label--checkbox">
                <input
                  type="checkbox"
                  checked={configuration.diagonalAllowed}
                  onChange={(event) => updateConfiguration((current) => ({ ...current, diagonalAllowed: event.target.checked }))}
                />
                Allow diagonal words
                <span className="auth-helper">Let words appear and be found diagonally across the grid.</span>
              </label>

              <label className="auth-label auth-label--checkbox">
                <input
                  type="checkbox"
                  checked={configuration.hintsEnabled}
                  onChange={(event) => updateConfiguration((current) => ({ ...current, hintsEnabled: event.target.checked }))}
                />
                Enable hints
                <span className="auth-helper">Show optional hints to help players discover hidden words.</span>
              </label>

              <label className="auth-label auth-label--checkbox">
                <input
                  type="checkbox"
                  checked={configuration.leaderboard}
                  onChange={(event) => updateConfiguration((current) => ({ ...current, leaderboard: event.target.checked }))}
                />
                Enable leaderboard
                <span className="auth-helper">Show results after completion for event competitions.</span>
              </label>
            </section>
          ) : null}

          {currentStep === 2 ? (
            <section className="config-group">
              <div className="section__header section__header--compact">
                <div>
                  <p className="eyebrow">Step 3</p>
                  <h4>Word list</h4>
                </div>
                <button className="secondary-btn" type="button" onClick={addWord}>
                  Add word
                </button>
              </div>

              <div className="word-config-list">
                {configuration.wordList.map((word, index) => (
                  <article className="word-config-item" key={`word-${index}`}>
                    <label className="auth-label">
                      Word {index + 1}
                      <input
                        className="auth-input"
                        value={word}
                        onChange={(event) => updateWord(index, event.target.value)}
                        placeholder="Enter word"
                      />
                      <span className="auth-helper">Use a single word with only letters; spaces and symbols will be removed.</span>
                    </label>
                    <button
                      className="ghost-btn"
                      type="button"
                      onClick={() => removeWord(index)}
                      disabled={configuration.wordList.length === 1}
                    >
                      Remove
                    </button>
                  </article>
                ))}
              </div>

              <div className="config-source-empty">
                Valid words: {normalizedWords.length}. Words are normalized to A-Z and duplicate entries are removed.
              </div>
            </section>
          ) : null}

          {currentStep === 3 ? (
            <section className="config-group config-review">
              <div className="config-group__header">
                <div>
                  <p className="config-group__eyebrow">Step 4</p>
                  <h4 className="config-group__title">Review configuration</h4>
                </div>
              </div>

              <div className="config-review__grid">
                <div className="config-review__card">
                  <p className="config-review__label">Entry mode</p>
                  <strong>{deriveWordHuntEntryMode(configuration)}</strong>
                </div>
                <div className="config-review__card">
                  <p className="config-review__label">Grid size</p>
                  <strong>{rows} x {cols}</strong>
                </div>
                <div className="config-review__card">
                  <p className="config-review__label">Diagonal words</p>
                  <strong>{configuration.diagonalAllowed ? 'Enabled' : 'Disabled'}</strong>
                </div>
                <div className="config-review__card">
                  <p className="config-review__label">Scoring mode</p>
                  <strong>{configuration.scoringMode === 'time' ? 'Time-based' : 'Words found'}</strong>
                </div>
              </div>

              <div className="config-source-empty">
                {normalizedWords.length} configured words will be used in the puzzle.
              </div>
            </section>
          ) : null}
        </div>

        {status !== 'idle' ? <div className="auth-feedback auth-feedback--error">{status}</div> : null}

        {currentStep < steps.length - 1 ? (
          <div className="modal__actions modal__actions--wizard">
            <button className="ghost-btn" type="button" onClick={onClose}>
              Cancel
            </button>
            <div className="modal__actions-group">
              <button className="secondary-btn" type="button" onClick={goToPreviousStep} disabled={currentStep === 0}>
                Back
              </button>
              <button className="primary-btn" type="button" onClick={goToNextStep}>
                {currentStep === steps.length - 2 ? 'Review setup' : 'Next'}
              </button>
            </div>
          </div>
        ) : (
          <div className="modal__actions modal__actions--wizard">
            <button className="ghost-btn" type="button" onClick={onClose}>
              Cancel
            </button>
            <div className="modal__actions-group">
              <button className="secondary-btn" type="button" onClick={goToPreviousStep}>
                Back
              </button>
              <button className="secondary-btn" type="button" onClick={() => handleSave(false)}>
                Save configuration
              </button>
              <button className="primary-btn" type="button" onClick={() => handleSave(true)}>
                Save & launch game
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
