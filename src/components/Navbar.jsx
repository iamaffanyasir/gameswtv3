export default function Navbar({ user, onLogout }) {
  return (
    <header className="navbar">
      <div className="navbar__brand">
        <div className="navbar__logo">GW</div>
        <div>
          <div className="navbar__title">GamesWT</div>
          <div className="navbar__subtitle">Interactive game storefront</div>
        </div>
      </div>

      <nav className="navbar__nav" aria-label="Primary">
        <a className="nav-link nav-link--active" href="#store">
          Store
        </a>
        {user ? (
          <a className="nav-link" href="#dashboard">
            Dashboard
          </a>
        ) : null}
      </nav>

      <div className="navbar__actions">
        {user ? (
          <>
            <div className="nav-user">{user.name}</div>
            <div className="nav-points">{Number(user.points || 0)} pts</div>
            <button
              className="nav-action nav-action--ghost"
              type="button"
              onClick={() => {
                if (onLogout) onLogout();
              }}
            >
              Logout
            </button>
          </>
        ) : (
          <>
            <a className="nav-action nav-action--ghost" href="#login">
              Login
            </a>
            <a className="nav-action nav-action--solid" href="#signup">
              Sign up
            </a>
          </>
        )}
      </div>
    </header>
  );
}