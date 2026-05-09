const SECRET = 'gameswt-qa-game-launch-v1';

function xorString(text, key) {
  let output = '';
  for (let index = 0; index < text.length; index += 1) {
    output += String.fromCharCode(text.charCodeAt(index) ^ key.charCodeAt(index % key.length));
  }
  return output;
}

function toBase64Url(text) {
  return btoa(unescape(encodeURIComponent(text))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(token) {
  const padded = token.replace(/-/g, '+').replace(/_/g, '/');
  const base64 = padded + '='.repeat((4 - (padded.length % 4)) % 4);
  return decodeURIComponent(escape(atob(base64)));
}

export function createLaunchToken(payload) {
  const raw = JSON.stringify({
    ...payload,
    issuedAt: new Date().toISOString(),
  });

  return toBase64Url(xorString(raw, SECRET));
}

export function decodeLaunchToken(token) {
  if (!token) {
    return null;
  }

  try {
    const raw = xorString(fromBase64Url(token), SECRET);
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function buildGameLaunchUrl({ userId, gameId }) {
  const token = createLaunchToken({
    scope: 'game-launch',
    userId,
    gameId,
  });

  const baseUrl = `${window.location.origin}${window.location.pathname}`;
  return `${baseUrl}?session=${encodeURIComponent(token)}#game`;
}

export function readGameLaunchSession() {
  const params = new URLSearchParams(window.location.search);
  return decodeLaunchToken(params.get('session'));
}

export function buildQaGameLaunchUrl({ userId, gameId }) {
  return buildGameLaunchUrl({ userId, gameId });
}

export function readQaGameLaunchSession() {
  return readGameLaunchSession();
}
