import { useEffect, useState } from 'react';
import { createDefaultQaGameConfiguration, deriveQaGameEntryMode } from '../games/qa-game/defaultConfiguration';
import { saveGameConfiguration } from '../lib/jsonDb';

function createQuestion(id) {
  return {
    id,
    question: '',
    options: ['', '', '', ''],
    correctOptionIndex: 0,
  };
}

function createInitialConfiguration(game, savedConfiguration) {
  const defaultConfiguration = createDefaultQaGameConfiguration();
  const saved = savedConfiguration || {};
  const baseQuestions = saved.questions?.length ? saved.questions : defaultConfiguration.questions;

  return {
    ...defaultConfiguration,
    ...saved,
    questions: baseQuestions.map((question, index) => ({
      id: question.id || `${game?.id || 'game'}-${index + 1}`,
      question: question.question || '',
      options: Array.isArray(question.options) ? [...question.options, '', '', '', ''].slice(0, 4) : ['', '', '', ''],
      correctOptionIndex: Number.isInteger(question.correctOptionIndex) ? question.correctOptionIndex : 0,
    })),
  };
}

export default function ConfigureGameModal({ game, user, savedConfiguration, onClose, onSaved, onLaunch }) {
  const [configuration, setConfiguration] = useState(() => createInitialConfiguration(game, savedConfiguration));
  const [status, setStatus] = useState('idle');
  const [currentStep, setCurrentStep] = useState(0);

  useEffect(() => {
    if (!game) {
      return;
    }

    setConfiguration(createInitialConfiguration(game, savedConfiguration));
    setStatus('idle');
    setCurrentStep(0);
  }, [game, savedConfiguration]);

  if (!game) {
    return null;
  }

  const updateConfiguration = (updater) => {
    setConfiguration((current) => updater(current));
  };

  const updateQuestion = (index, updater) => {
    updateConfiguration((current) => ({
      ...current,
      questions: current.questions.map((question, questionIndex) => {
        if (questionIndex !== index) {
          return question;
        }

        return updater(question);
      }),
    }));
  };

  const updatePlayerDataSource = (nextSource) => {
    updateConfiguration((current) => ({
      ...current,
      playerDataSource: nextSource,
      entryMode: deriveQaGameEntryMode({ ...current, playerDataSource: nextSource }),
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

  const handleSave = (launchAfterSave = false) => {
    if (!user?.id) {
      setStatus('Please sign in again before saving.');
      return;
    }

    const result = saveGameConfiguration({
      userId: user.id,
      gameId: game.id,
      configuration: {
        ...configuration,
        entryMode: deriveQaGameEntryMode(configuration),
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

  const steps = [
    { label: 'Player setup' },
    { label: 'Game rules' },
    { label: 'Questions' },
    { label: 'Review & save' },
  ];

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
      return configuration.requiredCorrectAnswers >= 1 ? null : 'Required correct answers must be at least 1.';
    }

    if (stepIndex === 2) {
      if (!configuration.questions.length) {
        return 'Add at least one question before continuing.';
      }

      const hasInvalidQuestion = configuration.questions.some((question) => {
        if (!question.question.trim()) {
          return true;
        }

        if (!Array.isArray(question.options) || question.options.length !== 4) {
          return true;
        }

        if (question.options.some((option) => !option.trim())) {
          return true;
        }

        return question.correctOptionIndex < 0 || question.correctOptionIndex > 3;
      });

      return hasInvalidQuestion ? 'Each question must include text, 4 options, and a valid correct answer.' : null;
    }

    return null;
  };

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

  const stepIsComplete = (stepIndex) => !getStepValidationError(stepIndex);

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="modal modal--wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="configure-game-title"
        onClick={(event) => event.stopPropagation()}
      >
        <button className="modal__close" type="button" onClick={onClose} aria-label="Close dialog">
          ×
        </button>

        {game.thumbnail && <img className="modal__hero" src={game.thumbnail} alt={`${game.name} preview`} />}

        <div className="modal__header">
          <span className="pill">Configure Quiz Quest</span>
          <h3 id="configure-game-title">{game.name}</h3>
          <p>Configure player entry, question difficulty, and the quiz content before launch.</p>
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
                <div className="config-group__badge">Entry mode: {deriveQaGameEntryMode(configuration)}</div>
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
                        entryMode: deriveQaGameEntryMode(nextConfiguration),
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
                <span className="auth-helper">Store player identity during play so results can be tied to a user.</span>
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
                    <span className="auth-helper auth-helper--inline">Best for live events that already use Eventegration registration.</span>
                  </button>

                  <button
                    className={`config-source-card ${configuration.playerDataSource === 'ownApi' ? 'config-source-card--active' : ''}`}
                    type="button"
                    onClick={() => updatePlayerDataSource('ownApi')}
                  >
                    <span className="config-source-card__title">Use own API</span>
                    <span className="config-source-card__meta">External API + endpoint + secret key</span>
                    <span className="auth-helper auth-helper--inline">Use this when Quiz Quest should read players from your own backend.</span>
                  </button>

                  <button
                    className={`config-source-card ${configuration.playerDataSource === 'manualFill' ? 'config-source-card--active' : ''}`}
                    type="button"
                    onClick={() => updatePlayerDataSource('manualFill')}
                  >
                    <span className="config-source-card__title">Manual fill</span>
                    <span className="config-source-card__meta">Player enters name and email on the tablet</span>
                    <span className="auth-helper auth-helper--inline">Good for kiosk or offline sessions where the host types player details.</span>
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
                  <span className="auth-helper">Paste the event ID used by your registration system.</span>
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
                    <span className="auth-helper">Base URL of the service that returns player data.</span>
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
                    <span className="auth-helper">Relative path that receives the lookup request.</span>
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
                    <span className="auth-helper">Private key or token used to authorize the request.</span>
                  </label>
                </div>
              ) : null}

              {configuration.savePlayerData && configuration.playerDataSource === 'manualFill' ? (
                <div className="config-source-empty">
                  Manual fill is enabled. The player enters details directly before starting the game.
                </div>
              ) : null}
            </section>
          ) : null}

          {currentStep === 1 ? (
            <section className="config-group">
              <div className="config-group__header">
                <div>
                  <p className="config-group__eyebrow">Step 2</p>
                  <h4 className="config-group__title">Game rules</h4>
                </div>
              </div>

              <div className="config-grid">
                <label className="auth-label">
                  Questions required to win
                  <input
                    className="auth-input"
                    type="number"
                    min="1"
                    value={configuration.requiredCorrectAnswers}
                    onChange={(event) =>
                      updateConfiguration((current) => ({
                        ...current,
                        requiredCorrectAnswers: Number(event.target.value || 1),
                      }))
                    }
                  />
                  <span className="auth-helper">Set how many correct answers a player must submit to complete the game.</span>
                </label>

                <label className="auth-label auth-label--checkbox">
                  <input
                    type="checkbox"
                    checked={configuration.leaderboard}
                    onChange={(event) => updateConfiguration((current) => ({ ...current, leaderboard: event.target.checked }))}
                  />
                  Enable leaderboard
                  <span className="auth-helper">Show a leaderboard after the game ends for competitive play.</span>
                </label>
              </div>
            </section>
          ) : null}

          {currentStep === 2 ? (
            <div className="question-builder">
              <div className="section__header section__header--compact">
                <div>
                  <p className="eyebrow">Step 3</p>
                  <h4>Build the Quiz Quest set</h4>
                </div>
                <button
                  className="secondary-btn"
                  type="button"
                  onClick={() =>
                    updateConfiguration((current) => ({
                      ...current,
                      questions: [
                        createQuestion(`${game.id}-${current.questions.length + 1}`),
                        ...current.questions,
                      ],
                    }))
                  }
                >
                  Add question
                </button>
              </div>

              <div className="question-builder__list">
                {configuration.questions.map((question, index) => (
                  <article className="question-card" key={question.id || index}>
                    <div className="question-card__header">
                      <strong>Question {index + 1}</strong>
                      <button
                        className="ghost-btn"
                        type="button"
                        onClick={() =>
                          updateConfiguration((current) => ({
                            ...current,
                            questions: current.questions.filter((_, questionIndex) => questionIndex !== index),
                          }))
                        }
                        disabled={configuration.questions.length === 1}
                      >
                        Remove
                      </button>
                    </div>

                    <label className="auth-label">
                      Question text
                      <input
                        className="auth-input"
                        value={question.question}
                        onChange={(event) =>
                          updateQuestion(index, (currentQuestion) => ({ ...currentQuestion, question: event.target.value }))
                        }
                        placeholder="Enter question"
                      />
                      <span className="auth-helper">Write the question players will see during the round.</span>
                    </label>

                    <div className="question-card__options">
                      {question.options.map((option, optionIndex) => (
                        <label className="auth-label" key={`${question.id}-${optionIndex}`}>
                          Option {optionIndex + 1}
                          <input
                            className="auth-input"
                            value={option}
                            onChange={(event) =>
                              updateQuestion(index, (currentQuestion) => ({
                                ...currentQuestion,
                                options: currentQuestion.options.map((existingOption, existingIndex) =>
                                  existingIndex === optionIndex ? event.target.value : existingOption,
                                ),
                              }))
                            }
                            placeholder={`Option ${optionIndex + 1}`}
                          />
                          <span className="auth-helper">Provide a possible answer choice for this question.</span>
                        </label>
                      ))}
                    </div>

                    <label className="auth-label">
                      Correct answer
                      <select
                        className="auth-input"
                        value={question.correctOptionIndex}
                        onChange={(event) =>
                          updateQuestion(index, (currentQuestion) => ({
                            ...currentQuestion,
                            correctOptionIndex: Number(event.target.value),
                          }))
                        }
                      >
                        {question.options.map((option, optionIndex) => (
                          <option key={`${question.id}-correct-${optionIndex}`} value={optionIndex}>
                            Option {optionIndex + 1}
                          </option>
                        ))}
                      </select>
                      <span className="auth-helper">Choose which option is correct so scoring works properly.</span>
                    </label>
                  </article>
                ))}
              </div>
            </div>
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
                  <strong>{deriveQaGameEntryMode(configuration)}</strong>
                </div>
                <div className="config-review__card">
                  <p className="config-review__label">Save player data</p>
                  <strong>{configuration.savePlayerData ? 'Enabled' : 'Disabled'}</strong>
                </div>
                <div className="config-review__card">
                  <p className="config-review__label">Required correct answers</p>
                  <strong>{configuration.requiredCorrectAnswers}</strong>
                </div>
                <div className="config-review__card">
                  <p className="config-review__label">Leaderboard</p>
                  <strong>{configuration.leaderboard ? 'Enabled' : 'Disabled'}</strong>
                </div>
              </div>

              <div className="config-source-empty">
                Total questions configured: {configuration.questions.length}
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
