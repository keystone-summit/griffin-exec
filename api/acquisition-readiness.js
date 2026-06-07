// =====================================================================
// /api/acquisition-readiness
//
// Reads latest research from Vercel KV, pulls live metrics from
// Stripe / GitHub (with placeholders when not wired), and computes:
//
//   A. Trajectory Score      (0-100)  on-track for 5k subs / $500k ARR in 18 months
//   B. Valuation Score       (0-100)  ARR + content + engagement + brand signals
//   C. Estimated Current Worth (range) ARR x multiple, with classical-niche bump
//
// Returns JSON consumed by the dashboard's "Acquisition Readiness" tile.
//
// Env vars (all optional — graceful degradation):
//   KV_REST_API_URL / KV_REST_API_TOKEN  Vercel KV
//   ANTHROPIC_API_KEY                    (only used by research endpoint)
//   STRIPE_SECRET_KEY                    live ARR / subs
//   GITHUB_TOKEN                         count audio/scripts/ files
//   PLAUSIBLE_API_KEY / POSTHOG_API_KEY  MAU
// =====================================================================

// Curve baseline — matches the GOALS data in app.js
const CURVE_START   = '2026-05-23';
const CURVE_MONTHS  = 18;
const CURVE_SUBS    = 5000;
const CURVE_ARR     = 500000;

// Fallback research when KV is empty or unwired
const FALLBACK_RESEARCH = {
  market_multiple_low: 3,
  market_multiple_high: 8,
  market_multiple_recommended: 4.5,
  classical_premium_pct: 20,
  brand_signal_score: 5,
  strategic_notes: [
    'No research call has run yet — using conservative defaults.',
    'Trigger /api/research-acquisition-market once to seed live market data.'
  ],
  trending: 'stable',
  research_date: null,
  _placeholder: true
};

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=900');

  // ---- 1. Latest research from KV ----
  let research = FALLBACK_RESEARCH;
  let researchYm = null;
  let researchSource = 'fallback';
  if (process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN) {
    try {
      const latest = await kvGet('acquisition_research_latest');
      if (latest && typeof latest === 'object') {
        research = { ...FALLBACK_RESEARCH, ...latest };
        researchYm = latest.ym || null;
        researchSource = 'kv';
      }
    } catch (e) { /* swallow — keep fallback */ }
  }

  // ---- 2. Live metrics (with placeholders) ----
  const metrics = await gatherMetrics();

  // ---- 3. Compute the three scores ----
  const today = new Date();
  const trajectory = computeTrajectory(metrics.subs, today);
  const valuation  = computeValuationScore(metrics, research);
  const worth      = computeWorthRange(metrics.arr, research);

  // ---- 4. Sparkline: trailing 6 months of valuation_score ----
  const sparkline = await buildSparkline(today, metrics, research);

  // ---- 5. Next research date (1st of next month) ----
  const nextResearch = nextFirstOfMonth(today);

  res.statusCode = 200;
  return res.end(JSON.stringify({
    ok: true,
    research_source: researchSource,
    research_ym: researchYm,
    research_date: research.research_date,
    next_research_date: nextResearch,
    metrics,
    trajectory,
    valuation,
    worth,
    strategic_notes: research.strategic_notes || [],
    trending: research.trending || 'stable',
    multiple_used: research.market_multiple_recommended,
    classical_premium_pct: research.classical_premium_pct,
    sparkline
  }, null, 2));
};

