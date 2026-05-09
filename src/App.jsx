import { useEffect, useState } from 'react';
import Navbar from './components/Navbar';
import VideoCarousel from './components/VideoCarousel';
import GameGrid from './components/GameGrid';
import GameModal from './components/GameModal';
import Login from './pages/Login';
import Signup from './pages/Signup';
import Dashboard from './pages/Dashboard';
import GamePlayerApp from './games/GamePlayerApp';
import { games, previewVideos } from './data/games';
import { getCurrentUser, logoutUser } from './lib/jsonDb';

export default function App() {
  const [selectedGame, setSelectedGame] = useState(null);
  const [route, setRoute] = useState(window.location.hash || '#home');
  const [user, setUser] = useState(() => getCurrentUser());
  const routeName = route.split('?')[0];

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setSelectedGame(null);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const onHash = () => setRoute(window.location.hash || '#home');
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const handleAuth = (nextUser) => {
    setUser(nextUser);
    window.location.hash = '#store';
  };

  const handleLogout = () => {
    logoutUser();
    setUser(null);
    window.location.hash = '#home';
  };

  return (
    <div className="app-shell">
      {routeName === '#qa-game' || routeName === '#game' ? null : <Navbar user={user} onLogout={handleLogout} />}

      <main>
        {routeName === '#qa-game' || routeName === '#game' ? (
          <GamePlayerApp />
        ) : routeName === '#login' ? (
          <Login onLogin={handleAuth} />
        ) : routeName === '#signup' ? (
          <Signup onLogin={handleAuth} />
        ) : routeName === '#dashboard' && user ? (
          <Dashboard user={user} />
        ) : (
          <>
            <section className="hero" aria-labelledby="hero-title">
              <div className="hero__content">
                <p className="eyebrow">GamesWT store</p>
                <h1 id="hero-title">Pick games, preview gameplay, and open instant details.</h1>
                <p className="hero__copy">
                  A clean storefront homepage for event organizers to explore game previews, browse tiles,
                  and open a modal with more information before they buy.
                </p>
                <div className="hero__cta">
                  <a className="primary-btn" href="#store">
                    Enter Store
                  </a>
                  <a className="secondary-btn" href="#signup">
                    Create account
                  </a>
                </div>
              </div>

              <div className="hero__panel">
                <div className="hero__badge">Built for React</div>
                <p>Navbar component reused across pages, with video previews and interactive game cards.</p>
                <div className="hero__mini-grid">
                  <div>
                    <strong>06</strong>
                    <span>games</span>
                  </div>
                  <div>
                    <strong>03</strong>
                    <span>preview clips</span>
                  </div>
                  <div>
                    <strong>01</strong>
                    <span>modal flow</span>
                  </div>
                </div>
              </div>
            </section>

            <VideoCarousel items={previewVideos} />
            <GameGrid games={games} onSelect={setSelectedGame} />
          </>
        )}
      </main>

      <GameModal game={selectedGame} user={user} onClose={() => setSelectedGame(null)} />
    </div>
  );
}