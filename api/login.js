// =====================================================================
// /api/login — 6-digit PIN -> session cookie.
//
// Accepts POST with `pin` in form-urlencoded or JSON body. On match,
// sets HttpOnly Secure SameSite=Lax cookie (`griffin_exec_session`)
// valid for 30 days. Form submissions get a 303 redirect; JSON callers
// get a JSON ok/error.
//
// PIN source: pin-state.json in the repo (read via GitHub Contents API).
// Hash: HMAC-SHA256(DASHBOARD_AUTH_SECRET, "pin:" + pin).
//
// Env vars:
//   DASHBOARD_AUTH_SECRET   HMAC key for PIN hashing AND session signing
//   GITHUB_TOKEN            read access to bullet05887/griffin-exec-dashboard
//   DASHBOARD_PASSCODE      legacy seed — only used if pin-state.json is missing
// =====================================================================

const crypto = require('crypto');
const {
  isValidPinFormat,
  hashPin,
  constantTimeEqualHex,
  fetchPinState,
} = require('./_pin-store.js');

const COOKIE_NAME = 'griffin_exec_session';
const MAX_AGE_SEC = 30 * 24 * 60 * 60;

function readRaw(req) {
  return new Promise((resolve) => {
    let data = '';
    req.on('data', (chunk) => { data += chunk; });
    req.on('end', () => resolve(data));
    req.on('error', () => resolve(''));
  });
}

async function extractPin(req) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    if (typeof req.body.pin === 'string') return req.body.pin;
    // Back-compat: tolerate the old field name from any cached login page.
    if (typeof req.body.passcode === 'string') return req.body.passcode;
  }
  let raw = '';
  if (typeof req.body === 'string') raw = req.body;
  else if (Buffer.isBuffer(req.body)) raw = req.body.toString('utf8');
  else raw = await readRaw(req);

  const ct = (req.headers['content-type'] || '').toLowerCase();
  if (ct.includes('application/json')) {
    try {
      const parsed = JSON.parse(raw || '{}');
      if (parsed && typeof parsed.pin === 'string') return parsed.pin;
      if (parsed && typeof parsed.passcode === 'string') return parsed.passcode;
      return '';
    } catch { return ''; }
  }
  if (ct.includes('application/x-www-form-urlencoded')) {
    const p = new URLSearchParams(raw);
    return p.get('pin') || p.get('passcode') || '';
  }
  try {
    const parsed = JSON.parse(raw || '{}');
    if (parsed && typeof parsed.pin === 'string') return parsed.pin;
    if (parsed && typeof parsed.passcode === 'string') return parsed.passcode;
  } catch { /* not json */ }
  const p = new URLSearchParams(raw);
  return p.get('pin') || p.get('passcode') || '';
}

function wantsJson(req, contentType) {
  const ct = (contentType || '').toLowerCase();
  if (ct.includes('application/json')) return true;
  const accept = (req.headers['accept'] || '').toLowerCase();
  return accept.includes('application/json');
}

async function expectedHash(secret, githubToken) {
  try {
    const { state } = await fetchPinState(githubToken);
    if (state && typeof state.pin_hash === 'string' && state.pin_hash.length === 64) {
      return state.pin_hash;
    }
  } catch (e) {
    // 404 = first-run fallback to seed env var. Other errors bubble.
    if (e && e.status !== 404) throw e;
  }
  const seed = process.env.DASHBOARD_PASSCODE;
  if (!seed) return null;
  return hashPin(seed, secret);
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.setHeader('Allow', 'POST');
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ ok: false, error: 'method_not_allowed' }));
    return;
  }

  const secret = process.env.DASHBOARD_AUTH_SECRET;
  const githubToken = process.env.GITHUB_TOKEN;
  if (!secret || !githubToken) {
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ ok: false, error: 'server_misconfigured' }));
    return;
  }

  const contentType = req.headers['content-type'] || '';
  const pin = await extractPin(req);
  const json = wantsJson(req, contentType);

  let match = false;
  if (isValidPinFormat(pin)) {
    let stored = null;
    try {
      stored = await expectedHash(secret, githubToken);
    } catch {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ ok: false, error: 'pin_store_unavailable' }));
      return;
    }
    if (stored) {
      const submitted = hashPin(pin, secret);
      match = constantTimeEqualHex(submitted, stored);
    }
  }

  if (!match) {
    if (json) {
      res.statusCode = 401;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ ok: false, error: 'invalid_pin' }));
    } else {
      res.statusCode = 303;
      res.setHeader('Location', '/login?error=1');
      res.end();
    }
    return;
  }

  const ts = String(Date.now());
  const sig = crypto.createHmac('sha256', secret).update(ts).digest('hex');
  const cookieValue = `${ts}.${sig}`;
  const cookie = `${COOKIE_NAME}=${cookieValue}; Path=/; Max-Age=${MAX_AGE_SEC}; HttpOnly; Secure; SameSite=Lax`;
  res.setHeader('Set-Cookie', cookie);

  if (json) {
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ ok: true }));
  } else {
    res.statusCode = 303;
    res.setHeader('Location', '/');
    res.end();
  }
};
