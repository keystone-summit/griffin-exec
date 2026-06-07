// =====================================================================
// _pin-store.js — shared helpers for the 6-digit PIN.
//
// Storage: pin-state.json in this repo (bullet05887/griffin-exec-dashboard).
//   { "pin_hash": "<hex>", "updated_at": "<iso>", "rotated_count": <int> }
//
// Hash: HMAC-SHA256(DASHBOARD_AUTH_SECRET, "pin:" + pin), hex.
//   - Repo is public, so the plaintext PIN never goes near the file.
//   - HMAC key (DASHBOARD_AUTH_SECRET) stays in Vercel env vars only.
//
// Reads use the GitHub Contents API on every call so PIN rotations
// take effect immediately (no waiting for Vercel redeploy).
// =====================================================================

const crypto = require('crypto');

const REPO = 'bullet05887/griffin-exec-dashboard';
const FILE_PATH = 'pin-state.json';
const PIN_PATTERN = /^[0-9]{6}$/;

function isValidPinFormat(pin) {
  return typeof pin === 'string' && PIN_PATTERN.test(pin);
}

function hashPin(pin, secret) {
  return crypto.createHmac('sha256', secret).update('pin:' + pin).digest('hex');
}

function constantTimeEqualHex(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  if (a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8'));
  } catch {
    return false;
  }
}

async function fetchPinState(githubToken) {
  const url = `https://api.github.com/repos/${REPO}/contents/${FILE_PATH}`;
  const resp = await fetch(url, {
    headers: {
      'Authorization': `Bearer ${githubToken}`,
      'User-Agent': 'griffin-exec-dashboard',
      'Accept': 'application/vnd.github+json',
      // Bust GitHub's content caching across edge nodes
      'Cache-Control': 'no-cache',
    },
  });
  if (!resp.ok) {
    const err = new Error(`github_fetch_failed_${resp.status}`);
    err.status = resp.status;
    throw err;
  }
  const data = await resp.json();
  const decoded = Buffer.from(data.content || '', 'base64').toString('utf8');
  const state = JSON.parse(decoded);
  return { state, sha: data.sha };
}

async function writePinState(githubToken, newState, prevSha) {
  const url = `https://api.github.com/repos/${REPO}/contents/${FILE_PATH}`;
  const body = JSON.stringify({
    message: 'Rotate executive dashboard PIN',
    content: Buffer.from(JSON.stringify(newState, null, 2) + '\n', 'utf8').toString('base64'),
    sha: prevSha,
  });
  const resp = await fetch(url, {
    method: 'PUT',
    headers: {
      'Authorization': `Bearer ${githubToken}`,
      'User-Agent': 'griffin-exec-dashboard',
      'Accept': 'application/vnd.github+json',
      'Content-Type': 'application/json',
    },
    body,
  });
  if (!resp.ok) {
    const err = new Error(`github_write_failed_${resp.status}`);
    err.status = resp.status;
    throw err;
  }
  return true;
}

module.exports = {
  isValidPinFormat,
  hashPin,
  constantTimeEqualHex,
  fetchPinState,
  writePinState,
};
