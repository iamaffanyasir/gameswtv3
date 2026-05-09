import { useEffect, useState } from 'react';
import { createDefaultMemoryPairConfiguration, deriveMemoryPairEntryMode } from '../games/memory-pair';
import { saveGameConfiguration } from '../lib/jsonDb';

function createInitialConfiguration(savedConfiguration) {
  const defaults = createDefaultMemoryPairConfiguration();
  const saved = savedConfiguration || {};
  const imagePairs = Array.isArray(saved.imagePairs) && saved.imagePairs.length ? saved.imagePairs : defaults.imagePairs;

  return {
    ...defaults,
    ...saved,
    imagePairs: imagePairs.map((entry, index) => ({
      id: entry.id || `memory-img-${index + 1}`,
      label: entry.label || `Card ${index + 1}`,
      imageDataUrl: entry.imageDataUrl || '',
    })),
  };
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function ConfigureMemoryPairModal({ game, user, savedConfiguration, onClose, onSaved, onLaunch }) {
  const [configuration, setConfiguration] = useState(() => createInitialConfiguration(savedConfiguration));
  const [status, setStatus] = useState('idle');
  const [currentStep, setCurrentStep] = useState(0);
  const [uploadingImages, setUploadingImages] = useState(false);

  useEffect(() => {
    setConfiguration(createInitialConfiguration(savedConfiguration));
    setStatus('idle');
    setCurrentStep(0);
    setUploadingImages(false);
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
      entryMode: deriveMemoryPairEntryMode({ ...current, playerDataSource: nextSource }),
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

  const handleImageUpload = async (event) => {
    const files = Array.from(event.target.files || []);
    if (!files.length) {
      return;
    }

    setUploadingImages(true);
    setStatus('idle');

    try {
      const uploadedEntries = await Promise.all(
        files.map(async (file, index) => ({
          id: `memory-upload-${Date.now()}-${index}`,
          label: file.name.replace(/\.[^/.]+$/, '') || `Uploaded ${index + 1}`,
          imageDataUrl: await fileToDataUrl(file),
        })),
      );

      updateConfiguration((current) => ({
        ...current,
        imagePairs: [...uploadedEntries, ...current.imagePairs],
      }));
    } catch {
      setStatus('Could not read one or more selected image files.');
    } finally {
      setUploadingImages(false);
      event.target.value = '';
    }
  };

  const removeImagePair = (id) => {
    updateConfiguration((current) => ({
      ...current,
      imagePairs: current.imagePairs.filter((entry) => entry.id !== id),
    }));
  };

  const steps = [
    { label: 'Player setup' },
    { label: 'Game rules' },
    { label: 'Card images' },
    { label: 'Review & save' },
  ];

  const pairCount = Math.max(2, Number(configuration.pairCount || 2));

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
      if (pairCount < 2 || pairCount > 12) {
        return 'Pair count must be between 2 and 12.';
      }

      if (Number(configuration.flipBackDelayMs || 0) < 250) {
        return 'Flip-back delay should be at least 250ms.';
      }

      return null;
    }

    if (stepIndex === 2) {
      if (!Array.isArray(configuration.imagePairs) || configuration.imagePairs.length < pairCount) {
        return `Upload at least ${pairCount} images to match the configured pair count.`;
      }

      const hasInvalidImage = configuration.imagePairs
        .slice(0, pairCount)
        .some((entry) => !entry.imageDataUrl || !String(entry.imageDataUrl).startsWith('data:image/'));

      return hasInvalidImage ? 'One or more selected images are invalid. Please re-upload.' : null;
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
        pairCount,
        entryMode: deriveMemoryPairEntryMode(configuration),
        imagePairs: configuration.imagePairs.slice(0, Math.max(pairCount, configuration.imagePairs.length)),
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
        aria-labelledby="configure-memory-title"
        onClick={(event) => event.stopPropagation()}
      >
        <button className="modal__close" type="button" onClick={onClose} aria-label="Close dialog">
          ×
        </button>

        {game.thumbnail ? <img className="modal__hero" src={game.thumbnail} alt={`${game.name} preview`} /> : null}

        <div className="modal__header">
          <span className="pill">Configure Memory Pair Challenge</span>
          <h3 id="configure-memory-title">{game.name}</h3>
          <p>Configure entry flow, board rules, and upload your own matching card images.</p>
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
                <div className="config-group__badge">Entry mode: {deriveMemoryPairEntryMode(configuration)}</div>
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
                        entryMode: deriveMemoryPairEntryMode(nextConfiguration),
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
                <span className="auth-helper">Keep player details with results for later review or reporting.</span>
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
                    <span className="auth-helper auth-helper--inline">Use this when players are registered through Eventegration.</span>
                  </button>

                  <button
                    className={`config-source-card ${configuration.playerDataSource === 'ownApi' ? 'config-source-card--active' : ''}`}
                    type="button"
                    onClick={() => updatePlayerDataSource('ownApi')}
                  >
                    <span className="config-source-card__title">Use own API</span>
                    <span className="config-source-card__meta">External API + endpoint + secret key</span>
                    <span className="auth-helper auth-helper--inline">Connect to your own data source for player lookup.</span>
                  </button>

                  <button
                    className={`config-source-card ${configuration.playerDataSource === 'manualFill' ? 'config-source-card--active' : ''}`}
                    type="button"
                    onClick={() => updatePlayerDataSource('manualFill')}
                  >
                    <span className="config-source-card__title">Manual fill</span>
                    <span className="config-source-card__meta">Player enters name and email on the tablet</span>
                    <span className="auth-helper auth-helper--inline">Good for event hosts who want quick manual entry.</span>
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
                  <h4 className="config-group__title">Board rules</h4>
                </div>
              </div>

              <div className="config-nested-grid">
                <label className="auth-label">
                  Pair count
                  <input
                    className="auth-input"
                    type="number"
                    min="2"
                    max="12"
                    value={configuration.pairCount}
                    onChange={(event) =>
                      updateConfiguration((current) => ({
                        ...current,
                        pairCount: Number(event.target.value || 2),
                      }))
                    }
                  />
                  <span className="auth-helper">How many matching pairs should appear on the board.</span>
                </label>

                <label className="auth-label">
                  Flip back delay (ms)
                  <input
                    className="auth-input"
                    type="number"
                    min="250"
                    step="50"
                    value={configuration.flipBackDelayMs}
                    onChange={(event) =>
                      updateConfiguration((current) => ({
                        ...current,
                        flipBackDelayMs: Number(event.target.value || 900),
                      }))
                    }
                  />
                  <span className="auth-helper">Time before an incorrect pair flips back over.</span>
                </label>

                <label className="auth-label">
                  Initial preview (seconds)
                  <input
                    className="auth-input"
                    type="number"
                    min="0"
                    max="20"
                    value={configuration.showPreviewSeconds}
                    onChange={(event) =>
                      updateConfiguration((current) => ({
                        ...current,
                        showPreviewSeconds: Number(event.target.value || 0),
                      }))
                    }
                  />
                  <span className="auth-helper">How long players can preview all cards before play begins.</span>
                </label>

                <label className="auth-label">
                  Mismatch penalty
                  <input
                    className="auth-input"
                    type="number"
                    min="0"
                    value={configuration.mismatchPenalty}
                    onChange={(event) =>
                      updateConfiguration((current) => ({
                        ...current,
                        mismatchPenalty: Number(event.target.value || 0),
                      }))
                    }
                  />
                  <span className="auth-helper">Points removed for each incorrect match attempt.</span>
                </label>
              </div>

              <label className="auth-label auth-label--checkbox">
                <span className="auth-helper">Show scores after the game so players can compare results.</span>
                <input
                  type="checkbox"
                  checked={configuration.leaderboard}
                  onChange={(event) => updateConfiguration((current) => ({ ...current, leaderboard: event.target.checked }))}
                />
                Enable leaderboard
              </label>
            </section>
          ) : null}

          {currentStep === 2 ? (
            <section className="config-group">
              <div className="section__header section__header--compact">
                <div>
                  <p className="eyebrow">Step 3</p>
                  <h4>Upload card images</h4>
                </div>
                <label className="secondary-btn memory-upload-btn">
                  {uploadingImages ? 'Uploading...' : 'Upload images'}
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleImageUpload}
                    disabled={uploadingImages}
                  />
                </label>
                <span className="auth-helper auth-helper--inline">Upload clear images for each pair; the first {pairCount} images are used to build the board.</span>
              </div>

              <div className="config-source-empty">
                Upload at least {pairCount} images. The first {pairCount} images are used to build the board pairs.
              </div>

              <div className="memory-image-grid">
                {configuration.imagePairs.map((entry) => (
                  <article className="memory-image-card" key={entry.id}>
                    <img src={entry.imageDataUrl} alt={entry.label} className="memory-image-card__img" />
                    <div className="memory-image-card__body">
                      <p>{entry.label}</p>
                      <button className="ghost-btn" type="button" onClick={() => removeImagePair(entry.id)}>
                        Remove
                      </button>
                    </div>
                  </article>
                ))}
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
                  <strong>{deriveMemoryPairEntryMode(configuration)}</strong>
                </div>
                <div className="config-review__card">
                  <p className="config-review__label">Pair count</p>
                  <strong>{pairCount}</strong>
                </div>
                <div className="config-review__card">
                  <p className="config-review__label">Flip delay</p>
                  <strong>{configuration.flipBackDelayMs} ms</strong>
                </div>
                <div className="config-review__card">
                  <p className="config-review__label">Uploaded images</p>
                  <strong>{configuration.imagePairs.length}</strong>
                </div>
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
