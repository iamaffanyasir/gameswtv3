import seedDb from '../data/database.json';
import { games } from '../data/games';

const STORAGE_KEY = 'gameswt-json-db';

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function loadDb() {
  if (typeof window === 'undefined') {
    return {
      ...clone(seedDb),
      gameConfigurations: Array.isArray(seedDb.gameConfigurations) ? clone(seedDb.gameConfigurations) : [],
    };
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        ...clone(seedDb),
        ...parsed,
        gameConfigurations: Array.isArray(parsed.gameConfigurations) ? parsed.gameConfigurations : [],
      };
    }
  } catch {
    // Fall back to seed data.
  }

  return {
    ...clone(seedDb),
    gameConfigurations: Array.isArray(seedDb.gameConfigurations) ? clone(seedDb.gameConfigurations) : [],
  };
}

function saveDb(db) {
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  }

  return db;
}

function nextId(items) {
  return items.reduce((max, item) => Math.max(max, Number(item.id) || 0), 0) + 1;
}

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

export function getCurrentUser() {
  const db = loadDb();
  return db.users.find((user) => user.id === db.currentUserId) || null;
}

export function getUserSubscriptions(userId) {
  const db = loadDb();
  return db.subscriptions.filter((subscription) => subscription.userId === userId && subscription.active);
}

export function isGameSubscribed(userId, gameId) {
  return getUserSubscriptions(userId).some((subscription) => subscription.gameId === gameId);
}

export function registerUser({ name, email, password }) {
  const cleanedName = String(name || '').trim();
  const cleanedEmail = normalizeEmail(email);
  const cleanedPassword = String(password || '');

  if (!cleanedName || !cleanedEmail || !cleanedPassword) {
    return { ok: false, error: 'Missing name, email, or password.' };
  }

  const db = loadDb();
  if (db.users.some((user) => user.email === cleanedEmail)) {
    return { ok: false, error: 'Email already registered.' };
  }

  const user = {
    id: nextId(db.users),
    name: cleanedName,
    email: cleanedEmail,
    password: cleanedPassword,
    points: 1000,
    createdAt: new Date().toISOString(),
  };

  db.users.push(user);
  db.currentUserId = user.id;
  saveDb(db);

  return { ok: true, user: { id: user.id, name: user.name, email: user.email, points: user.points } };
}

export function loginUser({ email, password }) {
  const cleanedEmail = normalizeEmail(email);
  const cleanedPassword = String(password || '');

  if (!cleanedEmail || !cleanedPassword) {
    return { ok: false, error: 'Missing email or password.' };
  }

  const db = loadDb();
  const user = db.users.find((entry) => entry.email === cleanedEmail && entry.password === cleanedPassword);
  if (!user) {
    return { ok: false, error: 'Invalid credentials.' };
  }

  db.currentUserId = user.id;
  saveDb(db);

  return { ok: true, user: { id: user.id, name: user.name, email: user.email, points: user.points } };
}

export function logoutUser() {
  const db = loadDb();
  db.currentUserId = null;
  saveDb(db);
  return { ok: true };
}

export function subscribeToGame(userId, gameId) {
  if (!userId) {
    return { ok: false, error: 'Not authenticated.' };
  }

  const db = loadDb();
  const userExists = db.users.some((user) => user.id === userId);
  if (!userExists) {
    return { ok: false, error: 'User not found.' };
  }
  const already = db.subscriptions.some((subscription) => subscription.userId === userId && subscription.gameId === gameId && subscription.active);
  if (already) {
    return { ok: true, alreadySubscribed: true };
  }

  const game = games.find((g) => g.id === gameId);
  const cost = (game && Number(game.cost)) || 0;

  const user = db.users.find((u) => u.id === userId);
  user.points = Number(user.points || 0);

  if (cost > 0 && user.points < cost) {
    return { ok: false, error: 'Insufficient points.' };
  }

  // Deduct points
  if (cost > 0) {
    user.points = Math.max(0, user.points - cost);
  }

  const subscription = {
    id: nextId(db.subscriptions),
    userId,
    gameId,
    active: true,
    startedAt: new Date().toISOString(),
  };

  db.subscriptions.push(subscription);
  saveDb(db);
  return { ok: true, subscription, points: user.points };
}

export function getUserSubscribedGameIds(userId) {
  const db = loadDb();
  return db.subscriptions.filter((s) => s.userId === userId && s.active).map((s) => s.gameId);
}

export function getGameConfiguration(userId, gameId) {
  const db = loadDb();
  return (
    db.gameConfigurations.find((configuration) => configuration.userId === userId && configuration.gameId === gameId) || null
  );
}

export function saveGameConfiguration({ userId, gameId, configuration }) {
  if (!userId || !gameId || !configuration) {
    return { ok: false, error: 'Missing user, game, or configuration.' };
  }

  const db = loadDb();
  const nextConfiguration = {
    id: `${userId}-${gameId}`,
    userId,
    gameId,
    configuration,
    updatedAt: new Date().toISOString(),
  };

  const index = db.gameConfigurations.findIndex((entry) => entry.userId === userId && entry.gameId === gameId);
  if (index >= 0) {
    db.gameConfigurations[index] = nextConfiguration;
  } else {
    db.gameConfigurations.push(nextConfiguration);
  }

  saveDb(db);
  return { ok: true, gameConfiguration: nextConfiguration };
}