// =====================================================================
// /api/mrr — Stripe live MRR + trailing 6-month series.
//
// Until STRIPE_SECRET_KEY is set (Phase 3 launch), this returns
// ok:false and the frontend renders placeholder zeros.
// =====================================================================

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=900');

  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) {
    res.statusCode = 200;
    return res.end(JSON.stringify({
      ok: false,
      reason: 'Stripe not yet wired. Returning placeholder.',
      current: 0,
      trailing: lastSixMonths().map((m) => ({ month: m, mrr: 0 }))
    }));
  }

  try {
    // ---- Current MRR: sum of active subscription monthly value ----
    const subsR = await fetch('https://api.stripe.com/v1/subscriptions?status=active&limit=100&expand[]=data.items.data.price', {
      headers: { Authorization: 'Bearer ' + key }
    });
    if (!subsR.ok) throw new Error('subs ' + subsR.status);
    const subs = await subsR.json();
    let mrrCents = 0;
    (subs.data || []).forEach((s) => {
      (s.items && s.items.data || []).forEach((it) => {
        const p = it.price;
        if (!p || !p.unit_amount) return;
        if (p.recurring && p.recurring.interval === 'month') {
          mrrCents += p.unit_amount * (it.quantity || 1);
        } else if (p.recurring && p.recurring.interval === 'year') {
          mrrCents += (p.unit_amount * (it.quantity || 1)) / 12;
        }
      });
    });
    const current = Math.round(mrrCents) / 100;

    // ---- Trailing 6 months: sum of paid invoices grouped by month ----
    const cutoff = Math.floor(Date.now() / 1000) - (60 * 86400 * 6);
    const invR = await fetch('https://api.stripe.com/v1/invoices?status=paid&limit=100&created[gte]=' + cutoff, {
      headers: { Authorization: 'Bearer ' + key }
    });
    const trailing = lastSixMonths().map((m) => ({ month: m, mrr: 0 }));
    if (invR.ok) {
      const inv = await invR.json();
      (inv.data || []).forEach((iv) => {
        const ym = new Date(iv.created * 1000).toISOString().slice(0, 7);
        const bucket = trailing.find(t => t.month === ym);
        if (bucket) bucket.mrr += (iv.amount_paid || 0) / 100;
      });
    }

    res.statusCode = 200;
    return res.end(JSON.stringify({ ok: true, current, trailing }));
  } catch (e) {
    res.statusCode = 200;
    return res.end(JSON.stringify({
      ok: false,
      reason: 'Stripe fetch failed: ' + (e && e.message),
      current: 0,
      trailing: lastSixMonths().map((m) => ({ month: m, mrr: 0 }))
    }));
  }
};

function lastSixMonths() {
  const out = [];
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    out.push(d.toISOString().slice(0, 7));
  }
  return out;
}
