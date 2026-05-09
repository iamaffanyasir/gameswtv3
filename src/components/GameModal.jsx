import { useEffect, useState } from 'react';
import { isGameSubscribed, subscribeToGame } from '../lib/jsonDb';

export default function GameModal({ game, user, onClose }) {
  const [status, setStatus] = useState('idle');

  useEffect(() => {
    if (!game) return;
    if (user && isGameSubscribed(user.id, game.id)) {
      setStatus('subscribed');
      return;
    }
    setStatus('idle');
  }, [game, user]);

  if (!game) return null;

  const handleSubscribe = () => {
    if (!user) {
      window.location.hash = '#login';
      return;
    }

    const cost = Number(game.cost || 0);
    const userPoints = Number(user.points || 0);
    if (cost > 0 && userPoints < cost) {
      setStatus('insufficient');
      return;
    }

    const result = subscribeToGame(user.id, game.id);
    if (result.ok) {
      setStatus('subscribed');
      if (result.points !== undefined) user.points = result.points;
      return;
    }

    setStatus(result.error || 'error');
  };

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="game-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <button className="modal__close" type="button" onClick={onClose} aria-label="Close dialog">
          ×
        </button>

        {game.thumbnail && <img className="modal__hero" src={game.thumbnail} alt={`${game.name} preview`} />}

        <div className="modal__header">
          <span className="pill">{game.genre}</span>
          <h3 id="game-modal-title">{game.name}</h3>
          <p>{game.description}</p>
        </div>

        <div className="modal__stats">
          <div>
            <span>Duration</span>
            <strong>{game.duration}</strong>
          </div>
          <div>
            <span>Players</span>
            <strong>{game.players}</strong>
          </div>
        </div>

        <div className="modal__features">
          <h4>Highlights</h4>
          <ul>
            {game.features.map((feature) => (
              <li key={feature}>{feature}</li>
            ))}
          </ul>
        </div>

        <div className="modal__actions">
          <button
            className="primary-btn"
            type="button"
            onClick={handleSubscribe}
            disabled={status === 'subscribed' || (user && Number(user.points || 0) < Number(game.cost || 0))}
          >
            {status === 'subscribed' ? 'Subscribed' : `Subscribe (${game.cost || 0} pts)`}
          </button>

          {status && status !== 'idle' && status !== 'subscribed' ? (
            <div className="auth-feedback auth-feedback--error" style={{ marginTop: 8 }}>
              {status === 'insufficient' ? 'You do not have enough points to subscribe.' : String(status)}
            </div>
          ) : null}

          <button className="secondary-btn" type="button" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
