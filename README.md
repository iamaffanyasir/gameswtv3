# GamesWT

A React storefront for browsing games, viewing gameplay previews, and subscribing to a game.

The store now includes a dedicated Q&A game module under `src/games/qa-game/`. Subscribed users can configure the game from the dashboard and launch it in a separate window using an encoded session token.

## Current setup

This version uses a local JSON seed file plus browser `localStorage` as the temporary database. XAMPP/PHP is not required.

## Run

```bash
npm install
npm run dev
```

## Data storage

- Seed data: `src/data/database.json`
- Runtime persistence: browser `localStorage`

## Notes

- Signup, login, logout, and subscribe are handled entirely in the frontend for now.
- The old PHP/XAMPP backend files are no longer used by the app.
- Dashboard configuration for the Q&A game is stored in browser `localStorage`.
