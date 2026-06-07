// =====================================================================
// /api/analytics — Usage analytics for the Griffin Hall kid app.
//
// Prefers Plausible (PLAUSIBLE_API_KEY + PLAUSIBLE_SITE_ID). Falls
// back to Posthog (POSTHOG_API_KEY + POSTHOG_PROJECT_ID). Otherwise
// returns ok:false with a placeholder shape.
// =====================================================================

const HALL_KEYS = ['marshal', 'sage', 'cartographer', 'reckoner', 'statesman'];

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 's-maxage=120, stale-while-revalidate=600');

  const plausibleKey  = process.env.PLAUSIBLE_API_KEY;
  const plausibleSite = process.env.PLAUSIBLE_SITE_ID;
  const posthogKey    = process.env.POSTHOG_API_KEY;
  const posthogProj   = process.env.POSTHOG_PROJECT_ID;

  if (plausibleKey && plausibleSite) {
    try {
      const data = await pullPlausible(plausibleKey, plausibleSite);
      res.statusCode = 200;
      return res.end(JSON.stringify({ ok: true, source: 'plausible', analytics: data }));
    } catch (e) {
      res.statusCode = 200;
      return res.end(JSON.stringify({ ok: false, reason: 'Plausible fetch failed: ' + e.message, analytics: emptyShape() }));
    }
  }

  if (posthogKey && posthogProj) {
    try {
      const data = await pullPosthog(posthogKey, posthogProj);
      res.statusCode = 200;
      return res.end(JSON.stringify({ ok: true, source: 'posthog', analytics: data }));
    } catch (e) {
      res.statusCode = 200;
      return res.end(JSON.stringify({ ok: false, reason: 'Posthog fetch failed: ' + e.message, analytics: emptyShape() }));
    }
  }

  // No analytics wired yet — placeholder so the UI renders the layout.
  res.statusCode = 200;
  return res.end(JSON.stringify({
    ok: false,
    reason: 'No analytics provider configured. Install Plausible or Posthog in the kid app and set env vars on this project.',
    analytics: emptyShape()
  }));
};

async function pullPlausible(key, site) {
  // Plausible v2 stats API — aggregate visitors + visits.
  // https://plausible.io/docs/stats-api
  const base = 'https://plausible.io/api/v1/stats/aggregate';
  const headers = { Authorization: 'Bearer ' + key };

  async function agg(period) {
    const url = base + '?site_id=' + encodeURIComponent(site) + '&period=' + period + '&metrics=visitors,visits,pageviews';
    const r = await fetch(url, { headers });
    if (!r.ok) throw new Error('plausible ' + period + ' ' + r.status);
    return r.json();
  }

  const [day, week, month] = await Promise.all([agg('day'), agg('7d'), agg('30d')]);
  const dau = (day && day.results && day.results.visitors && day.results.visitors.value) || 0;
  const wau = (week && week.results && week.results.visitors && week.results.visitors.value) || 0;
  const mau = (month && month.results && month.results.visitors && month.results.visitors.value) || 0;
  const sessionsPerUser = mau ? ((month.results.visits && month.results.visits.value) || 0) / mau : 0;

  // Per-hall + cold zones + heatmap require event/url filtering.  We expose
  // the shape but leave the breakdowns as zeros until events are wired in
  // the kid app (Plausible custom events: `hall_engaged`, `quiz_completed`,
  // `sokrates_message`).
  return {
    dau, wau, mau,
    sessions_per_user: sessionsPerUser,
    per_hall: defaultPerHall(),
    sokrates: { conversations: 0, avg_length: 0, top_questions: [] },
    cold_zones: [],
    heatmap: defaultHeatmap()
  };
}

async function pullPosthog(key, project) {
  // Posthog public API — pull DAU/WAU/MAU via /api/projects/:id/insights/trend/
  const base = 'https://app.posthog.com/api/projects/' + project + '/insights/trend/';
  const headers = { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' };

  async function active(window) {
    const url = base + '?events=' + encodeURIComponent(JSON.stringify([{id: '$pageview'}])) +
                '&date_from=-' + window + 'd&aggregation_axis_format=numeric';
    const r = await fetch(url, { headers });
    if (!r.ok) throw new Error('posthog ' + window + 'd ' + r.status);
    return r.json();
  }

  const [day, week, month] = await Promise.all([active(1), active(7), active(30)]);

  const sum = (j) => {
    if (!j || !j.result) return 0;
    const series = j.result[0] && j.result[0].data || [];
    return series.reduce((a, b) => a + b, 0);
  };

  return {
    dau: sum(day), wau: sum(week), mau: sum(month),
    sessions_per_user: 0,
    per_hall: defaultPerHall(),
    sokrates: { conversations: 0, avg_length: 0, top_questions: [] },
    cold_zones: [],
    heatmap: defaultHeatmap()
  };
}

function emptyShape() {
  return {
    dau: 0, wau: 0, mau: 0,
    sessions_per_user: 0,
    per_hall: defaultPerHall(),
    sokrates: { conversations: 0, avg_length: 0, top_questions: [] },
    cold_zones: [],
    heatmap: defaultHeatmap()
  };
}

function defaultPerHall() {
  return HALL_KEYS.map((k) => ({
    key: k, title: k[0].toUpperCase() + k.slice(1) + "'s Hall",
    engagement: 0, completion: 0, time_avg: 0
  }));
}

function defaultHeatmap() {
  return HALL_KEYS.map((k) => ({
    key: k, title: k[0].toUpperCase() + k.slice(1) + "'s Hall",
    weeks: new Array(12).fill(0)
  }));
}