// ====================================================================
//  METRICS — Stripe / GitHub / Plausible (with placeholders)
// ====================================================================
async function gatherMetrics() {
  // Defaults match the GRIFFIN_STATE in the research prompt
  const m = {
    arr: 0,
    subs: 0,
    lessons_live: 30,
    halls_live: 5,
    mau: 0,
    sources: { arr: 'placeholder', subs: 'placeholder', lessons: 'default-30', halls: 'default-5', mau: 'placeholder' }
  };

  // ---- Stripe ----
  if (process.env.STRIPE_SECRET_KEY) {
    try {
      const r = await fetch('https://api.stripe.com/v1/subscriptions?status=active&limit=100&expand[]=data.items.data.price', {
        headers: { Authorization: 'Bearer ' + process.env.STRIPE_SECRET_KEY }
      });
      if (r.ok) {
        const j = await r.json();
        let mrrCents = 0;
        (j.data || []).forEach((s) => {
          (s.items && s.items.data || []).forEach((it) => {
            const p = it.price;
            if (!p || !p.unit_amount) return;
            if (p.recurring && p.recurring.interval === 'month') mrrCents += p.unit_amount * (it.quantity || 1);
            else if (p.recurring && p.recurring.interval === 'year') mrrCents += (p.unit_amount * (it.quantity || 1)) / 12;
          });
        });
        m.subs = (j.data || []).length;
        m.arr = Math.round(mrrCents * 12) / 100;
        m.sources.arr = 'stripe';
        m.sources.subs = 'stripe';
      }
    } catch (e) { /* swallow */ }
  }

  // ---- GitHub: count audio/scripts/ in the kid-app repo ----
  if (process.env.GITHUB_TOKEN) {
    try {
      const r = await fetch('https://api.github.com/repos/bullet05887/griffin-hall/contents/audio/scripts', {
        headers: {
          Authorization: 'Bearer ' + process.env.GITHUB_TOKEN,
          Accept: 'application/vnd.github+json',
          'User-Agent': 'griffin-exec-dashboard'
        }
      });
      if (r.ok) {
        const items = await r.json();
        if (Array.isArray(items)) {
          const files = items.filter(i => i.type === 'file');
          m.lessons_live = files.length;
          m.sources.lessons = 'github:audio/scripts';
        }
      }
    } catch (e) { /* swallow */ }
  }

  // ---- Plausible (lightweight MAU pull, if wired) ----
  if (process.env.PLAUSIBLE_API_KEY && process.env.PLAUSIBLE_SITE_ID) {
    try {
      const r = await fetch('https://plausible.io/api/v1/stats/aggregate?site_id=' +
        encodeURIComponent(process.env.PLAUSIBLE_SITE_ID) + '&period=30d&metrics=visitors', {
        headers: { Authorization: 'Bearer ' + process.env.PLAUSIBLE_API_KEY }
      });
      if (r.ok) {
        const j = await r.json();
        const v = j && j.results && j.results.visitors && j.results.visitors.value;
        if (typeof v === 'number') { m.mau = v; m.sources.mau = 'plausible'; }
      }
    } catch (e) { /* swallow */ }
  }

  return m;
}

// ====================================================================
//  SCORING
// ====================================================================
function computeTrajectory(currentSubs, today) {
  const monthsElapsed = monthsBetween(CURVE_START, today);
  // Pre-curve (start date in future) — show full-credit so we don't punish for not-yet-started
  if (monthsElapsed <= 0) {
    return {
      score: currentSubs > 0 ? 100 : 0,
      months_elapsed: 0,
      expected_subs: 0,
      current_subs: currentSubs,
      label: 'pre-curve',
      color: currentSubs > 0 ? 'green' : 'grey'
    };
  }
  const ratio = Math.min(1, monthsElapsed / CURVE_MONTHS);
  const expectedSubs = Math.round(ratio * CURVE_SUBS);
  const raw = expectedSubs > 0 ? (currentSubs / expectedSubs) * 100 : 0;
  const score = Math.round(Math.min(100, Math.max(0, raw)));
  const color = score >= 80 ? 'green' : score >= 50 ? 'yellow' : 'red';
  return {
    score,
    months_elapsed: Math.round(monthsElapsed * 10) / 10,
    expected_subs: expectedSubs,
    current_subs: currentSubs,
    label: score >= 80 ? 'on track' : score >= 50 ? 'behind curve' : 'at risk',
    color
  };
}

function computeValuationScore(m, research) {
  const arrComp     = Math.min(25, (m.arr / CURVE_ARR) * 25);
  const contentComp = Math.min(25, (((m.lessons_live / 200) + (m.halls_live / 8)) / 2) * 25);
  const engageComp  = Math.min(25, (m.mau / CURVE_SUBS) * 25);
  const brandComp   = Math.max(0, Math.min(25, Number(research.brand_signal_score) || 0));
  const total = arrComp + contentComp + engageComp + brandComp;
  const score = Math.round(Math.min(100, Math.max(0, total)));
  const color = score >= 80 ? 'green' : score >= 50 ? 'yellow' : 'red';
  return {
    score,
    components: {
      arr:     { score: round1(arrComp),     basis: 'ARR ' + fmtMoney0(m.arr) + ' / ' + fmtMoney0(CURVE_ARR) },
      content: { score: round1(contentComp), basis: m.lessons_live + ' lessons, ' + m.halls_live + ' halls (of 200/8)' },
      engage:  { score: round1(engageComp),  basis: m.mau + ' MAU / ' + CURVE_SUBS },
      brand:   { score: round1(brandComp),   basis: 'M&A analyst rating (research call)' }
    },
    color
  };
}

