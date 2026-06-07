// =====================================================================
// /api/legal-status
//
// GET  -> returns:
//          { ok, items, research, action_state, last_updated, source }
//        - items: the static catalog (trademarks, domains, copyright,
//          compliance, action_items, strategic_notes) with sensible
//          defaults so the UI can render before any research lands.
//        - research: latest trademark + domain JSON (from KV key
//          `legal_research`) merged onto items where a match exists.
//        - action_state: { [item_id]: { done: bool, ts } } from KV
//          (`legal_action_state`).
//
// POST -> body { op: 'toggle' | 'upload_research' | 'set_status', ... }
//        - { op: 'toggle', id: 'tw-griffin-hall-uspto' }
//            flips done in legal_action_state, returns the new entry.
//        - { op: 'set_status', id, status }  (for non-checkbox items)
//        - { op: 'upload_research', payload: { trademarks?: {...},
//            domains?: {...} } }  stores under legal_research.
//
// All KV ops degrade gracefully when KV env vars are not set:
//   - GET still returns the catalog with default statuses
//   - POST returns ok:false, error:'kv_not_configured' (status 503)
// =====================================================================

const KV_KEY_STATE    = 'legal_action_state';
const KV_KEY_RESEARCH = 'legal_research';

// ---------- Static catalog ----------
const CATALOG = {
  patents: [
    {
      id: 'pp-sokrates-frustration',
      name: 'Sokrates Frustration-Detection Question Engine',
      status_built: true,
      status_filed: false,
      live_status: 'Working implementation live in griffin-hall.vercel.app',
      priority_date: '2026-05-23',
      priority_ref: 'commit 0a155db',
      filing_cost_diy: 300,
      filing_cost_attorney: 1500,
      action: 'File provisional within 30 days to lock priority date',
      doc_url: null,   // populated once /patents/sokrates-frustration.txt is committed
      doc_slug: 'sokrates-frustration'
    },
    {
      id: 'pp-modern-bridge',
      name: 'Modern Bridge Generator',
      subtitle: 'politically-neutral concept mapping',
      status_built: true,
      status_filed: false,
      live_status: 'Working implementation live in Sokrates AI',
      priority_date: '2026-05-23',
      priority_ref: null,
      filing_cost_diy: 300,
      filing_cost_attorney: 1500,
      action: 'File provisional within 30 days',
      doc_url: null,
      doc_slug: 'modern-bridge-generator'
    },
    {
      id: 'pp-personal-ai-code-builder',
      name: 'Personal AI Code Builder',
      status_built: false,
      status_filed: false,
      live_status: 'Not yet built — queued for Phase 2 AI Literacy module',
      priority_date: null,
      priority_ref: null,
      filing_cost_diy: 300,
      filing_cost_attorney: 1500,
      action: 'File provisional AFTER first working version ships',
      estimated_build: 'Phase 2 (weeks 4-8)',
      doc_url: null,
      doc_slug: 'personal-ai-code-builder'
    },
    {
      id: 'pp-action-bridge',
      name: 'Action Bridge',
      subtitle: 'comprehension-to-action closing mechanism with auto-scheduled follow-up',
      status_built: true,
      status_filed: false,
      live_status: 'Working implementation live in griffin-hall.vercel.app',
      priority_date: '2026-05-23',
      priority_ref: null,
      filing_cost_diy: 300,
      filing_cost_attorney: 1500,
      action: 'File provisional within 30 days, alongside Sokrates Frustration',
      doc_url: null,
      doc_slug: 'action-bridge'
    }
  ],
  patents_summary: {
    notes: [
      'Provisional patents = $300-1,500 each, lock "Patent Pending" status for 12 months',
      'At 12 months, decide whether to upgrade to full patent (~$10-15k each)',
      'All other AI features kept as TRADE SECRETS (system prompts, multi-persona router, etc.) — never published, NDA on future hires',
      '7 other AI features in the system have weak patent potential but high trade-secret value'
    ]
  },
  trademarks: [
    { id: 'tm-griffin-hall',         name: 'Griffin Hall',                 note: 'primary brand name',        default: { researched: true, filed: false } },
    { id: 'tm-griffin-hall-logo',    name: 'Griffin Hall logo / sigil',    note: 'pending design',             default: { researched: false, filed: false } },
    { id: 'tm-marshal-cassian',      name: 'Marshal Cassian',              note: 'character',                  default: { researched: false, filed: false } },
    { id: 'tm-sage-aurelian',        name: 'Sage Aurelian',                note: 'character',                  default: { researched: false, filed: false } },
    { id: 'tm-cartographer-mercator',name: 'Cartographer Mercator',        note: 'character',                  default: { researched: false, filed: false } },
    { id: 'tm-reckoner-atlas',       name: 'Reckoner Atlas',               note: 'character',                  default: { researched: false, filed: false } },
    { id: 'tm-statesman-octavian',   name: 'Statesman Octavian',           note: 'character',                  default: { researched: false, filed: false } },
    { id: 'tm-citadel',              name: 'The Citadel',                  note: 'parent brand — TBD',         default: { researched: false, filed: false } }
  ],
  trademark_summary: {
    estimated_filing_cost: 2800,
    cost_basis: 'USPTO fees + attorney for 8 marks',
    priority: 'File Griffin Hall + 5 character names in class 41'
  },
  domains: [
    { id: 'dom-griffinhall-com',  name: 'griffinhall.com',  default: { availability: 'unknown' } },
    { id: 'dom-griffinhall-app',  name: 'griffinhall.app',  default: { availability: 'unknown' } },
    { id: 'dom-griffinhall-org',  name: 'griffinhall.org',  default: { availability: 'unknown' } },
    { id: 'dom-griffinhall-net',  name: 'griffinhall.net',  default: { availability: 'unknown' } },
    { id: 'dom-lionshall-com',    name: 'lionshall.com',    default: { availability: 'unknown' } },
    { id: 'dom-theforge-app',     name: 'theforge.app',     default: { availability: 'unknown' } },
    { id: 'dom-phoenixhall-com',  name: 'phoenixhall.com',  default: { availability: 'unknown' } }
  ],
  domain_summary: {
    estimated_annual_cost: 100,
    cost_basis: '8-10 domains × ~$12/year',
    research_status: 'pending'
  },
  copyright: [
    { id: 'cr-top-30-lessons',    name: 'Top 30 lessons',                    note: 'auto-protected; formal registration recommended', default: { status: 'none_filed' } },
    { id: 'cr-sokrates-vault',    name: 'Sokrates system prompt vault',      note: 'trade secret — keep private',                     default: { status: 'protected' } },
    { id: 'cr-master-bios',       name: 'Master character bios',             note: 'auto-protected',                                   default: { status: 'none_filed' } }
  ],
  copyright_summary: {
    estimated_individual_cost: 1950,
    individual_basis: '$65 × 30 lessons',
    estimated_batch_cost: 65,
    batch_basis: 'single collection registration'
  },
  compliance: [
    { id: 'cm-tos',           name: 'Terms of Service',                       default: { status: 'not_drafted' } },
    { id: 'cm-privacy',       name: 'Privacy Policy',                         default: { status: 'not_drafted' } },
    { id: 'cm-coppa',         name: 'COPPA compliance (kids <13)',            priority: true, default: { status: 'pending_review' } },
    { id: 'cm-dmca',          name: 'DMCA takedown template',                 default: { status: 'not_drafted' } },
    { id: 'cm-watermarking',  name: 'Per-user content watermarking',          default: { status: 'not_implemented' } }
  ],
  action_items: {
    this_week: {
      label: 'THIS WEEK',
      estimated_cost: 2100,
      cost_label: 'patents + first domains + first trademark',
      items: [
        { id: 'aw-pp-sokrates',         label: 'File provisional patent — Sokrates Frustration Detection', cost: 300 },
        { id: 'aw-pp-modern-bridge',    label: 'File provisional patent — Modern Bridge Generator',         cost: 300 },
        { id: 'aw-uspto-griffinhall',   label: 'File USPTO trademark — Griffin Hall, class 41',             cost: 350 },
        { id: 'aw-griffinhall-app',     label: 'Register griffinhall.app (flagship)',                       cost: 14 },
        { id: 'aw-griffinhall-org',     label: 'Register griffinhall.org',                                  cost: 12 },
        { id: 'aw-thegriffinhall-com',  label: 'Register thegriffinhall.com (.com fallback)',               cost: 12 },
        { id: 'aw-tos-privacy',         label: 'Begin Terms of Service + Privacy Policy draft',             cost: 0, cost_note: '$0 — AI-drafted' },
        { id: 'aw-tm-uspto-verify',     label: 'Manually verify trademarks on uspto.gov',                   cost: 0 }
      ]
    },
    next_30_days: {
      label: 'NEXT 30 DAYS',
      estimated_cost: 1500,
      items: [
        { id: 'a30-master-tm',        label: 'File 5 Master character trademarks',                    cost: 1750 },
        { id: 'a30-defensive-domains',label: 'Register 6-8 defensive domains',                        cost: 75 },
        { id: 'a30-copyright-top10',  label: 'Copyright register top 10 lessons (batch)',             cost: 65 },
        { id: 'a30-coppa-review',     label: 'COPPA compliance review',                                cost: 0 }
      ]
    },
    phase2: {
      label: 'PHASE 2 (post-launch)',
      estimated_cost: null,
      items: [
        { id: 'p2-watermark',         label: 'Watermark content per subscriber',                       cost: 0 },
        { id: 'p2-dmca-process',      label: 'DMCA takedown process',                                  cost: 0 },
        { id: 'p2-ip-attorney',       label: 'Hire IP attorney for ongoing',                           cost: 0 }
      ]
    }
  },
  strategic_notes: [
    'The real moat: patents lock specific algorithms, but the EXPERIENCE moat (10 AI bots working together with classical content + heraldic UX) is unfakeable. Filing provisional patents on the 2 strongest novelties (#1 and #2) gives Patent Pending status for investor decks + acquisition leverage, while keeping the other 7 AI features as trade secrets. Hybrid strategy = maximum protection, minimum cost.',
    'Full patents remain deliberately out of scope: $10-30k each with weak protection on software. Trade secrets + Patent Pending on the two strongest novelties cover both the IP-defense story and the legal moat.'
  ]
};

