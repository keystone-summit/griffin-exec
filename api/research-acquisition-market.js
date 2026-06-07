// =====================================================================
// /api/research-acquisition-market
//
// Monthly Claude-driven M&A research call. Triggered by Vercel cron on
// the 1st of each month at 9am ET (13:00 UTC) — also manually callable
// to seed initial data or force a refresh.
//
// Flow:
//   1. POST to Anthropic /v1/messages with an M&A-analyst system prompt
//   2. Parse JSON response (multiples, brand_signal_score, strategic_notes)
//   3. Write to Vercel KV at key `acquisition_research_<YYYY-MM>`
//   4. Also write to `acquisition_research_latest` for fast fetch
//
// Env vars:
//   ANTHROPIC_API_KEY     required
//   KV_REST_API_URL       Vercel KV REST endpoint
//   KV_REST_API_TOKEN     Vercel KV REST token
//   CRON_SECRET           optional — if set, validated against Authorization
//                         header (Vercel cron sends `Bearer <CRON_SECRET>`)
//
// Returns JSON: { ok, ym, stored, research: {...} } on success.
// =====================================================================

const ANTHROPIC_MODEL = 'claude-opus-4-7'; // override via ANTHROPIC_MODEL env var if needed
const SYSTEM_PROMPT = `You are a senior M&A analyst specializing in K-12 EdTech acquisitions. Your job is to analyze the current edtech acquisition market — multiples, recent deals, comparable companies — and produce a JSON report for the Griffin Hall Executive Dashboard.

Research these specific areas via your latest knowledge:
1. Recent edtech M&A activity (Outschool, ClassWallet, KaiPod, Synthesis, Lovevery, Khan, Brilliant, Curious, MasterClass, etc.) — last 6 months
2. Current acquisition multiples for kids-education subscription products (typical range 3-8x ARR)
3. Comparable companies in classical / premium-niche education
4. Industry growth trends (classical homeschool is growing 12-15%/yr)
5. Any signals about which acquirers are actively shopping right now

Return JSON only, no prose:
{
  "market_multiple_low": 3,
  "market_multiple_high": 8,
  "market_multiple_recommended": <number>,
  "classical_premium_pct": <number 10-30>,
  "brand_signal_score": <number 0-25, based on Griffin Hall's current state as described>,
  "strategic_notes": [
    "Note 1 - one sentence",
    "Note 2 - one sentence"
  ],
  "trending": "up|stable|down",
  "research_date": "<ISO date>"
}

Use your judgment. If you cannot find recent data, return conservative estimates and note uncertainty in strategic_notes.`;

const GRIFFIN_STATE = `Griffin Hall current state (for brand_signal_score calculation):
- Pre-launch (no public marketing yet)
- 30 lessons across 5 Halls live
- Sokrates AI Socratic tutor (rare in kids-edu)
- Classical positioning locked
- 1 user (E, founder's son)
- 0 testimonials, 0 podcast appearances, 0 dad-influencer reach yet
- Differentiated content quality (curated classical vs generic edtech)

Based on this pre-launch state, brand_signal_score should be low (likely 2-8 out of 25),
reflecting strong content/positioning but zero market signal yet.`;

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');

  // ---- Optional cron-secret gate ----
  if (process.env.CRON_SECRET) {
    const auth = req.headers && (req.headers.authorization || req.headers.Authorization);
    if (auth !== 'Bearer ' + process.env.CRON_SECRET) {
      // Allow manual ?force=<secret> for one-off triggers from the browser
      const qsForce = req.query && req.query.force;
      if (qsForce !== process.env.CRON_SECRET) {
        res.statusCode = 401;
        return res.end(JSON.stringify({ ok: false, error: 'unauthorized' }));
      }
    }
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    res.statusCode = 500;
    return res.end(JSON.stringify({ ok: false, error: 'ANTHROPIC_API_KEY not set' }));
  }

  // ---- Call Anthropic ----
  let research;
  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json'
      },
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL || ANTHROPIC_MODEL,
        max_tokens: 1500,
        system: SYSTEM_PROMPT,
        messages: [{ role: 'user', content: GRIFFIN_STATE }]
      })
    });

    if (!r.ok) {
      const errText = await r.text();
      res.statusCode = 502;
      return res.end(JSON.stringify({
        ok: false,
        error: 'Anthropic ' + r.status,
        body: errText.slice(0, 500)
      }));
    }

    const j = await r.json();
    const text = ((j.content || []).find(c => c.type === 'text') || {}).text || '';
    research = extractJson(text);
    if (!research || typeof research !== 'object') {
      res.statusCode = 502;
      return res.end(JSON.stringify({
        ok: false,
        error: 'Claude returned non-JSON',
        raw: text.slice(0, 500)
      }));
    }
    // Stamp/normalize fields
    research.research_date = research.research_date || new Date().toISOString().slice(0, 10);
    research.model = j.model || ANTHROPIC_MODEL;
    research.usage = j.usage || null;
  } catch (e) {
    res.statusCode = 502;
    return res.end(JSON.stringify({ ok: false, error: 'Anthropic fetch failed: ' + (e && e.message) }));
  }

  // ---- Store in Vercel KV ----
  const now = new Date();
  const ym = now.getUTCFullYear() + '-' + String(now.getUTCMonth() + 1).padStart(2, '0');
  const key = 'acquisition_research_' + ym;
  let stored = false, kvError = null;

  if (process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN) {
    try {
      // Store both the month-keyed entry and the "latest" pointer
      await kvSet(key, research);
      await kvSet('acquisition_research_latest', { ym, key, ...research });
      stored = true;
    } catch (e) {
      kvError = String(e && e.message || e);
    }
  } else {
    kvError = 'KV_REST_API_URL / KV_REST_API_TOKEN not set';
  }

  res.statusCode = 200;
  return res.end(JSON.stringify({ ok: true, ym, key, stored, kv_error: kvError, research }, null, 2));
};

// ---- helpers ----
function extractJson(text) {
  if (!text) return null;
  // Try direct parse first
  try { return JSON.parse(text); } catch (_) { /* fall through */ }
  // Strip ```json fences
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fence) {
    try { return JSON.parse(fence[1]); } catch (_) { /* fall through */ }
  }
  // Find first { ... last }
  const i = text.indexOf('{');
  const j = text.lastIndexOf('}');
  if (i >= 0 && j > i) {
    try { return JSON.parse(text.slice(i, j + 1)); } catch (_) { /* fall through */ }
  }
  return null;
}

async function kvSet(key, value) {
  const url = process.env.KV_REST_API_URL.replace(/\/$/, '') + '/set/' + encodeURIComponent(key);
  const r = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + process.env.KV_REST_API_TOKEN,
      'content-type': 'application/json'
    },
    body: JSON.stringify(value)
  });
  if (!r.ok) {
    const t = await r.text();
    throw new Error('KV ' + r.status + ': ' + t.slice(0, 200));
  }
  return r.json();
}
