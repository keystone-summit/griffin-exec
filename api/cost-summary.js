// =====================================================================
// /api/cost-summary — Build + operating cost rollup.
//
// Build column: pulls live where APIs exist (ElevenLabs), falls through
// to manual-entry placeholder otherwise. Anthropic dev-spend is read from
// the console manually for now and stored in env vars.
//
// Operating column: assumption-driven projection. Subscribers count
// auto-populates from Stripe once Phase 3 wires the STRIPE_SECRET_KEY.
//
// Env vars:
//   ELEVENLABS_API_KEY      pull subscription.character_count
//   ANTHROPIC_SPENT_USD     manual entry (number)
//   KLING_SPENT_USD         manual entry (number)
//   DOMAIN_SPENT_USD        manual entry (number)
//   VERCEL_TIER_MONTHLY     0 (free) or 20 (pro)
//   STRIPE_SECRET_KEY       enables live subscriber count
// =====================================================================

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=300');

  const build = {
    elevenlabs: { spent: 0, characters: 0, note: '' },
    kling:      { spent: 9.80, units_used: 0, note: '100-pack baseline ($9.80)' },
    anthropic:  { spent: 0, note: 'manual entry — set ANTHROPIC_SPENT_USD' },
    vercel:     { spent: 0, note: 'free tier' },
    domain:     { spent: 0, note: 'not registered yet' }
  };
  const ops = {
    ai_per_user: 0.40,
    subscribers: 0,
    hosting_monthly: Number(process.env.VERCEL_TIER_MONTHLY || 0),
    elevenlabs_monthly: 22,
    stripe_fee_pct: 2.9,
    stripe_fee_flat: 0.30,
    monthly_transactions: 0,
    monthly_revenue_assumption: 0
  };

  // ---- ElevenLabs live pull ----
  if (process.env.ELEVENLABS_API_KEY) {
    try {
      const r = await fetch('https://api.elevenlabs.io/v1/user/subscription', {
        headers: { 'xi-api-key': process.env.ELEVENLABS_API_KEY }
      });
      if (r.ok) {
        const sub = await r.json();
        const used = sub.character_count || 0;
        const cap  = sub.character_limit  || 0;
        const tier = sub.tier || 'creator';
        // Creator plan is $22/mo for ~100k chars. Compute approximate spend = monthly fee (one month so far, MVP).
        build.elevenlabs.characters = used;
        build.elevenlabs.spent = 22; // single-month baseline; bump as months elapse
        build.elevenlabs.note = used.toLocaleString() + ' / ' + cap.toLocaleString() + ' chars (' + tier + ')';
      } else {
        build.elevenlabs.note = 'ElevenLabs returned ' + r.status;
      }
    } catch (e) {
      build.elevenlabs.note = 'ElevenLabs fetch failed';
    }
  } else {
    build.elevenlabs.note = 'set ELEVENLABS_API_KEY to populate';
  }

  // ---- Manual env overrides ----
  if (process.env.ANTHROPIC_SPENT_USD) {
    const v = parseFloat(process.env.ANTHROPIC_SPENT_USD);
    if (!isNaN(v)) { build.anthropic.spent = v; build.anthropic.note = 'from ANTHROPIC_SPENT_USD env var'; }
  }
  if (process.env.KLING_SPENT_USD) {
    const v = parseFloat(process.env.KLING_SPENT_USD);
    if (!isNaN(v)) { build.kling.spent = v; build.kling.note = 'from KLING_SPENT_USD env var'; }
  }
  if (process.env.DOMAIN_SPENT_USD) {
    const v = parseFloat(process.env.DOMAIN_SPENT_USD);
    if (!isNaN(v)) { build.domain.spent = v; build.domain.note = 'registered (env var)'; }
  }

  // ---- Stripe subscriber count ----
  if (process.env.STRIPE_SECRET_KEY) {
    try {
      const r = await fetch('https://api.stripe.com/v1/subscriptions?status=active&limit=100', {
        headers: { Authorization: 'Bearer ' + process.env.STRIPE_SECRET_KEY }
      });
      if (r.ok) {
        const j = await r.json();
        ops.subscribers = (j.data || []).length;
      }
    } catch (e) { /* swallow */ }
  }

  res.statusCode = 200;
  return res.end(JSON.stringify({ ok: true, build, ops }));
};