// ---------- KV helpers ----------
function kvConfigured() {
  return !!(process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN);
}

async function kvGet(key) {
  if (!kvConfigured()) return null;
  const url = process.env.KV_REST_API_URL.replace(/\/$/, '') + '/get/' + encodeURIComponent(key);
  const r = await fetch(url, { headers: { Authorization: 'Bearer ' + process.env.KV_REST_API_TOKEN } });
  if (!r.ok) {
    if (r.status === 404) return null;
    throw new Error('KV GET ' + r.status);
  }
  const j = await r.json();
  if (j && Object.prototype.hasOwnProperty.call(j, 'result')) {
    const v = j.result;
    if (v == null) return null;
    if (typeof v === 'string') {
      try { return JSON.parse(v); } catch { return v; }
    }
    return v;
  }
  return j;
}

async function kvSet(key, value) {
  if (!kvConfigured()) throw new Error('kv_not_configured');
  const url = process.env.KV_REST_API_URL.replace(/\/$/, '') + '/set/' + encodeURIComponent(key);
  const body = typeof value === 'string' ? value : JSON.stringify(value);
  const r = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + process.env.KV_REST_API_TOKEN,
      'Content-Type': 'application/json'
    },
    body
  });
  if (!r.ok) throw new Error('KV SET ' + r.status);
  return true;
}

