// =====================================================================
// Edge Middleware — passcode gate for the executive dashboard.
//
// Runs on every request except: /login (login page), /api/login (auth
// endpoint), and any path with a file extension (static assets like
// style.css, app.js, favicon.ico).
//
// Cookie format: griffin_exec_session=<timestamp_ms>.<hmac_sha256_hex>
//   - HMAC is over the timestamp string using DASHBOARD_AUTH_SECRET.
//   - Valid for 30 days from issued timestamp.
//
// Missing/invalid cookie:
//   - /api/* -> 401 JSON
//   - everything else -> 307 redirect to /login
// =====================================================================

// /api/research-acquisition-market is excluded so the Vercel cron job (1st
// of each month) can hit it without a session cookie. The endpoint protects
// itself via the CRON_SECRET env var (Bearer header or ?force= query) when
// configured.
export const config = {
  matcher: ['/((?!login$|api/login$|api/research-acquisition-market$|_next/|favicon\\.ico$|.*\\..*$).*)'],
};

const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

function parseCookies(header) {
  const out = {};
  if (!header) return out;
  for (const part of header.split(/;\s*/)) {
    const i = part.indexOf('=');
    if (i === -1) continue;
    const k = part.slice(0, i).trim();
    const v = part.slice(i + 1);
    if (k) out[k] = decodeURIComponent(v);
  }
  return out;
}

async function hmacHex(secret, message) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  const bytes = new Uint8Array(sig);
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

function constantTimeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function isValidSession(session, secret) {
  if (!session || !secret) return false;
  const dot = session.indexOf('.');
  if (dot < 1) return false;
  const tsStr = session.slice(0, dot);
  const sig = session.slice(dot + 1);
  const ts = parseInt(tsStr, 10);
  if (!Number.isFinite(ts)) return false;
  const age = Date.now() - ts;
  if (age < 0 || age > MAX_AGE_MS) return false;
  const expected = await hmacHex(secret, tsStr);
  return constantTimeEqual(expected, sig);
}

export default async function middleware(request) {
  const url = new URL(request.url);
  const cookies = parseCookies(request.headers.get('cookie'));
  const session = cookies['griffin_exec_session'];
  const secret = process.env.DASHBOARD_AUTH_SECRET;

  const ok = await isValidSession(session, secret);
  if (ok) return; // continue to origin

  if (url.pathname.startsWith('/api/')) {
    return new Response(JSON.stringify({ ok: false, error: 'unauthorized' }), {
      status: 401,
      headers: { 'content-type': 'application/json' },
    });
  }

  const loginUrl = new URL('/login', request.url);
  return Response.redirect(loginUrl, 307);
}