function computeWorthRange(arr, research) {
  const low  = Number(research.market_multiple_low)         || 3;
  const high = Number(research.market_multiple_high)        || 8;
  let recLow  = low;
  let recHigh = high;

  // Size premium for >$1M ARR
  let sizeBump = 0;
  if (arr > 1000000) { sizeBump = 0.75; recLow += 0.5; recHigh += 1.0; }

  // Classical premium
  const premiumPct = Math.max(0, Math.min(50, Number(research.classical_premium_pct) || 20)) / 100;

  // Raw range
  let lowVal  = arr * recLow  * (1 + premiumPct);
  let highVal = arr * recHigh * (1 + premiumPct);

  // Below-$100k cap — too small to attract acquirers
  if (arr < 100000) {
    const cap = 250000;
    lowVal  = Math.min(lowVal,  cap);
    highVal = Math.min(highVal, cap);
  }

  // Wide range +/- 15%
  lowVal  = Math.round(lowVal  * 0.85);
  highVal = Math.round(highVal * 1.15);

  return {
    low: lowVal,
    high: highVal,
    multiple_low: recLow,
    multiple_high: recHigh,
    classical_premium_pct: research.classical_premium_pct || 20,
    size_bump: sizeBump,
    capped_at_250k: arr < 100000,
    arr_used: arr
  };
}

// ====================================================================
//  SPARKLINE — trailing 6 months of valuation_score
// ====================================================================
async function buildSparkline(today, metrics, currentResearch) {
  const months = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - i, 1));
    months.push(d.toISOString().slice(0, 7));
  }

  // Try KV for each month — fall back to current research for current month
  const out = [];
  if (process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN) {
    for (const ym of months) {
      let r = null;
      try { r = await kvGet('acquisition_research_' + ym); } catch (e) { /* swallow */ }
      if (!r) {
        out.push({ month: ym, score: null });
      } else {
        const v = computeValuationScore(metrics, r);
        out.push({ month: ym, score: v.score });
      }
    }
  } else {
    // No KV — show only the current month's value
    const cur = today.toISOString().slice(0, 7);
    months.forEach((ym) => {
      if (ym === cur) {
        const v = computeValuationScore(metrics, currentResearch);
        out.push({ month: ym, score: v.score });
      } else {
        out.push({ month: ym, score: null });
      }
    });
  }
  return out;
}

// ====================================================================
//  HELPERS
// ====================================================================
function monthsBetween(start, today) {
  const a = new Date(start);
  const b = today instanceof Date ? today : new Date(today);
  return ((b - a) / (1000 * 60 * 60 * 24 * 30.4375));
}
function nextFirstOfMonth(today) {
  const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 1, 1));
  return d.toISOString().slice(0, 10);
}
function fmtMoney0(n) { return '$' + Math.round(n).toLocaleString(); }
function round1(n) { return Math.round(n * 10) / 10; }

async function kvGet(key) {
  const url = process.env.KV_REST_API_URL.replace(/\/$/, '') + '/get/' + encodeURIComponent(key);
  const r = await fetch(url, {
    headers: { Authorization: 'Bearer ' + process.env.KV_REST_API_TOKEN }
  });
  if (!r.ok) {
    if (r.status === 404) return null;
    throw new Error('KV ' + r.status);
  }
  const j = await r.json();
  // Upstash/Vercel KV returns { result: <value-or-null> }
  if (j && Object.prototype.hasOwnProperty.call(j, 'result')) {
    const v = j.result;
    if (v == null) return null;
    if (typeof v === 'string') {
      try { return JSON.parse(v); } catch (_) { return v; }
    }
    return v;
  }
  return j;
}