// ---------- Request body parsing ----------
function readRaw(req) {
  return new Promise((resolve) => {
    let data = '';
    req.on('data', (c) => { data += c; });
    req.on('end', () => resolve(data));
    req.on('error', () => resolve(''));
  });
}

async function readBody(req) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return req.body;
  let raw = '';
  if (typeof req.body === 'string') raw = req.body;
  else if (Buffer.isBuffer(req.body)) raw = req.body.toString('utf8');
  else raw = await readRaw(req);
  const ct = (req.headers['content-type'] || '').toLowerCase();
  if (ct.includes('application/x-www-form-urlencoded')) {
    const p = new URLSearchParams(raw);
    const out = {};
    for (const [k, v] of p.entries()) out[k] = v;
    return out;
  }
  try { return JSON.parse(raw || '{}'); } catch { return {}; }
}

function jsonResponse(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
}

// ---------- Catalog -> known IDs (for POST validation) ----------
function allActionItemIds() {
  const ids = [];
  for (const bucket of Object.values(CATALOG.action_items)) {
    for (const it of bucket.items) ids.push(it.id);
  }
  return ids;
}

// ---------- Handler ----------
module.exports = async function handler(req, res) {
  if (req.method === 'GET') {
    res.setHeader('Cache-Control', 'no-store');

    let actionState = {};
    let research = null;
    let source = 'fallback';
    if (kvConfigured()) {
      try {
        const s = await kvGet(KV_KEY_STATE);
        if (s && typeof s === 'object') { actionState = s; source = 'kv'; }
      } catch { /* swallow */ }
      try {
        const r = await kvGet(KV_KEY_RESEARCH);
        if (r && typeof r === 'object') research = r;
      } catch { /* swallow */ }
    }

    return jsonResponse(res, 200, {
      ok: true,
      source,
      kv_configured: kvConfigured(),
      catalog: CATALOG,
      action_state: actionState,
      research,
      last_updated: actionState && actionState.__last_updated || null
    });
  }

  if (req.method === 'POST') {
    if (!kvConfigured()) {
      return jsonResponse(res, 503, { ok: false, error: 'kv_not_configured' });
    }
    const body = await readBody(req);
    const op = String(body && body.op || '').trim();

    if (op === 'toggle' || op === 'set_status') {
      const id = String(body.id || '').trim();
      if (!id) return jsonResponse(res, 400, { ok: false, error: 'missing_id' });

      const validIds = new Set([
        ...allActionItemIds(),
        ...CATALOG.patents.map(p => p.id),
        ...CATALOG.trademarks.map(t => t.id),
        ...CATALOG.domains.map(d => d.id),
        ...CATALOG.copyright.map(c => c.id),
        ...CATALOG.compliance.map(c => c.id)
      ]);
      if (!validIds.has(id)) {
        return jsonResponse(res, 400, { ok: false, error: 'unknown_id', id });
      }

      let state = {};
      try {
        const cur = await kvGet(KV_KEY_STATE);
        if (cur && typeof cur === 'object') state = cur;
      } catch { /* fall through to empty */ }

      const now = new Date().toISOString();
      if (op === 'toggle') {
        const cur = state[id] && state[id].done === true;
        state[id] = { done: !cur, ts: now };
      } else {
        const status = String(body.status || '').trim();
        if (!status) return jsonResponse(res, 400, { ok: false, error: 'missing_status' });
        state[id] = { status, ts: now };
      }
      state.__last_updated = now;

      try { await kvSet(KV_KEY_STATE, state); }
      catch { return jsonResponse(res, 502, { ok: false, error: 'kv_write_failed' }); }

      return jsonResponse(res, 200, { ok: true, id, entry: state[id], last_updated: now });
    }

    if (op === 'upload_research') {
      const payload = body && body.payload;
      if (!payload || typeof payload !== 'object') {
        return jsonResponse(res, 400, { ok: false, error: 'missing_payload' });
      }
      const now = new Date().toISOString();
      let cur = {};
      try {
        const r = await kvGet(KV_KEY_RESEARCH);
        if (r && typeof r === 'object') cur = r;
      } catch { /* fall through */ }
      const merged = { ...cur, ...payload, _uploaded_at: now };
      try { await kvSet(KV_KEY_RESEARCH, merged); }
      catch { return jsonResponse(res, 502, { ok: false, error: 'kv_write_failed' }); }
      return jsonResponse(res, 200, { ok: true, uploaded_at: now, keys: Object.keys(payload) });
    }

    return jsonResponse(res, 400, { ok: false, error: 'unknown_op', op });
  }

  res.setHeader('Allow', 'GET, POST');
  return jsonResponse(res, 405, { ok: false, error: 'method_not_allowed' });
};
