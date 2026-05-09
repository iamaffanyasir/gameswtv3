export default function GameGrid({ games, onSelect, title, description }) {
  return (
    <section className="section" id="store" aria-labelledby="store-heading">
      <div className="section__header">
        <div>
          <p className="eyebrow">Game tiles</p>
          <h2 id="store-heading">{title || 'Browse games and open details'}</h2>
        </div>
        <p className="section__copy">
          {description || 'Click any tile to open a modal with the game summary, suggested duration, and key features.'}
        </p>
      </div>

      <div className="game-grid">
        {games.map((game) => (
              <button key={game.id} className="game-card" type="button" onClick={() => onSelect(game)}>
                {game.thumbnail && (
                  <img className="game-card__img" src={game.thumbnail} alt={`${game.name} thumbnail`} />
                )}

                {typeof game.cost === 'number' ? (
                  <div className="game-card__cost">{game.cost} pts</div>
                ) : null}

                <div className="game-card__top">
                  <span className="pill pill--soft">{game.genre}</span>
                  <span className="game-card__duration">{game.duration}</span>
                </div>
                <h3>{game.name}</h3>
                <p>{game.description}</p>
                <div className="game-card__meta">{game.players}</div>
              </button>
        ))}
      </div>
    </section>
  );
}