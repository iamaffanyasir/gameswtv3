import { useEffect, useState, useRef } from 'react';
import gsap from 'gsap';
import GameGrid from '../components/GameGrid';
import ConfigureGameModal from '../components/ConfigureGameModal';
import ConfigureMemoryPairModal from '../components/ConfigureMemoryPairModal';
import ConfigureWordHuntModal from '../components/ConfigureWordHuntModal';
import GameModal from '../components/GameModal';
import { games } from '../data/games';
import { getGameConfiguration, getUserSubscriptions } from '../lib/jsonDb';
import { buildGameLaunchUrl } from '../games/qa-game';
import { animateButtonClick, animateModalIn } from '../lib/uiAnimations';

export default function Dashboard({ user }) {
  const [selectedGame, setSelectedGame] = useState(null);
  const [subscribedGames, setSubscribedGames] = useState([]);
  const [modalMode, setModalMode] = useState(null); // 'configure' | 'preview' | null
  const dashboardRef = useRef(null);

  useEffect(() => {
    if (!user) return;
    const reload = () => {
      const subs = getUserSubscriptions(user.id || user.id === 0 ? user.id : null);
      const ids = subs.map((s) => s.gameId);
      setSubscribedGames(games.filter((g) => ids.includes(g.id)));
    };

    reload();
  }, [user]);

  const openConfigure = (game, e) => {
    if (e?.target) animateButtonClick(e.target);
    setSelectedGame(game);
    setModalMode('configure');
  };

  const launchGame = (game, e) => {
    if (e?.target) animateButtonClick(e.target);
    if (!user) {
      return;
    }

    const url = buildGameLaunchUrl({ userId: user.id, gameId: game.id });
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="dashboard-page">
      <section className="dashboard-hero">
        <div>
          <p className="eyebrow">Dashboard</p>
          <h1>Welcome back, {user.name}</h1>
          <div className="user-points">Points: {user.points ?? 0}</div>
          <p className="hero__copy">
            Open any game tile below to configure settings before you launch it for an event.
          </p>
        </div>
      </section>

      {subscribedGames.length > 0 ? (
        <section className="section">
          <div className="section__header">
            <div>
              <p className="eyebrow">Your games</p>
              <h2>Subscribed games</h2>
            </div>
            <p className="section__copy">Edit configuration or launch any game in a new window.</p>
          </div>

          <div className="dashboard-grid">
            {subscribedGames.map((game) => {
              const configuration = getGameConfiguration(user.id, game.id);

              return (
                <article className="dashboard-card" key={game.id}>
                  {game.thumbnail ? (
                    <img className="dashboard-card__img" src={game.thumbnail} alt={`${game.name} thumbnail`} />
                  ) : null}

                  <div className="dashboard-card__body">
                    <div className="game-card__top">
                      <span className="pill pill--soft">{game.genre}</span>
                      <span className="game-card__duration">{game.cost} pts</span>
                    </div>

                    <h3>{game.name}</h3>
                    <p>{game.description}</p>

                    <div className="dashboard-card__status">
                      {configuration ? 'Configuration saved' : 'Configuration not saved yet'}
                    </div>

                    <div className="dashboard-card__actions">
                      <button className="primary-btn" type="button" onClick={(e) => openConfigure(game, e)}>
                        Edit configuration
                      </button>
                      <button className="secondary-btn" type="button" onClick={(e) => launchGame(game, e)}>
                        Launch game
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ) : (
        <section className="section">
          <div className="section__header">
            <div>
              <p className="eyebrow">No subscriptions</p>
              <h2>You have no games subscribed</h2>
            </div>
            <p className="section__copy">Try subscribing to games below — points are deducted when you subscribe.</p>
          </div>

          <GameGrid
            games={games.slice(0, 4)}
            onSelect={(g) => { setSelectedGame(g); setModalMode('preview'); }}
            title="Suggested games"
            description="Popular games you might like — click to open details and subscribe."
          />
        </section>
      )}

      {modalMode === 'configure' && selectedGame?.engine === 'memory-pair' ? (
        <ConfigureMemoryPairModal
          game={selectedGame}
          user={user}
          savedConfiguration={selectedGame ? getGameConfiguration(user.id, selectedGame.id)?.configuration : null}
          onClose={() => {
            setSelectedGame(null);
            setModalMode(null);
          }}
          onLaunch={() => {
            if (selectedGame) {
              launchGame(selectedGame);
            }
          }}
          onSaved={() => {
            if (user) {
              const subs = getUserSubscriptions(user.id || user.id === 0 ? user.id : null);
              const ids = subs.map((s) => s.gameId);
              setSubscribedGames(games.filter((g) => ids.includes(g.id)));
            }
          }}
        />
      ) : null}

      {modalMode === 'configure' && selectedGame?.engine === 'word-hunt' ? (
        <ConfigureWordHuntModal
          game={selectedGame}
          user={user}
          savedConfiguration={selectedGame ? getGameConfiguration(user.id, selectedGame.id)?.configuration : null}
          onClose={() => {
            setSelectedGame(null);
            setModalMode(null);
          }}
          onLaunch={() => {
            if (selectedGame) {
              launchGame(selectedGame);
            }
          }}
          onSaved={() => {
            if (user) {
              const subs = getUserSubscriptions(user.id || user.id === 0 ? user.id : null);
              const ids = subs.map((s) => s.gameId);
              setSubscribedGames(games.filter((g) => ids.includes(g.id)));
            }
          }}
        />
      ) : null}

      {modalMode === 'configure' && selectedGame && selectedGame.engine !== 'memory-pair' && selectedGame.engine !== 'word-hunt' ? (
        <ConfigureGameModal
          game={selectedGame}
          user={user}
          savedConfiguration={selectedGame ? getGameConfiguration(user.id, selectedGame.id)?.configuration : null}
          onClose={() => {
            setSelectedGame(null);
            setModalMode(null);
          }}
          onLaunch={() => {
            if (selectedGame) {
              launchGame(selectedGame);
            }
          }}
          onSaved={() => {
            if (user) {
              const subs = getUserSubscriptions(user.id || user.id === 0 ? user.id : null);
              const ids = subs.map((s) => s.gameId);
              setSubscribedGames(games.filter((g) => ids.includes(g.id)));
            }
          }}
        />
      ) : null}

      {modalMode === 'preview' ? (
        <GameModal game={selectedGame} user={user} onClose={() => {
          setSelectedGame(null);
          setModalMode(null);
          // refresh subscribed games after potential subscribe action
          const subs = getUserSubscriptions(user.id || user.id === 0 ? user.id : null);
          const ids = subs.map((s) => s.gameId);
          setSubscribedGames(games.filter((g) => ids.includes(g.id)));
        }} />
      ) : null}
    </div>
  );
}