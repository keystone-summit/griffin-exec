// =====================================================================
// /api/change-pin — self-service PIN rotation.
//
// POST { current_pin, new_pin, confirm_pin } (JSON or form-urlencoded).
// Auth: middleware already gates this route, so we trust the session
// cookie was valid. We still re-validate the current PIN as a second
// factor against the cookie (defense in depth).
//
// On success: writes new hash to pin-state.json via GitHub Contents API,
// clears the session cookie (forces re-login with the new PIN).
//
// Env vars:
//   DASHBOARD_AUTH_SECRET   HMAC key
//   GITHUB_TOKEN            write access to bullet05887/griffin-exec-dashboard
// =====================================================================

const {
  isValidPinFormat,
  hashPin,
  constantTimeEqualHex,
  fetchPinState,
  writePinState,
} = require('./_pin-store.js');

const COOKIE_NAME = 'griffin_exec_session';

function readRaw(req) {
  return new Promise((resolve) => {
    let data = '';
    req.on('data', (chunk) => { data += chunk; });
    req.on('end', () => resolve(data));
    req.on('error', () => resolve(''));
  });
}

async function extractFields(req) {
  const want = ['current_pin', 'new_pin', 'confirm_pin'];
  const out = { current_pin: '', new_pin: '', confirm_pin: '' };

  const assignFrom = (src) => {
    if (!src) return;
    for (const k of want) {
      if (typeof src[k] === 'string') out[k] = src[k];
    }
  };

  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    assignFrom(req.body);
    if (out.current_pin || out.new_pin || out.confirm_pin) return out;
  }

  let raw = '';
  if (typeof req.body === 'string') raw = req.body;
  else if (Buffer.isBuffer(req.body)) raw = req.body.toString('utf8');
  else raw = await readRaw(req);

  const ct = (req.headers['content-type'] || '').toLowerCase();
  if (ct.includes('application/json')) {
    try { assignFrom(JSON.parse(raw || '{}')); } catch { /* ignore */ }
    return out;
  }
  if (ct.includes('application/x-www-form-urlencoded')) {
    const p = new URLSearchParams(raw);
    for (const k of want) {
      const v = p.get(k);
      if (typeof v === 'string') out[k] = v;
    }
    return out;
  }
  try { assignFrom(JSON.parse(raw || '{}')); } catch { /* not json */ }
  return out;
}

function jsonResponse(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return jsonResponse(res, 405, { ok: false, error: 'method_not_allowed' });
  }

  const secret = process.env.DASHBOARD_AUTH_SECRET;
  const githubToken = process.env.GITHUB_TOKEN;
  if (!secret || !githubToken) {
    return jsonResponse(res, 500, { ok: false, error: 'server_misconfigured' });
  }

  const { current_pin, new_pin, confirm_pin } = await extractFields(req);

  if (!isValidPinFormat(current_pin)) {
    return jsonResponse(res, 400, { ok: false, error: 'invalid_current_pin_format' });
  }
  if (!isValidPinFormat(new_pin)) {
    return jsonResponse(res, 400, { ok: false, error: 'invalid_new_pin_format' });
  }
  if (new_pin !== confirm_pin) {
    return jsonResponse(res, 400, { ok: false, error: 'new_pin_mismatch' });
  }
  if (new_pin === current_pin) {
    return jsonResponse(res, 400, { ok: false, error: 'new_pin_same_as_current' });
  }

  let stateInfo;
  try {
    stateInfo = await fetchPinState(githubToken);
  } catch (e) {
    if (e && e.status === 404) {
      return jsonResponse(res, 500, { ok: false, error: 'pin_store_missing' });
    }
    return jsonResponse(res, 500, { ok: false, error: 'pin_store_unavailable' });
  }

  const submittedHash = hashPin(current_pin, secret);
  if (!constantTimeEqualHex(submittedHash, stateInfo.state.pin_hash || '')) {
    return jsonResponse(res, 401, { ok: false, error: 'current_pin_incorrect' });
  }

  const newHash = hashPin(new_pin, secret);
  const newState = {
    pin_hash: newHash,
    updated_at: new Date().toISOString(),
    rotated_count: (Number(stateInfo.state.rotated_count) || 0) + 1,
  };

  try {
    await writePinState(githubToken, newState, stateInfo.sha);
  } catch {
    return jsonResponse(res, 502, { ok: false, error: 'pin_store_write_failed' });
  }

  // Force re-login with the new PIN.
  res.setHeader('Set-Cookie', `${COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`);
  return jsonResponse(res, 200, { ok: true, rotated_count: newState.rotated_count });
};
