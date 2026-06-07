/* ==========================================================================
 * Griffin Hall — Executive Dashboard
 * Single-file vanilla JS app. No build step. Tailwind via CDN, Recharts not
 * required at MVP (we draw simple SVG bars + lines inline).
 *
 * Sections:
 *   1. Hierarchy Visual
 *   2. Phase Roadmap
 *   3. Live Build Status   (GET /api/build-status)
 *   4. Auto-Tracked Goals
 *   5. Legal & IP          (GET/POST /api/legal-status)
 *   6. Cost Trackers + MRR (GET /api/cost-summary, /api/mrr)
 *   7. Usage Analytics     (GET /api/analytics)
 *
 * All /api/* endpoints degrade gracefully to placeholder data when env vars
 * aren't yet wired on Vercel.
 * ========================================================================== */

(() => {
  'use strict';

  // ---------- shared constants ----------
  // LIVE current date — recomputed on every page load so all countdowns tick down for real.
  // Was frozen at new Date('2026-05-23'), which staled every "days left" by however long ago
  // the dashboard was last edited. We take today's calendar date in John's timezone (ET) and
  // parse it at UTC midnight, matching how the deadline strings ('2026-09-01') are parsed, so
  // daysBetween() stays exact (both operands UTC midnight, no fractional-day drift).
  const TODAY = new Date(new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' }));
  const PARENT_BRAND_NAME = 'The Citadel';              // placeholder — name TBD
  const KID_REPO = 'bullet05887/griffin-hall';
  const KID_VERCEL_PROJECT = 'griffin-hall';            // best-guess Vercel slug

  // ---------- HALLS data ----------
  const HALLS = [
    { key: 'marshal',      title: "Marshal's Hall",      master: 'Cassian',  status: 'live',
      lessons: ['Honor & Duty', 'The Stoic Shield', 'Courage in Small Acts', 'When Anger Visits', 'The Inner Compass', 'Quiz: The Marshal'] },
    { key: 'sage',         title: "Sage's Hall",         master: 'Aurelian', status: 'in_progress',
      lessons: ['Curiosity', 'Asking Better Questions', 'The Library of Self', 'How to Read a Hard Book', 'The Long View', 'Quiz: The Sage'] },
    { key: 'cartographer', title: "Cartographer's Hall", master: 'Mercator', status: 'queued',
      lessons: ['Charting Your Year', 'Maps of the Mind', 'North Stars & Side Quests', 'Distances & Detours', 'Travelers Before You', 'Quiz: The Cartographer'] },
    { key: 'reckoner',     title: "Reckoner's Hall",     master: 'Atlas',    status: 'queued',
      lessons: ['Numbers as Allies', 'Counting What Matters', 'The Compound Effect', 'Risk & Reward', 'Reading the World in Ratios', 'Quiz: The Reckoner'] },
    { key: 'statesman',    title: "Statesman's Hall",    master: 'Octavian', status: 'queued',
      lessons: ['Words That Carry Weight', 'Listening as Strength', 'The Common Good', 'How Decisions Get Made', 'Standing Firm Kindly', 'Quiz: The Statesman'] }
  ];

  const FUTURE_HALLS = [
    { key: 'lions',   title: "Lion's Hall",  emoji: '🦁',  audience: 'teens 14-18' },
    { key: 'forge',   title: 'Forge',        emoji: '⚒️',  audience: 'young men 18-25' },
    { key: 'phoenix', title: 'Phoenix Hall', emoji: '🦅',  audience: 'girls counterpart' }
  ];

  // ---------- PHASES data ----------
  const PHASES = [
    {
      key: 'phase1', name: 'Phase 1', subtitle: 'MVP', state: 'done', percent: 100,
      target: '4 weeks from start (in flight)', targetDate: '2026-06-01',
      scope: [
        { label: "Marshal's Hall live",                              done: true },
        { label: 'Other 4 Halls scaffolded (routes + placeholders)', done: true },
        { label: 'Reward system Phase 1 shipped',                    done: true },
        { label: 'Lesson copy locked for Marshal',                   done: true },
        { label: 'Voiceover for Marshal lessons',                    done: true },
        { label: 'Quiz flow + scoring',                              done: true, completion_date: '2026-05-23', evidence: 'Playwright end-to-end verification in Phase 1 audit — 80% mastery gate, review queue, drill mode, XP awards all confirmed.' },
        { label: 'Mobile responsiveness pass',                       done: true, completion_date: '2026-05-23', evidence: '9 P0 + 33 P1 issues fixed (commits 881ace1, f36c875); 0 outstanding bugs.' },
        { label: 'Bug sweep before phase close',                     done: true, completion_date: '2026-05-24', evidence: 'Playwright sweep across desktop/iPhone SE/iPhone 14 Pro/iPad on all 30 lessons + reward/Sokrates/feedback flows. 3 shipped fixes (commit 3e876d5): iPad 6px horizontal scroll (flame-wrap breakpoint), 2 broken Wikipedia heroes (economies + probability). + Kling D-Day video regen (no seagulls). Voice mapping clean (14 figures + 16 master lessons all point to correct voice). Findings deferred to Phase 2: 14 historical narrations are body-only (missing principle + modern); needs ElevenLabs re-narration. Report: Marketing/Reports/Griffin_Phase1_Bug_Sweep_2026-05-24.md.' }
      ]
    },
    {
      key: 'phase2', name: 'Phase 2', subtitle: 'Sokrates AI + Content Polish', state: 'queued', percent: 10,
      target: '4 weeks', targetDate: '2026-07-01',
      scope: [
        { label: 'Sokrates floating-assistant scaffold',         done: false, progress: 'in progress' },
        { label: 'Curiosity chips on every lesson',              done: false, progress: 'queued' },
        { label: 'Sage Hall content finalized',                  done: false, progress: 'queued' },
        { label: 'Cartographer Hall content finalized',          done: false, progress: 'queued' },
        { label: 'Reckoner Hall content finalized',              done: false, progress: 'queued' },
        { label: 'Statesman Hall content finalized',             done: false, progress: 'queued' },
        { label: 'Voiceover for remaining 4 Halls',              done: false, progress: 'queued' },
        { label: 'Re-narrate 14 historical lessons to add principle + weekly-action sections', done: false, progress: 'queued', evidence: 'Bug sweep 2026-05-24 confirmed all 14 figure-voiced scripts in audio/scripts/historical are body-only. Re-narration via ElevenLabs (~$8) + 30-40 min of script expansion.' }
      ]
    },
    {
      key: 'phase3', name: 'Phase 3', subtitle: 'Branding + Login + Payment', state: 'queued', percent: 0,
      target: 'weeks 8-12', targetDate: '2026-08-01',
      scope: [
        { label: 'Logo finalized',                              done: false, progress: 'queued' },
        { label: 'Domain registered',                           done: false, progress: 'queued' },
        { label: 'Stripe subscriptions wired',                  done: false, progress: 'queued' },
        { label: 'User accounts (auth)',                        done: false, progress: 'queued' },
        { label: 'Paywall gating on Halls beyond Marshal',      done: false, progress: 'queued' },
        { label: 'Parent dashboard (kid progress visibility)',  done: false, progress: 'queued' }
      ]
    },
    {
      key: 'phase4', name: 'Phase 4', subtitle: 'Public Launch', state: 'queued', percent: 0,
      target: 'weeks 12-16', targetDate: '2026-09-01',
      scope: [
        { label: 'Meta ads creative + targeting',           done: false, progress: 'queued' },
        { label: 'Dad-influencer outreach (10 confirmed)',  done: false, progress: 'queued' },
        { label: 'Podcast tour (5 booked)',                 done: false, progress: 'queued' },
        { label: 'Reddit / Twitter organic plan',           done: false, progress: 'queued' },
        { label: 'Launch announcement copy + landing page', done: false, progress: 'queued' }
      ]
    },
    {
      key: 'phase5', name: 'Phase 5', subtitle: 'Scale', state: 'queued', percent: 0,
      target: 'months 5-12 post-launch', targetDate: '2027-02-01',
      scope: [
        { label: 'Affiliate program',                                       done: false, progress: 'queued' },
        { label: 'Monthly new Quest cadence',                               done: false, progress: 'queued' },
        { label: 'Hire content creator',                                    done: false, progress: 'queued' },
        { label: "Lion's Hall content planning (age-up)",                   done: false, progress: 'queued' },
        { label: 'Phoenix Hall pre-production',                             done: false, progress: 'queued' }
      ]
    }
  ];

  // ---------- GOALS data ----------
  // status_source: 'phase' references PHASES[key].percent, threshold is min % to be on-track
  const GOALS = [
    { label: 'Public launch',                deadline: '2026-09-01', phaseGate: 'phase3', threshold: 90,
      desc: 'Phase 3 must be ~90% complete to launch publicly on time.' },
    { label: 'All 5 Halls live + Sokrates',  deadline: '2026-07-01', phaseGate: 'phase2', threshold: 80,
      desc: 'Phase 2 closeout — Sokrates floating assistant + all Halls content-complete.' },
    { label: 'Domain + branding finalized',  deadline: '2026-08-01', phaseGate: 'phase3', threshold: 30,
      desc: 'Prep for launch — at least logo, domain, and Stripe live.' },
    { label: '100 paying users',             deadline: '2027-03-01', phaseGate: null, deferUntil: 'phase3',
      desc: 'First post-launch revenue goal. Auto-populates from Stripe once Phase 3 ships.' },
    { label: '$5k MRR',                      deadline: '2027-09-01', phaseGate: null, deferUntil: 'phase3',
      desc: 'Twelve-month post-launch revenue target.' },
    { label: 'MVP feature-complete',         deadline: '2026-06-01', phaseGate: 'phase1', threshold: 95,
      desc: 'Phase 1 close — content, reward system, mobile pass, bug sweep done.' },

    // ----- Subscriber-growth milestones (auto-fill from Stripe in Phase 3) -----
    { kind: 'subscriber', id: 'subs-100-m6',
      label: '100 paying subscribers',
      deadline: '2026-11-23',                    // 6 months from 2026-05-23
      startDate: '2026-05-23',
      subsTarget: 100,    arrAtTarget: 10000,    // $10k ARR
      current: 0,         statusThresholds: { green: 0.8, yellow: 0.5 },
      desc: '6-month subscriber goal. Placeholder zeros until Stripe wires in Phase 3.' },

    { kind: 'subscriber', id: 'subs-500-m9',
      label: '500 subscribers',
      deadline: '2027-02-23',                    // 9 months
      startDate: '2026-05-23',
      subsTarget: 500,    arrAtTarget: 48000,    // $48k ARR
      current: 0,         statusThresholds: { green: 0.8, yellow: 0.5 },
      desc: '9-month subscriber goal. Auto-fills from live Stripe subscriber count.' },

    { kind: 'subscriber', id: 'subs-1k-m12',
      label: '1,000 subscribers',
      deadline: '2027-05-23',                    // 12 months
      startDate: '2026-05-23',
      subsTarget: 1000,   arrAtTarget: 96000,    // $96k ARR
      current: 0,         statusThresholds: { green: 0.8, yellow: 0.5 },
      desc: '12-month subscriber goal. Auto-fills from live Stripe subscriber count.' },

    { kind: 'subscriber', id: 'subs-5k-m18',
      label: '5,000 subscribers — $500k ARR (acquirable milestone)',
      deadline: '2027-11-23',                    // 18 months
      startDate: '2026-05-23',
      subsTarget: 5000,   arrAtTarget: 500000,   // $500k ARR
      current: 0,         statusThresholds: { green: 0.8, yellow: 0.5 },
      isMilestone: true,
      desc: 'Acquirable milestone — strategics start looking at $500k ARR consumer apps.' },

    { kind: 'subscriber', id: 'subs-10k-m24',
      label: '10,000 subscribers — $1M ARR (lifestyle-business threshold)',
      deadline: '2028-05-23',                    // 24 months
      startDate: '2026-05-23',
      subsTarget: 10000,  arrAtTarget: 1000000,  // $1M ARR
      current: 0,         statusThresholds: { green: 0.8, yellow: 0.5 },
      isMilestone: true,
      desc: 'Lifestyle-business threshold — $1M ARR funds the whole operation comfortably.' }
  ];

  // ---------- helpers ----------
  const $ = (sel) => document.querySelector(sel);
  const el = (tag, attrs = {}, children = []) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'class') e.className = v;
      else if (k === 'html') e.innerHTML = v;
      else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v);
    }
    for (const c of [].concat(children)) {
      if (c == null) continue;
      e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    }
    return e;
  };
  const fmtDate = (d) => {
    const dt = (d instanceof Date) ? d : new Date(d);
    return dt.toISOString().slice(0, 10);
  };
  const daysBetween = (a, b) => Math.round((new Date(b) - new Date(a)) / 86400000);
  const fmtMoney = (n) => '$' + (Math.round(n * 100) / 100).toFixed(2);
  const fmtMoney0 = (n) => '$' + Math.round(n).toLocaleString();
  const escHtml = (s) => String(s).replace(/[&<>"']/g, m => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[m]));

  // ====================================================================
  //  SECTION 1 — HIERARCHY VISUAL
  // ====================================================================
  function renderHierarchy() {
    const root = $('#hierarchy-canvas');
    root.innerHTML = '';

    // PARENT BRAND
    const parent = el('div', { class: 'flex flex-col items-center' });
    const parentBadge = el('div', { class: 'hall-node parent' }, [
      el('span', { html: '&#11044;' }),
      el('span', {}, [PARENT_BRAND_NAME.toUpperCase()]),
      el('span', { class: 'text-[10px] tracking-widest text-gold/60 ml-1' }, ['name TBD'])
    ]);
    parent.appendChild(parentBadge);

    // Vertical line down to GH
    parent.appendChild(el('div', { class: 'w-px h-6 tree-line my-1' }));

    // GRIFFIN HALL active node
    const gh = el('div', { class: 'hall-node active' }, [
      el('span', { html: '&#129538;' }),
      el('span', {}, ['Griffin Hall']),
      el('span', { class: 'ml-2 text-xs text-stone/60' }, ['boys 10–teen']),
      el('span', { class: 'ml-2 dot green', title: 'active' })
    ]);
    parent.appendChild(gh);

    // line down then the row of 5 sub-halls + sokrates side
    parent.appendChild(el('div', { class: 'w-px h-6 tree-line my-1' }));

    const subRow = el('div', { class: 'flex flex-wrap items-start justify-center gap-3 mt-1' });
    HALLS.forEach((h) => {
      const statusDot = h.status === 'live' ? 'green'
                      : h.status === 'in_progress' ? 'yellow'
                      : 'grey';
      const node = el('div', { class: 'hall-node', 'data-hall': h.key, onclick: () => selectHall(h.key) }, [
        el('span', {}, [h.title]),
        el('span', { class: 'ml-1 text-xs text-stone/60' }, ['— ' + h.master]),
        el('span', { class: 'ml-2 dot ' + statusDot, title: h.status })
      ]);
      subRow.appendChild(node);
    });
    parent.appendChild(subRow);

    // Sokrates floating node
    const sok = el('div', { class: 'flex items-center justify-center mt-4 gap-3 text-stone/70 text-xs' }, [
      el('div', { class: 'flex-1 h-px tree-line max-w-[120px]' }),
      el('div', { class: 'hall-node sokrates', onclick: () => selectHall('sokrates') }, [
        el('span', { html: '&#129504;' }),
        el('span', {}, ['Sokrates AI']),
        el('span', { class: 'ml-2 text-[10px] text-stone/60' }, ['serves all halls']),
        el('span', { class: 'ml-2 dot yellow', title: 'in progress' })
      ]),
      el('div', { class: 'flex-1 h-px tree-line max-w-[120px]' })
    ]);
    parent.appendChild(sok);

    // line down to future halls
    parent.appendChild(el('div', { class: 'w-px h-6 tree-line my-1 mt-6' }));

    const futureLabel = el('div', { class: 'text-[10px] uppercase tracking-[0.25em] text-stone/50 mb-2' }, ['Future Halls']);
    parent.appendChild(futureLabel);

    const futureRow = el('div', { class: 'flex flex-wrap items-start justify-center gap-3' });
    FUTURE_HALLS.forEach((f) => {
      const node = el('div', { class: 'hall-node future', title: 'Future — greyed out' }, [
        el('span', { html: f.emoji }),
        el('span', {}, [f.title]),
        el('span', { class: 'ml-1 text-xs text-stone/60' }, ['— ' + f.audience])
      ]);
      futureRow.appendChild(node);
    });
    parent.appendChild(futureRow);

    root.appendChild(parent);
  }

  function selectHall(key) {
    document.querySelectorAll('#hierarchy-canvas .hall-node').forEach((n) => n.classList.remove('selected'));
    const node = document.querySelector('[data-hall="' + key + '"]');
    if (node) node.classList.add('selected');

    const detail = $('#hierarchy-detail');
    detail.classList.remove('hidden');
    detail.innerHTML = '';

    if (key === 'sokrates') {
      detail.appendChild(el('div', { class: 'space-y-1' }, [
        el('h3', { class: 'font-heraldic text-base text-navy' }, ['Sokrates AI']),
        el('p', { class: 'text-sm text-stone/80' }, [
          'A floating assistant available across every Hall. Asks Socratic questions, never lectures. ' +
          'Used to deepen lesson reflection and surface "curiosity chips" the kid can chase.'
        ]),
        el('p', { class: 'text-xs text-stone/60 mt-1' }, ['Status: in progress (Phase 2 scaffold underway).'])
      ]));
      return;
    }

    const hall = HALLS.find(h => h.key === key);
    if (!hall) { detail.classList.add('hidden'); return; }

    detail.appendChild(el('div', { class: 'flex items-center justify-between mb-2' }, [
      el('h3', { class: 'font-heraldic text-base text-navy' }, [hall.title + '  —  Master ' + hall.master]),
      el('span', { class: 'text-xs text-stone/60' }, ['Status: ' + hall.status.replace('_', ' ')])
    ]));

    const list = el('ol', { class: 'list-decimal list-inside text-sm space-y-1 text-stone' });
    hall.lessons.forEach((lesson) => {
      list.appendChild(el('li', {}, [lesson]));
    });
    detail.appendChild(list);
  }

  // ====================================================================
  //  SECTION 2 — PHASE ROADMAP
  // ====================================================================
  function renderRoadmap() {
    const root = $('#roadmap-canvas');
    root.innerHTML = '';

    const row = el('div', { class: 'flex items-stretch gap-2 min-w-max' });
    PHASES.forEach((p, idx) => {
      const stateClass = p.state === 'done' ? 'done' : p.state === 'active' ? 'active' : 'queued';
      const phaseCol = el('div', { class: 'flex flex-col items-center', style: 'min-width:170px;' });

      const pill = el('div', { class: 'phase-pill ' + stateClass, 'data-phase': p.key, onclick: () => selectPhase(p.key) }, [
        el('span', {}, [p.name]),
        el('span', { class: 'mx-1 text-stone/40' }, ['•']),
        el('span', { class: 'text-xs' }, [p.subtitle])
      ]);
      phaseCol.appendChild(pill);

      // progress bar
      const bar = el('div', { class: 'w-full mt-2 px-1' }, [
        el('div', { class: 'bar-outer' }, [
          el('div', { class: 'bar-inner', style: 'width:' + p.percent + '%' })
        ]),
        el('div', { class: 'flex justify-between text-[10px] text-stone/60 mt-1' }, [
          el('span', {}, [p.percent + '%']),
          el('span', {}, [p.target])
        ])
      ]);
      phaseCol.appendChild(bar);

      row.appendChild(phaseCol);

      // connector arrow
      if (idx < PHASES.length - 1) {
        row.appendChild(el('div', { class: 'flex items-center text-navy/30 text-xl px-1' }, [
          el('span', { html: '&rsaquo;' })
        ]));
      }
    });

    root.appendChild(row);
  }

  function selectPhase(key) {
    document.querySelectorAll('#roadmap-canvas .phase-pill').forEach((n) => n.classList.remove('selected'));
    const pill = document.querySelector('[data-phase="' + key + '"]');
    if (pill) pill.classList.add('selected');

    const detail = $('#roadmap-detail');
    detail.classList.remove('hidden');
    detail.innerHTML = '';

    const p = PHASES.find(x => x.key === key);
    if (!p) return;

    detail.appendChild(el('div', { class: 'flex items-center justify-between mb-3' }, [
      el('h3', { class: 'font-heraldic text-base text-navy' }, [p.name + '  —  ' + p.subtitle]),
      el('span', { class: 'text-xs text-stone/60' }, ['target: ' + p.target + ' (' + p.targetDate + ')'])
    ]));

    const list = el('ul', { class: 'space-y-1 text-sm' });
    p.scope.forEach((item) => {
      const icon = item.done ? '✅'
                 : item.progress === 'in progress' ? '🔧'
                 : '⚪️';
      const lbl = item.label + (item.done ? '' : item.progress ? '  (' + item.progress + ')' : '');
      list.appendChild(el('li', { class: 'flex items-start gap-2' }, [
        el('span', { style: 'flex:0 0 18px;' }, [icon]),
        el('span', { class: item.done ? 'text-stone/60 line-through' : '' }, [lbl])
      ]));
    });
    detail.appendChild(list);
  }

  // ====================================================================
  //  SECTION 3 — LIVE BUILD STATUS
  // ====================================================================
  async function renderBuildStatus() {
    const canvas = $('#build-canvas');
    const activity = $('#build-activity');
    canvas.innerHTML = '<div class="text-sm text-stone/60">Loading…</div>';
    activity.innerHTML = '';

    let data;
    try {
      const r = await fetch('/api/build-status?repo=' + encodeURIComponent(KID_REPO) + '&project=' + encodeURIComponent(KID_VERCEL_PROJECT));
      data = await r.json();
    } catch (e) {
      data = { ok: false, error: 'network' };
    }

    canvas.innerHTML = '';

    // ---- GitHub card ----
    const gh = (data && data.github) || null;
    const ghCard = el('div', { class: 'card' }, [
      el('div', { class: 'flex items-center justify-between mb-2' }, [
        el('div', { class: 'flex items-center gap-2' }, [
          el('span', { html: '&#xE94B;', class: 'text-navy/70' }),
          el('h3', { class: 'font-semibold text-navy' }, ['GitHub  —  ' + KID_REPO])
        ]),
        el('span', { class: 'dot ' + (gh ? 'green' : 'grey') })
      ]),
      el('div', { class: 'text-sm text-stone' }, gh ? [
        el('div', {}, ['Default branch: ' + (gh.default_branch || 'main')]),
        el('div', {}, ['Stars: ' + (gh.stars || 0) + '  •  Open issues: ' + (gh.open_issues || 0)]),
        el('div', { class: 'mt-2' }, ['Last commit:']),
        el('div', { class: 'mt-1 text-xs text-stone/70 bg-parchment/60 rounded p-2' },
          gh.latest_commit ? [
            el('div', { class: 'font-mono text-[11px] text-navy' }, [(gh.latest_commit.sha || '').slice(0, 7) + '  —  ' + (gh.latest_commit.author || '')]),
            el('div', {}, [gh.latest_commit.message || '']),
            el('div', { class: 'text-stone/50 mt-0.5' }, [gh.latest_commit.date || ''])
          ] : ['n/a']
        )
      ] : [el('div', { class: 'text-stone/60' }, ['GitHub data unavailable (set GITHUB_TOKEN env var).'])])
    ]);
    canvas.appendChild(ghCard);

    // ---- Vercel card ----
    const vc = (data && data.vercel) || null;
    const vcCard = el('div', { class: 'card' }, [
      el('div', { class: 'flex items-center justify-between mb-2' }, [
        el('div', { class: 'flex items-center gap-2' }, [
          el('span', { html: '&#9650;', class: 'text-navy/70' }),
          el('h3', { class: 'font-semibold text-navy' }, ['Vercel  —  griffin-hall'])
        ]),
        el('span', { class: 'dot ' + (vc && vc.latest && vc.latest.state === 'READY' ? 'green'
                                       : vc && vc.latest ? 'yellow' : 'grey') })
      ]),
      el('div', { class: 'text-sm text-stone' }, vc && vc.latest ? [
        el('div', {}, ['State: ' + (vc.latest.state || 'UNKNOWN')]),
        el('div', {}, ['URL: ', el('a', { href: 'https://' + vc.latest.url, target: '_blank', rel: 'noopener', class: 'text-navy underline' }, [vc.latest.url || ''])]),
        el('div', {}, ['Ago: ' + (vc.latest.ago || 'n/a')])
      ] : [el('div', { class: 'text-stone/60' }, ['Vercel data unavailable (set VERCEL_TOKEN env var).'])])
    ]);
    canvas.appendChild(vcCard);

    // ---- Recent activity ----
    const events = (data && data.activity) || [];
    activity.innerHTML = '';
    activity.appendChild(el('h3', { class: 'font-semibold text-navy mb-2' }, ['Recent activity (last 7 days)']));
    if (!events.length) {
      activity.appendChild(el('div', { class: 'text-sm text-stone/60' }, ['No activity returned. If env vars are set, the kid-app repo may have been quiet this week.']));
    } else {
      const ul = el('ul', { class: 'space-y-1 text-sm' });
      events.slice(0, 10).forEach((ev) => {
        const dot = ev.kind === 'deploy' ? 'green' : 'yellow';
        ul.appendChild(el('li', { class: 'flex items-start gap-2' }, [
          el('span', { class: 'dot ' + dot, style: 'margin-top:6px;' }),
          el('div', { class: 'flex-1' }, [
            el('div', {}, [ev.summary || '']),
            el('div', { class: 'text-[11px] text-stone/55' }, [(ev.kind || '') + '  •  ' + (ev.when || '')])
          ])
        ]));
      });
      activity.appendChild(ul);
    }

    // refresh stamp
    const dot = $('#build-refresh-dot');
    dot.className = 'w-2 h-2 rounded-full ' + (data && data.ok !== false ? 'bg-green-500' : 'bg-stone/30');
    $('#build-refresh-label').textContent = 'updated ' + new Date().toLocaleTimeString();
    $('#hdr-last-refresh').textContent = 'Last refresh: ' + new Date().toLocaleString();
  }

  // ====================================================================
  //  SECTION 4 — AUTO-TRACKED GOALS
  // ====================================================================
  function renderGoals() {
    const root = $('#goals-canvas');
    root.innerHTML = '';

    GOALS.forEach((g) => {
      const days = daysBetween(TODAY, g.deadline);
      let status, statusLabel, progressPct = null, expectedPct = null;

      if (g.kind === 'subscriber') {
        // Subscriber-growth curve: linear expected progress between startDate and deadline.
        // Pre-Stripe (current=0) we show grey/placeholder. Post-Stripe, color is actual vs expected.
        const totalSpan = Math.max(1, daysBetween(g.startDate, g.deadline));
        const elapsed   = Math.max(0, Math.min(totalSpan, daysBetween(g.startDate, TODAY)));
        expectedPct = Math.round((elapsed / totalSpan) * 100);
        const actualPct = Math.round(((g.current || 0) / g.subsTarget) * 100);
        progressPct = actualPct;

        if (g.current > 0) {
          const ratio = (actualPct / Math.max(1, expectedPct));
          if (days < 0 && actualPct < 100)         { status = 'red';    statusLabel = Math.abs(days) + ' days overdue  —  ' + g.current + ' / ' + g.subsTarget + ' subs'; }
          else if (ratio >= g.statusThresholds.green)  { status = 'green';  statusLabel = days + 'd left  —  on track (' + actualPct + '% / expected ' + expectedPct + '%)'; }
          else if (ratio >= g.statusThresholds.yellow) { status = 'yellow'; statusLabel = days + 'd left  —  behind curve (' + actualPct + '% / expected ' + expectedPct + '%)'; }
          else                                         { status = 'red';    statusLabel = days + 'd left  —  AT RISK (' + actualPct + '% / expected ' + expectedPct + '%)'; }
        } else {
          status = 'grey';
          statusLabel = days + 'd left  —  Stripe not wired (placeholder 0)';
          progressPct = 0;
        }
      } else if (g.deferUntil) {
        // gated on a phase ship — show as pending
        const gate = PHASES.find(p => p.key === g.deferUntil);
        if (gate && gate.percent >= 95) {
          status = days < 0 ? 'red' : days < 30 ? 'yellow' : 'green';
        } else {
          status = 'grey';
        }
        statusLabel = status === 'grey' ? 'awaiting ' + g.deferUntil : (days >= 0 ? days + ' days left' : Math.abs(days) + ' days overdue');
      } else if (g.phaseGate && g.threshold != null) {
        const gate = PHASES.find(p => p.key === g.phaseGate);
        const pct = gate ? gate.percent : 0;
        const elapsedRatio = Math.max(0, Math.min(1, (daysBetween('2026-05-01', TODAY)) / Math.max(1, daysBetween('2026-05-01', g.deadline))));
        const expected = Math.round(g.threshold * elapsedRatio);
        if (days < 0)          { status = 'red'; statusLabel = Math.abs(days) + ' days overdue'; }
        else if (pct >= expected) { status = 'green';  statusLabel = days + ' days left  —  on track (' + pct + '% / ' + g.threshold + '%)'; }
        else if (pct >= expected * 0.7) { status = 'yellow'; statusLabel = days + ' days left  —  slipping (' + pct + '% / ' + g.threshold + '%)'; }
        else                   { status = 'red';    statusLabel = days + ' days left  —  AT RISK (' + pct + '% / ' + g.threshold + '%)'; }
      } else {
        status = days < 0 ? 'red' : days < 30 ? 'yellow' : 'green';
        statusLabel = days >= 0 ? days + ' days left' : Math.abs(days) + ' days overdue';
      }

      const statusClass = status;
      const cardClass = 'card flex flex-col gap-2' + (g.isMilestone ? ' goal-milestone' : '');

      const card = el('div', { class: cardClass }, [
        el('div', { class: 'flex items-start justify-between gap-2' }, [
          el('h3', { class: 'font-semibold text-navy text-sm leading-tight' }, [g.label]),
          el('span', { class: 'dot ' + statusClass, title: statusLabel })
        ]),
        el('div', { class: 'text-2xl font-heraldic text-navy' }, [days >= 0 ? days + 'd' : 'overdue']),
        el('div', { class: 'text-xs text-stone/70' }, ['Deadline: ' + g.deadline])
      ]);

      if (g.kind === 'subscriber') {
        card.appendChild(el('div', { class: 'text-[11px] text-stone/70' }, [
          'Target: ' + g.subsTarget.toLocaleString() + ' subs  /  ' + fmtMoney0(g.arrAtTarget) + ' ARR'
        ]));
        // progress bar — actual vs expected
        const barOuter = el('div', { class: 'bar-outer mt-1', title: 'actual ' + (progressPct || 0) + '%  /  expected ' + (expectedPct || 0) + '%' }, [
          el('div', { class: 'bar-inner', style: 'width:' + Math.max(0, Math.min(100, progressPct || 0)) + '%' })
        ]);
        card.appendChild(barOuter);
        card.appendChild(el('div', { class: 'flex justify-between text-[10px] text-stone/55' }, [
          el('span', {}, [(g.current || 0) + ' / ' + g.subsTarget.toLocaleString() + ' subs']),
          el('span', {}, ['expected ' + (expectedPct || 0) + '%'])
        ]));
      }

      card.appendChild(
        el('div', { class: 'text-xs ' + (status === 'red' ? 'text-crimson' : status === 'yellow' ? 'text-gold-dim' : status === 'green' ? 'text-emerald-700' : 'text-stone/50') }, [statusLabel])
      );
      card.appendChild(el('div', { class: 'text-xs text-stone/60 leading-snug border-t border-navy/5 pt-2' }, [g.desc]));

      if (status === 'red') {
        card.appendChild(el('div', { class: 'text-[11px] text-crimson font-semibold border border-crimson/30 bg-crimson/5 rounded px-2 py-1 mt-1' }, [
          '⚠  Suggested action: spike the underlying phase this week, or re-baseline the deadline.'
        ]));
      }
      root.appendChild(card);
    });
  }

  // ====================================================================
  //  SECTION 4b — ACQUISITION READINESS (live, /api/acquisition-readiness)
  // ====================================================================
  async function renderAcquisitionReadiness() {
    const root = $('#acquisition-readiness');
    if (!root) return;
    root.innerHTML = '<div class="text-sm text-stone/60">Loading acquisition readiness…</div>';

    let d;
    try {
      const r = await fetch('/api/acquisition-readiness');
      d = await r.json();
    } catch (e) {
      d = null;
    }
    root.innerHTML = '';
    if (!d || d.ok === false) {
      root.appendChild(el('div', { class: 'border border-crimson/40 bg-crimson/5 rounded p-3 text-sm text-stone/80' }, [
        '/api/acquisition-readiness unavailable. Check Vercel function logs.'
      ]));
      return;
    }

    const traj = d.trajectory || { score: 0, color: 'grey', label: 'n/a' };
    const val  = d.valuation  || { score: 0, color: 'grey' };
    const w    = d.worth      || { low: 0, high: 0 };
    const trendArrow = d.trending === 'up' ? '↗'
                    : d.trending === 'down' ? '↘'
                    : '→';
    const updated = d.research_date || '—';
    const next    = d.next_research_date || '—';
    const isPlaceholder = d.research_source !== 'kv';

    // ---- Outer card (gold-bordered, matches goal-milestone style) ----
    const card = el('div', { class: 'goal-milestone card !p-0 overflow-hidden' });

    // Header bar
    card.appendChild(el('div', { class: 'flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 px-5 pt-5 pb-3 border-b border-navy/10' }, [
      el('div', {}, [
        el('h3', { class: 'font-heraldic text-lg text-navy tracking-wide' }, ['ACQUISITION READINESS']),
        el('div', { class: 'text-[11px] text-stone/60 mt-0.5' }, [
          'Research source: ' + (isPlaceholder ? 'fallback (no KV entry yet)' : 'KV · ' + (d.research_ym || updated)) +
          '  ·  Updated: ' + updated
        ])
      ]),
      el('div', { class: 'text-[11px] text-stone/60' }, ['Next research: ' + next])
    ]));

    // 3-up score grid
    const grid = el('div', { class: 'grid grid-cols-1 md:grid-cols-3 gap-0 divide-y md:divide-y-0 md:divide-x divide-navy/10' });

    grid.appendChild(buildScoreBlock(
      'Trajectory',
      String(traj.score) + ' / 100',
      traj.color,
      [
        trendArrow + '  ' + (traj.label || ''),
        traj.current_subs + ' subs vs expected ' + traj.expected_subs + ' at month ' + traj.months_elapsed
      ]
    ));
    grid.appendChild(buildScoreBlock(
      'Valuation Score',
      String(val.score) + ' / 100',
      val.color,
      [
        trendArrow + '  trending ' + (d.trending || 'stable'),
        'ARR ' + val.components.arr.score + ' · Content ' + val.components.content.score +
        ' · Engage ' + val.components.engage.score + ' · Brand ' + val.components.brand.score
      ]
    ));
    grid.appendChild(buildScoreBlock(
      'Est. Current Worth',
      fmtMoney0(w.low) + ' – ' + fmtMoney0(w.high),
      w.low > 0 ? 'navy' : 'grey',
      [
        'at ' + (d.multiple_used || '?') + 'x ARR (range ' + w.multiple_low + '–' + w.multiple_high + ')',
        (w.capped_at_250k
          ? 'capped — ARR < $100k (too small for acquirers yet)'
          : '+' + (w.classical_premium_pct || 0) + '% classical-niche premium')
      ]
    ));
    card.appendChild(grid);

    // Strategic notes
    const notesBox = el('div', { class: 'px-5 py-4 border-t border-navy/10 bg-parchment/40' });
    notesBox.appendChild(el('h4', { class: 'text-[10px] uppercase tracking-[0.25em] text-stone/55 mb-2' }, ['Strategic notes (last research call)']));
    const notes = (d.strategic_notes || []).slice(0, 5);
    if (!notes.length) {
      notesBox.appendChild(el('div', { class: 'text-sm text-stone/55' }, ['No notes yet — run /api/research-acquisition-market to populate.']));
    } else {
      const ul = el('ul', { class: 'list-disc list-inside text-sm space-y-1 text-stone/85' });
      notes.forEach(n => ul.appendChild(el('li', {}, [n])));
      notesBox.appendChild(ul);
    }
    card.appendChild(notesBox);

    // Sparkline (last 6 months of valuation score)
    const sparkBox = el('div', { class: 'px-5 py-4 border-t border-navy/10' });
    sparkBox.appendChild(el('h4', { class: 'text-[10px] uppercase tracking-[0.25em] text-stone/55 mb-2' }, ['Valuation score — last 6 months']));
    sparkBox.appendChild(buildSparklineSvg(d.sparkline || []));
    card.appendChild(sparkBox);

    if (isPlaceholder) {
      card.appendChild(el('div', { class: 'px-5 py-3 border-t border-navy/10 bg-gold/10 text-[12px] text-stone/80' }, [
        '⚠  Showing fallback research — call ',
        el('code', { class: 'bg-white/60 px-1 rounded text-[11px]' }, ['/api/research-acquisition-market']),
        ' once to seed Vercel KV with live market data (or wait for the 1st-of-month cron).'
      ]));
    }

    root.appendChild(card);
  }

  function buildScoreBlock(title, big, color, subLines) {
    const colorClass = color === 'green'   ? 'text-emerald-700'
                     : color === 'yellow'  ? 'text-gold-dim'
                     : color === 'red'     ? 'text-crimson'
                     : color === 'navy'    ? 'text-navy'
                     : 'text-stone/55';
    const dotClass = (color === 'green' || color === 'yellow' || color === 'red' || color === 'grey') ? color : 'grey';
    const kids = [
      el('div', { class: 'flex items-center justify-between mb-1' }, [
        el('div', { class: 'text-[10px] uppercase tracking-[0.25em] text-stone/55' }, [title]),
        el('span', { class: 'dot ' + dotClass })
      ]),
      el('div', { class: 'font-heraldic text-3xl ' + colorClass + ' leading-tight' }, [big])
    ];
    (subLines || []).forEach((line) => {
      kids.push(el('div', { class: 'text-[11px] text-stone/65 mt-1 leading-tight' }, [line]));
    });
    return el('div', { class: 'p-5' }, kids);
  }

  function buildSparklineSvg(series) {
    const W = 540, H = 70, pad = 24;
    const pts = (series || []).map(p => ({ month: p.month, score: (typeof p.score === 'number') ? p.score : null }));
    if (!pts.length) {
      return el('div', { class: 'text-xs text-stone/55' }, ['No history yet.']);
    }
    const valid = pts.filter(p => p.score != null);
    const max = 100;
    const dx = (W - pad * 2) / Math.max(1, pts.length - 1);
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.setAttribute('class', 'w-full h-16');

    // baseline
    const base = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    base.setAttribute('x1', pad); base.setAttribute('y1', H - 14);
    base.setAttribute('x2', W - pad); base.setAttribute('y2', H - 14);
    base.setAttribute('stroke', '#1a2942'); base.setAttribute('stroke-opacity', '0.18');
    svg.appendChild(base);

    // polyline connecting valid points
    if (valid.length > 1) {
      const dPath = pts.map((p, i) => {
        if (p.score == null) return null;
        const x = pad + i * dx;
        const y = (H - 14) - ((p.score / max) * (H - 28));
        return (i === 0 || pts[i - 1].score == null ? 'M' : 'L') + x.toFixed(1) + ' ' + y.toFixed(1);
      }).filter(Boolean).join(' ');
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', dPath);
      path.setAttribute('fill', 'none');
      path.setAttribute('stroke', '#c9a44c');
      path.setAttribute('stroke-width', '2');
      svg.appendChild(path);
    }

    pts.forEach((p, i) => {
      const x = pad + i * dx;
      if (p.score != null) {
        const y = (H - 14) - ((p.score / max) * (H - 28));
        const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        c.setAttribute('cx', x.toFixed(1)); c.setAttribute('cy', y.toFixed(1)); c.setAttribute('r', '3');
        c.setAttribute('fill', '#1a2942');
        svg.appendChild(c);
        const score = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        score.setAttribute('x', x.toFixed(1)); score.setAttribute('y', (y - 6).toFixed(1));
        score.setAttribute('text-anchor', 'middle');
        score.setAttribute('font-size', '9'); score.setAttribute('fill', '#1a2942');
        score.textContent = String(p.score);
        svg.appendChild(score);
      }
      const lbl = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      lbl.setAttribute('x', x.toFixed(1)); lbl.setAttribute('y', H - 2);
      lbl.setAttribute('text-anchor', 'middle');
      lbl.setAttribute('font-size', '9'); lbl.setAttribute('fill', '#3a3a3a');
      lbl.textContent = (p.month || '').slice(2);
      svg.appendChild(lbl);
    });
    return svg;
  }

  // ====================================================================
  //  SECTION 5 — COST TRACKERS
  // ====================================================================
  // Average revenue per user — $22 ops / $8 ARPU ≈ 3 subs to break even.
  // Aligned with the 100-subs / $10k-ARR milestone ($8.33/mo/sub).
  const ARPU_MONTHLY = 8;

  async function renderCosts() {
    const buildCol = $('#costs-build');
    const opsCol = $('#costs-ops');
    const burnSlot = $('#burn-banner');
    const mrrSlot = $('#mrr-chart');
    buildCol.innerHTML = ''; opsCol.innerHTML = ''; burnSlot.innerHTML = ''; mrrSlot.innerHTML = '';

    let data;
    try {
      const r = await fetch('/api/cost-summary');
      data = await r.json();
    } catch (e) {
      data = { ok: false };
    }

    // ----- LEFT: build costs to date -----
    const build = (data && data.build) || {
      elevenlabs: { spent: 0, characters: 0, note: 'set ELEVENLABS_API_KEY to populate' },
      kling:      { spent: 9.80, units_used: 0, note: 'manual: 100-pack baseline' },
      anthropic:  { spent: 0, note: 'manual entry (console screenshots)' },
      vercel:     { spent: 0, note: 'free tier at current scale' },
      domain:     { spent: 0, note: 'not registered yet' }
    };

    buildCol.appendChild(el('h3', { class: 'font-heraldic text-base text-navy mb-1' }, ['Build costs to date']));
    const rows = [
      ['ElevenLabs (voice)', build.elevenlabs.spent, build.elevenlabs.note || ((build.elevenlabs.characters || 0).toLocaleString() + ' chars')],
      ['Kling AI (video)',   build.kling.spent,      build.kling.note || (build.kling.units_used + ' units used')],
      ['Anthropic API',      build.anthropic.spent,  build.anthropic.note || ''],
      ['Vercel hosting',     build.vercel.spent,     build.vercel.note || ''],
      ['Domain registration', build.domain.spent,    build.domain.note || '']
    ];
    let buildTotal = 0;
    rows.forEach(([label, amt, note]) => {
      buildTotal += amt;
      buildCol.appendChild(el('div', { class: 'flex items-center justify-between text-sm border-b border-navy/5 py-1.5' }, [
        el('div', {}, [
          el('div', { class: 'text-navy' }, [label]),
          el('div', { class: 'text-[11px] text-stone/55' }, [note])
        ]),
        el('div', { class: 'font-mono text-navy' }, [fmtMoney(amt)])
      ]));
    });
    buildCol.appendChild(el('div', { class: 'flex items-center justify-between mt-2 pt-2 border-t-2 border-navy/20' }, [
      el('div', { class: 'font-semibold text-navy' }, ['Total spent to date']),
      el('div', { class: 'font-mono text-lg text-navy' }, [fmtMoney(buildTotal)])
    ]));

    // ----- RIGHT: operating costs + MRR -----
    const ops = (data && data.ops) || {
      ai_per_user: 0.40,
      subscribers: 0,
      hosting_monthly: 0,   // free tier till launch
      elevenlabs_monthly: 22,
      stripe_fee_pct: 2.9,
      stripe_fee_flat: 0.30,
      monthly_transactions: 0,
      monthly_revenue_assumption: 0
    };

    const aiBurn = ops.ai_per_user * ops.subscribers;
    const stripeFees = (ops.monthly_revenue_assumption * (ops.stripe_fee_pct / 100)) + (ops.monthly_transactions * ops.stripe_fee_flat);
    const monthlyOps = aiBurn + ops.hosting_monthly + ops.elevenlabs_monthly + stripeFees;

    opsCol.appendChild(el('h3', { class: 'font-heraldic text-base text-navy mb-1' }, ['Operating cost (live)']));
    const opsRows = [
      ['AI per-user burn (×' + ops.subscribers + ' subs)', aiBurn, fmtMoney(ops.ai_per_user) + '/user/mo'],
      ['Vercel hosting (Pro when triggered)', ops.hosting_monthly, ops.hosting_monthly ? 'Pro tier' : 'free tier'],
      ['ElevenLabs Creator (constant)', ops.elevenlabs_monthly, '$22/mo flat'],
      ['Stripe fees', stripeFees, ops.stripe_fee_pct + '% + ' + fmtMoney(ops.stripe_fee_flat) + ' × ' + ops.monthly_transactions]
    ];
    opsRows.forEach(([label, amt, note]) => {
      opsCol.appendChild(el('div', { class: 'flex items-center justify-between text-sm border-b border-navy/5 py-1.5' }, [
        el('div', {}, [
          el('div', { class: 'text-navy' }, [label]),
          el('div', { class: 'text-[11px] text-stone/55' }, [note])
        ]),
        el('div', { class: 'font-mono text-navy' }, [fmtMoney(amt)])
      ]));
    });
    opsCol.appendChild(el('div', { class: 'flex items-center justify-between mt-2 pt-2 border-t-2 border-navy/20' }, [
      el('div', { class: 'font-semibold text-navy' }, ['Monthly operating cost']),
      el('div', { class: 'font-mono text-lg text-navy' }, [fmtMoney(monthlyOps)])
    ]));

    // ----- BURN / BREAK-EVEN banner — the headline number for the section -----
    const breakEvenSubs = Math.ceil(monthlyOps / ARPU_MONTHLY);
    burnSlot.appendChild(el('div', { class: 'grid grid-cols-1 sm:grid-cols-2 gap-6 items-center' }, [
      el('div', {}, [
        el('div', { class: 'text-[10px] uppercase tracking-[0.3em] text-gold/80' }, ['Monthly burn']),
        el('div', { class: 'font-heraldic text-4xl text-gold mt-1' }, [fmtMoney(monthlyOps)]),
        el('div', { class: 'text-xs text-parchment/65 mt-1' }, ['Right now you cost ' + fmtMoney(monthlyOps) + '/mo to operate.'])
      ]),
      el('div', {}, [
        el('div', { class: 'text-[10px] uppercase tracking-[0.3em] text-gold/80' }, ['Break-even']),
        el('div', { class: 'font-heraldic text-4xl text-gold mt-1' }, [breakEvenSubs + ' subscriber' + (breakEvenSubs === 1 ? '' : 's')]),
        el('div', { class: 'text-xs text-parchment/65 mt-1' }, [
          fmtMoney(monthlyOps) + ' / ' + fmtMoney(ARPU_MONTHLY) + ' ARPU = ' + breakEvenSubs + ' to cover ops.'
        ])
      ])
    ]));

    // ----- MRR live + chart -----
    let mrr;
    try {
      const r = await fetch('/api/mrr');
      mrr = await r.json();
    } catch (e) {
      mrr = null;
    }

    const currentMrr = (mrr && mrr.current) || 0;
    const trailing  = (mrr && mrr.trailing) || [
      // 6-month placeholder zeros until Stripe wires up in Phase 3
      { month: '2025-12', mrr: 0 },
      { month: '2026-01', mrr: 0 },
      { month: '2026-02', mrr: 0 },
      { month: '2026-03', mrr: 0 },
      { month: '2026-04', mrr: 0 },
      { month: '2026-05', mrr: 0 }
    ];

    // Cumulative outflow = one-time build spend to date + this month's ops cost.
    // Gross profit = MRR minus the full outflow stack (not just monthlyOps in isolation).
    const grossProfit = currentMrr - (buildTotal + monthlyOps);
    const runwayDesc = currentMrr > 0
      ? 'Stop subscribing today → runway = (cash on hand ÷ ' + fmtMoney(monthlyOps) + '/mo). Wire cash-on-hand value to display.'
      : 'Pre-launch — runway calc activates once MRR > 0.';

    mrrSlot.appendChild(el('h3', { class: 'font-heraldic text-base text-navy mb-2' }, ['Revenue (MRR live)']));

    const stats = el('div', { class: 'grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3' }, [
      buildStat('Current MRR',     fmtMoney0(currentMrr), 'navy'),
      buildStat('Gross profit/mo', fmtMoney(grossProfit), grossProfit >= 0 ? 'emerald' : 'crimson',
                'MRR − (build $' + fmtMoney(buildTotal).slice(1) + ' + ops $' + fmtMoney(monthlyOps).slice(1) + ')'),
      buildStat('Subscribers',     String(ops.subscribers), 'navy')
    ]);
    mrrSlot.appendChild(stats);

    // simple SVG bar chart for trailing 6 months
    mrrSlot.appendChild(buildMrrSvg(trailing));

    if (!mrr || mrr.ok === false) {
      mrrSlot.appendChild(el('p', { class: 'text-xs text-stone/55 mt-2' }, [
        'STRIPE_SECRET_KEY not yet wired — showing placeholder zeros. Auto-populates from Stripe once Phase 3 ships.'
      ]));
    }
    mrrSlot.appendChild(el('p', { class: 'text-xs text-stone/55 mt-1' }, [runwayDesc]));
  }

  function buildStat(label, value, color, note) {
    const valueClass = color === 'emerald' ? 'text-emerald-700'
                     : color === 'crimson' ? 'text-crimson'
                     : 'text-navy';
    const children = [
      el('div', { class: 'text-[10px] uppercase tracking-widest text-stone/55' }, [label]),
      el('div', { class: 'font-heraldic text-xl ' + valueClass }, [value])
    ];
    if (note) {
      children.push(el('div', { class: 'text-[10px] text-stone/55 mt-0.5 leading-tight' }, [note]));
    }
    return el('div', { class: 'card !p-3' }, children);
  }

  function buildMrrSvg(series) {
    const W = 540, H = 120, pad = 28;
    const max = Math.max(1, ...series.map(s => s.mrr));
    const dx = (W - pad * 2) / Math.max(1, series.length - 1);

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.setAttribute('class', 'w-full h-32');

    // baseline
    const base = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    base.setAttribute('x1', pad); base.setAttribute('y1', H - pad);
    base.setAttribute('x2', W - pad); base.setAttribute('y2', H - pad);
    base.setAttribute('stroke', '#1a2942'); base.setAttribute('stroke-opacity', '0.2');
    svg.appendChild(base);

    // bars
    series.forEach((s, i) => {
      const x = pad + i * dx - 10;
      const h = ((H - pad * 2) * (s.mrr / max)) || 2;
      const y = (H - pad) - h;
      const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      rect.setAttribute('x', x); rect.setAttribute('y', y);
      rect.setAttribute('width', 20); rect.setAttribute('height', h);
      rect.setAttribute('fill', '#c9a44c'); rect.setAttribute('rx', '3');
      svg.appendChild(rect);

      const lbl = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      lbl.setAttribute('x', x + 10); lbl.setAttribute('y', H - 8);
      lbl.setAttribute('text-anchor', 'middle');
      lbl.setAttribute('font-size', '10');
      lbl.setAttribute('fill', '#3a3a3a');
      lbl.textContent = s.month.slice(2);
      svg.appendChild(lbl);
    });

    return svg;
  }

  // ====================================================================
  //  SECTION 5b — LEGAL & IP PROTECTION
  // ====================================================================
  //
  // Reads /api/legal-status which returns { catalog, action_state,
  // research, source }. Catalog is the static checklist; action_state
  // is per-id { done, ts } persisted in Vercel KV; research is the
  // optional uploaded trademark + domain JSON.
  //
  // Click any action-item checkbox to flip its done state. A small
  // "Upload Research" button (header) opens a JSON-paste modal that
  // POSTs to /api/legal-status with { op: 'upload_research' }.
  // ====================================================================

  let LEGAL_CACHE = null;

  async function fetchLegal() {
    const r = await fetch('/api/legal-status');
    if (!r.ok) throw new Error('legal-status ' + r.status);
    return r.json();
  }

  async function postLegal(body) {
    const r = await fetch('/api/legal-status', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    return r.json();
  }

  function legalStatusBadge(text, tone) {
    // tone: 'good' (green), 'warn' (yellow), 'bad' (crimson), 'mute' (stone)
    const toneClasses = {
      good: 'bg-emerald-50 text-emerald-700 border-emerald-300',
      warn: 'bg-amber-50 text-amber-700 border-amber-300',
      bad:  'bg-rose-50 text-rose-700 border-rose-300',
      mute: 'bg-stone-100 text-stone-600 border-stone-300'
    };
    const cls = toneClasses[tone] || toneClasses.mute;
    return el('span', { class: 'inline-block text-[10px] uppercase tracking-wider px-2 py-0.5 rounded border ' + cls }, [text]);
  }

  function openPatentDocModal(patent) {
    // patent.doc_url overrides the slug-based default
    const url = patent.doc_url || (patent.doc_slug ? '/patents/' + patent.doc_slug + '.txt' : null);
    const backdrop = el('div', {
      class: 'fixed inset-0 z-50 bg-navy/60 flex items-center justify-center p-4',
      onclick: (ev) => { if (ev.target === backdrop) document.body.removeChild(backdrop); }
    });
    const pre = el('pre', {
      class: 'w-full h-[60vh] overflow-auto font-mono text-[11px] leading-snug whitespace-pre-wrap bg-parchment/40 border border-navy/20 p-3 rounded'
    }, ['Loading…']);
    const card = el('div', { class: 'bg-white rounded-xl shadow-crest border border-navy/20 max-w-4xl w-full p-5' }, [
      el('div', { class: 'flex items-start justify-between gap-3 mb-2' }, [
        el('div', {}, [
          el('h3', { class: 'font-heraldic text-lg text-navy tracking-wider' }, [patent.name]),
          el('p', { class: 'text-xs text-stone/65 mt-0.5' }, [
            'Provisional patent application draft. ',
            url ? el('a', { href: url, target: '_blank', rel: 'noopener', class: 'underline text-navy hover:text-gold' }, ['open raw &#8599;']) : null
          ])
        ]),
        el('button', {
          type: 'button',
          class: 'text-stone/55 hover:text-navy text-xl leading-none px-2',
          onclick: () => document.body.removeChild(backdrop)
        }, [el('span', { html: '&times;' })])
      ]),
      pre,
      el('div', { class: 'flex justify-end gap-2 mt-3' }, [
        url ? el('a', {
          href: url,
          download: (patent.doc_slug || 'patent') + '.txt',
          class: 'px-3 py-1.5 text-sm rounded border border-navy/30 text-navy hover:bg-navy/5'
        }, ['Download .txt']) : null,
        el('button', {
          type: 'button',
          class: 'px-3 py-1.5 text-sm rounded bg-navy text-parchment hover:bg-navy-2',
          onclick: () => document.body.removeChild(backdrop)
        }, ['Close'])
      ])
    ]);
    backdrop.appendChild(card);
    document.body.appendChild(backdrop);
    if (url) {
      fetch(url).then(async (r) => {
        if (r.ok) pre.textContent = await r.text();
        else pre.textContent = 'Document not available yet (HTTP ' + r.status + '). The patent agent may still be drafting it — refresh in a few minutes.';
      }).catch((e) => { pre.textContent = 'Could not load document: ' + (e && e.message || e); });
    } else {
      pre.textContent = 'No document available for this patent yet. It will appear here once the patent agent finishes drafting and it is committed to /patents/.';
    }
  }

  function renderPatentsBlock(catalog, actionState) {
    if (!catalog.patents || !catalog.patents.length) return null;
    const rows = catalog.patents.map((p) => {
      const overrideFiled = actionState && actionState[p.id] && actionState[p.id].done;
      const filed = overrideFiled || p.status_filed;
      const built = p.status_built;

      const badges = [];
      badges.push(legalStatusBadge(built ? 'built' : 'phase 2 build', built ? 'good' : 'mute'));
      badges.push(legalStatusBadge(filed ? 'filed' : 'file', filed ? 'good' : 'warn'));

      const meta = [];
      if (p.live_status)        meta.push(el('div', {}, ['Status: ' + p.live_status]));
      if (p.priority_date)      meta.push(el('div', {}, ['Priority date: ' + p.priority_date + (p.priority_ref ? ' (' + p.priority_ref + ')' : '')]));
      if (p.estimated_build)    meta.push(el('div', {}, ['Estimated build: ' + p.estimated_build]));
      if (p.filing_cost_diy != null) {
        meta.push(el('div', {}, ['Filing cost: ~' + fmtMoney0(p.filing_cost_diy) + ' DIY or ' + fmtMoney0(p.filing_cost_attorney) + ' with attorney']));
      }
      if (p.action)             meta.push(el('div', { class: 'text-stone/85 font-medium' }, ['Action: ' + p.action]));

      const viewBtn = (p.doc_slug || p.doc_url)
        ? el('button', {
            type: 'button',
            class: 'text-xs px-2.5 py-1 rounded border border-navy/30 text-navy hover:bg-navy hover:text-parchment transition',
            title: 'Open the provisional patent application draft',
            onclick: () => openPatentDocModal(p)
          }, [el('span', { html: '&#128196; View Application' })])
        : el('span', { class: 'text-[10px] uppercase tracking-wider text-stone/45' }, ['doc pending']);

      const toggleBox = el('span', {
        class: 'inline-flex items-center justify-center w-5 h-5 rounded border-2 shrink-0 mt-0.5 cursor-pointer ' +
               (filed
                 ? 'bg-emerald-600 border-emerald-700 text-white'
                 : 'bg-white border-navy/40 text-transparent'),
        html: filed ? '&check;' : '&nbsp;',
        title: filed ? 'Marked as filed — click to unmark' : 'Mark as filed',
        onclick: async (ev) => {
          ev.stopPropagation();
          try {
            const resp = await postLegal({ op: 'toggle', id: p.id });
            if (resp && resp.ok) { LEGAL_CACHE = null; renderLegal(); }
            else alert('Could not save: ' + (resp && resp.error || 'unknown'));
          } catch (e) { alert('Network error saving filed-state.'); }
        }
      });

      return el('div', { class: 'py-3 border-b border-navy/5 last:border-0' }, [
        el('div', { class: 'flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2' }, [
          el('div', { class: 'flex items-start gap-3 min-w-0' }, [
            toggleBox,
            el('div', { class: 'min-w-0' }, [
              el('div', { class: 'font-semibold text-navy' }, [
                p.name,
                p.subtitle ? el('span', { class: 'font-normal text-stone/70 italic ml-1' }, ['(' + p.subtitle + ')']) : null
              ]),
              el('div', { class: 'flex flex-wrap gap-1.5 mt-1' }, badges)
            ])
          ]),
          el('div', { class: 'shrink-0' }, [viewBtn])
        ]),
        el('div', { class: 'pl-8 text-xs text-stone/75 space-y-0.5 mt-2' }, meta)
      ]);
    });

    const notes = (catalog.patents_summary && catalog.patents_summary.notes) || [];
    return el('div', { class: 'card' }, [
      el('h3', { class: 'font-heraldic text-base text-navy tracking-wider mb-2' }, ['PROVISIONAL PATENTS']),
      el('p', { class: 'text-xs text-stone/65 mb-2' }, ['Lock Patent Pending status for 12 months on the two strongest novelties; trade-secret the rest.']),
      el('div', {}, rows),
      notes.length
        ? el('div', { class: 'mt-3 pt-3 border-t border-navy/10' }, [
            el('h5', { class: 'text-[10px] uppercase tracking-widest text-stone/55 mb-1' }, ['Strategy notes']),
            el('ul', { class: 'list-disc list-inside text-xs text-stone/75 space-y-0.5' },
              notes.map((n) => el('li', {}, [n])))
          ])
        : null
    ]);
  }

  function renderTrademarksBlock(catalog, research) {
    // research.trademarks may map { [id]: { available, recommendation, ... } }
    const rByName = (research && research.trademarks) || {};
    const rows = catalog.trademarks.map((tm) => {
      const r = rByName[tm.id] || rByName[tm.name] || null;
      const d = tm.default || {};
      const researched = (r && (r.researched === true || r.available != null)) || d.researched;
      const filed = (r && r.filed === true) || d.filed;
      const badges = [];
      if (researched) badges.push(legalStatusBadge('researched', 'good'));
      else if (tm.id === 'tm-griffin-hall-logo') badges.push(legalStatusBadge('not yet designed', 'mute'));
      else badges.push(legalStatusBadge('pending', 'warn'));
      badges.push(legalStatusBadge(filed ? 'filed' : 'not filed', filed ? 'good' : 'bad'));

      return el('div', { class: 'flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 py-2 border-b border-navy/5 last:border-0' }, [
        el('div', { class: 'min-w-0' }, [
          el('div', { class: 'font-semibold text-navy' }, [tm.name]),
          tm.note ? el('div', { class: 'text-xs text-stone/60' }, [tm.note]) : null
        ]),
        el('div', { class: 'flex flex-wrap gap-1.5' }, badges)
      ]);
    });

    const sum = catalog.trademark_summary || {};
    return el('div', { class: 'card' }, [
      el('h3', { class: 'font-heraldic text-base text-navy tracking-wider mb-2' }, ['TRADEMARKS']),
      el('div', {}, rows),
      el('div', { class: 'mt-3 pt-3 border-t border-navy/10 text-xs text-stone/75 space-y-0.5' }, [
        el('div', {}, ['Estimated cost to file all: ' + fmtMoney0(sum.estimated_filing_cost || 0) + ' — ' + (sum.cost_basis || '')]),
        sum.priority ? el('div', { class: 'text-stone/85 font-medium' }, ['Recommended priority: ' + sum.priority]) : null
      ])
    ]);
  }

  function renderDomainsBlock(catalog, research) {
    const rByName = (research && research.domains) || {};
    const rows = catalog.domains.map((d) => {
      const r = rByName[d.id] || rByName[d.name] || null;
      const avail = (r && r.availability) || d.default.availability;
      let badge;
      if (avail === 'available')       badge = legalStatusBadge('available', 'good');
      else if (avail === 'taken')       badge = legalStatusBadge('taken', 'bad');
      else if (avail === 'premium')     badge = legalStatusBadge('premium / aftermarket', 'warn');
      else if (avail === 'owned')       badge = legalStatusBadge('owned', 'good');
      else                              badge = legalStatusBadge('unknown', 'mute');

      return el('div', { class: 'flex items-center justify-between gap-2 py-1.5 border-b border-navy/5 last:border-0' }, [
        el('div', { class: 'font-mono text-sm text-navy' }, [d.name]),
        el('div', { class: 'flex items-center gap-2' }, [
          (r && r.price != null) ? el('span', { class: 'text-xs text-stone/65 font-mono' }, ['$' + r.price]) : null,
          badge
        ])
      ]);
    });

    const sum = catalog.domain_summary || {};
    const researchNote = research && research.domains
      ? 'Research data loaded — uploaded ' + (research._uploaded_at ? research._uploaded_at.slice(0, 10) : '?')
      : 'Domain check pending';

    return el('div', { class: 'card' }, [
      el('h3', { class: 'font-heraldic text-base text-navy tracking-wider mb-2' }, ['DOMAINS']),
      el('div', {}, rows),
      el('div', { class: 'mt-3 pt-3 border-t border-navy/10 text-xs text-stone/75 space-y-0.5' }, [
        el('div', {}, ['Total recommended purchase: ~' + fmtMoney0(sum.estimated_annual_cost || 0) + '/year (' + (sum.cost_basis || '') + ')']),
        el('div', { class: 'italic text-stone/60' }, [researchNote])
      ])
    ]);
  }

  function renderCopyrightBlock(catalog) {
    const rows = catalog.copyright.map((cr) => {
      const status = cr.default.status;
      let badge;
      if (status === 'protected')   badge = legalStatusBadge('protected', 'good');
      else if (status === 'filed')   badge = legalStatusBadge('filed', 'good');
      else                            badge = legalStatusBadge('none filed', 'warn');
      return el('div', { class: 'flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 py-2 border-b border-navy/5 last:border-0' }, [
        el('div', { class: 'min-w-0' }, [
          el('div', { class: 'font-semibold text-navy' }, [cr.name]),
          cr.note ? el('div', { class: 'text-xs text-stone/60' }, [cr.note]) : null
        ]),
        badge
      ]);
    });
    const sum = catalog.copyright_summary || {};
    return el('div', { class: 'card' }, [
      el('h3', { class: 'font-heraldic text-base text-navy tracking-wider mb-2' }, ['COPYRIGHT REGISTRATIONS']),
      el('div', {}, rows),
      el('div', { class: 'mt-3 pt-3 border-t border-navy/10 text-xs text-stone/75 space-y-0.5' }, [
        el('div', {}, ['Per-lesson cost: ' + fmtMoney0(sum.estimated_individual_cost || 0) + ' (' + (sum.individual_basis || '') + ')']),
        el('div', { class: 'text-stone/85 font-medium' }, ['Batch as collection: ' + fmtMoney0(sum.estimated_batch_cost || 0) + ' (' + (sum.batch_basis || '') + ') ← recommended'])
      ])
    ]);
  }

  function renderComplianceBlock(catalog) {
    const labelFor = (s) => {
      switch (s) {
        case 'not_drafted':     return ['not drafted', 'bad'];
        case 'pending_review':  return ['pending review', 'warn'];
        case 'not_implemented': return ['not implemented', 'bad'];
        case 'drafted':         return ['drafted', 'good'];
        case 'done':            return ['done', 'good'];
        default:                return [s, 'mute'];
      }
    };
    const rows = catalog.compliance.map((c) => {
      const [text, tone] = labelFor(c.default.status);
      return el('div', { class: 'flex items-center justify-between gap-2 py-2 border-b border-navy/5 last:border-0' }, [
        el('div', { class: 'min-w-0 flex items-center gap-2' }, [
          c.priority ? el('span', { class: 'text-[10px] uppercase tracking-wider font-bold text-crimson' }, ['PRIORITY']) : null,
          el('div', { class: 'font-semibold text-navy' }, [c.name])
        ]),
        legalStatusBadge(text, tone)
      ]);
    });
    return el('div', { class: 'card' }, [
      el('h3', { class: 'font-heraldic text-base text-navy tracking-wider mb-2' }, ['COMPLIANCE & POLICIES']),
      el('div', {}, rows)
    ]);
  }

  function renderActionItemsBlock(catalog, actionState) {
    const groups = ['this_week', 'next_30_days', 'phase2'];
    const groupNodes = groups.map((gk) => {
      const grp = catalog.action_items[gk];
      if (!grp) return null;
      const itemRows = grp.items.map((it) => {
        const done = !!(actionState && actionState[it.id] && actionState[it.id].done);
        const box = el('span', {
          class: 'inline-flex items-center justify-center w-5 h-5 rounded border-2 ' +
                 (done
                   ? 'bg-emerald-600 border-emerald-700 text-white'
                   : 'bg-white border-navy/40 text-transparent') +
                 ' shrink-0',
          html: done ? '&check;' : '&nbsp;'
        });
        const costText = it.cost_note
          ? it.cost_note
          : (it.cost ? '(' + fmtMoney0(it.cost) + ')' : '');
        const row = el('div', {
          class: 'flex items-start gap-3 py-1.5 cursor-pointer hover:bg-parchment/60 rounded px-2 -mx-2 transition',
          onclick: async (ev) => {
            ev.preventDefault();
            row.style.opacity = '0.55';
            try {
              const resp = await postLegal({ op: 'toggle', id: it.id });
              if (resp && resp.ok) {
                LEGAL_CACHE = null;
                renderLegal();
              } else {
                alert('Could not save: ' + (resp && resp.error || 'unknown error') +
                      (resp && resp.error === 'kv_not_configured'
                       ? '\n\nVercel KV is not yet wired to this dashboard. Check state can be toggled once KV_REST_API_URL / KV_REST_API_TOKEN are set in Vercel project env.'
                       : ''));
                row.style.opacity = '';
              }
            } catch (e) {
              row.style.opacity = '';
              alert('Network error saving check state.');
            }
          }
        }, [
          box,
          el('div', { class: 'flex-1 min-w-0' }, [
            el('div', { class: 'text-sm ' + (done ? 'line-through text-stone/55' : 'text-navy') }, [it.label])
          ]),
          costText
            ? el('div', { class: 'text-xs text-stone/65 font-mono shrink-0' }, [costText])
            : null
        ]);
        return row;
      });
      return el('div', { class: 'mb-4 last:mb-0' }, [
        el('div', { class: 'flex items-center justify-between mb-2' }, [
          el('h4', { class: 'font-heraldic text-sm text-navy tracking-wider' }, [grp.label]),
          grp.estimated_cost != null
            ? el('span', { class: 'text-xs text-stone/60' }, [
                'estimated ' + fmtMoney0(grp.estimated_cost) + (grp.cost_label ? ' — ' + grp.cost_label : '')
              ])
            : null
        ]),
        el('div', { class: 'space-y-0.5' }, itemRows)
      ]);
    }).filter(Boolean);

    return el('div', { class: 'card' }, [
      el('h3', { class: 'font-heraldic text-base text-navy tracking-wider mb-3' }, ['ACTION ITEMS']),
      el('div', {}, groupNodes)
    ]);
  }

  function renderStrategicNotesBlock(catalog) {
    if (!catalog.strategic_notes || !catalog.strategic_notes.length) return null;
    return el('div', { class: 'rounded-lg border border-gold/40 bg-gold/5 px-4 py-3' }, [
      el('div', { class: 'font-heraldic text-sm text-gold-dim tracking-wider mb-1' }, ['STRATEGIC NOTES']),
      el('div', { class: 'space-y-1 text-sm text-stone/85' },
        catalog.strategic_notes.map((n) => el('p', {}, [n]))
      )
    ]);
  }

  function openUploadResearchModal() {
    const backdrop = el('div', {
      class: 'fixed inset-0 z-50 bg-navy/60 flex items-center justify-center p-4',
      onclick: (ev) => { if (ev.target === backdrop) document.body.removeChild(backdrop); }
    });
    const ta = el('textarea', {
      class: 'w-full h-64 font-mono text-xs p-3 border border-navy/30 rounded bg-parchment/40 focus:outline-none focus:ring-2 focus:ring-gold',
      placeholder: '{\n  "trademarks": { "tm-griffin-hall": { "researched": true, "available": true } },\n  "domains":    { "dom-griffinhall-com": { "availability": "available", "price": 12 } }\n}'
    });
    const errBox = el('div', { class: 'text-xs text-crimson mt-2 min-h-[1em]' });
    const card = el('div', { class: 'bg-white rounded-xl shadow-crest border border-navy/20 max-w-2xl w-full p-5' }, [
      el('h3', { class: 'font-heraldic text-lg text-navy tracking-wider mb-1' }, ['Upload Research JSON']),
      el('p', { class: 'text-xs text-stone/65 mb-3' }, [
        'Paste the merged trademark / domain research payload. Stored under KV key ',
        el('code', { class: 'bg-parchment px-1 rounded' }, ['legal_research']),
        ' and merged on top of any prior upload.'
      ]),
      ta,
      errBox,
      el('div', { class: 'flex justify-end gap-2 mt-3' }, [
        el('button', {
          type: 'button',
          class: 'px-3 py-1.5 text-sm rounded border border-navy/30 text-navy hover:bg-navy/5',
          onclick: () => document.body.removeChild(backdrop)
        }, ['Cancel']),
        el('button', {
          type: 'button',
          class: 'px-3 py-1.5 text-sm rounded bg-navy text-parchment hover:bg-navy-2',
          onclick: async () => {
            errBox.textContent = '';
            let parsed;
            try { parsed = JSON.parse(ta.value || '{}'); }
            catch (e) { errBox.textContent = 'Invalid JSON: ' + e.message; return; }
            if (!parsed || typeof parsed !== 'object') { errBox.textContent = 'Payload must be a JSON object.'; return; }
            try {
              const resp = await postLegal({ op: 'upload_research', payload: parsed });
              if (resp && resp.ok) {
                document.body.removeChild(backdrop);
                LEGAL_CACHE = null;
                renderLegal();
              } else {
                errBox.textContent = 'Upload failed: ' + (resp && resp.error || 'unknown');
              }
            } catch (e) { errBox.textContent = 'Network error: ' + e.message; }
          }
        }, ['Upload'])
      ])
    ]);
    backdrop.appendChild(card);
    document.body.appendChild(backdrop);
    ta.focus();
  }

  async function renderLegal() {
    const root = $('#legal-canvas');
    if (!root) return;
    root.innerHTML = '';
    root.appendChild(el('div', { class: 'text-sm text-stone/55 italic' }, ['Loading legal status…']));

    let data;
    try { data = LEGAL_CACHE || (LEGAL_CACHE = await fetchLegal()); }
    catch (e) {
      root.innerHTML = '';
      root.appendChild(el('div', { class: 'text-sm text-crimson' }, ['Could not load /api/legal-status: ' + (e && e.message || e)]));
      return;
    }

    const catalog = data.catalog || {};
    const research = data.research || null;
    const actionState = data.action_state || {};

    // Source badge in header
    const badge = $('#legal-source-badge');
    if (badge) {
      if (data.kv_configured) {
        badge.textContent = data.source === 'kv' ? 'KV connected' : 'KV ready';
        badge.classList.remove('hidden');
      } else {
        badge.textContent = 'KV not configured';
        badge.classList.remove('hidden');
        badge.classList.remove('bg-gold/15', 'text-gold-dim', 'border-gold/40');
        badge.classList.add('bg-rose-50', 'text-rose-700', 'border-rose-300');
      }
    }

    const uploadBtn = $('#legal-upload-btn');
    if (uploadBtn && !uploadBtn.__wired) {
      uploadBtn.addEventListener('click', openUploadResearchModal);
      uploadBtn.__wired = true;
    }

    root.innerHTML = '';

    // 0. Provisional Patents (full-width, ahead of Trademarks)
    const patentsBlock = renderPatentsBlock(catalog, actionState);
    if (patentsBlock) root.appendChild(patentsBlock);

    // Top: 2-col grid -> Trademarks + Domains
    root.appendChild(el('div', { class: 'grid grid-cols-1 lg:grid-cols-2 gap-5' }, [
      renderTrademarksBlock(catalog, research),
      renderDomainsBlock(catalog, research)
    ]));

    // Middle: 2-col grid -> Copyright + Compliance
    root.appendChild(el('div', { class: 'grid grid-cols-1 lg:grid-cols-2 gap-5' }, [
      renderCopyrightBlock(catalog),
      renderComplianceBlock(catalog)
    ]));

    // Action items full width
    root.appendChild(renderActionItemsBlock(catalog, actionState));

    // Strategic notes
    const notes = renderStrategicNotesBlock(catalog);
    if (notes) root.appendChild(notes);
  }

  // ====================================================================
  //  SECTION 7 — USAGE ANALYTICS + HEATMAP
  // ====================================================================
  async function renderAnalytics() {
    const root = $('#analytics-canvas');
    root.innerHTML = '';

    let data;
    try {
      const r = await fetch('/api/analytics');
      data = await r.json();
    } catch (e) {
      data = null;
    }

    const placeholder = !data || data.ok === false;

    if (placeholder) {
      root.appendChild(el('div', { class: 'border border-gold/40 bg-gold/5 rounded p-3 text-sm text-stone/80' }, [
        el('strong', {}, ['Analytics not wired yet  —  ']),
        'install Plausible or Posthog in the kid app (bullet05887/griffin-hall), then set PLAUSIBLE_API_KEY ' +
        '(or POSTHOG_API_KEY) on this Vercel project. Numbers below are placeholders so you can see the layout.'
      ]));
    }

    const a = (data && data.analytics) || {
      dau: 0, wau: 0, mau: 0,
      sessions_per_user: 0,
      per_hall: HALLS.map(h => ({ key: h.key, title: h.title, engagement: 0, completion: 0, time_avg: 0 })),
      sokrates: { conversations: 0, avg_length: 0, top_questions: [] },
      cold_zones: [],
      heatmap: HALLS.map((h, i) => ({ key: h.key, title: h.title, weeks: new Array(12).fill(0) }))
    };

    // ----- KPI strip -----
    const kpis = el('div', { class: 'grid grid-cols-2 sm:grid-cols-4 gap-3' }, [
      buildStat('Daily active',   String(a.dau), 'navy'),
      buildStat('Weekly active',  String(a.wau), 'navy'),
      buildStat('Monthly active', String(a.mau), 'navy'),
      buildStat('Sessions / user', (Math.round(a.sessions_per_user * 10) / 10).toString(), 'navy')
    ]);
    root.appendChild(kpis);

    // ----- Per-Hall tiles -----
    const tiles = el('div', { class: 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3' });
    a.per_hall.forEach((h) => {
      tiles.appendChild(el('div', { class: 'card' }, [
        el('div', { class: 'flex items-center justify-between mb-1' }, [
          el('h4', { class: 'font-semibold text-navy text-sm' }, [h.title]),
          el('span', { class: 'text-[10px] text-stone/55' }, [h.engagement + '% engaged'])
        ]),
        el('div', { class: 'bar-outer' }, [
          el('div', { class: 'bar-inner', style: 'width:' + h.engagement + '%' })
        ]),
        el('div', { class: 'flex justify-between text-[11px] text-stone/60 mt-1' }, [
          el('span', {}, ['Quiz: ' + h.completion + '%']),
          el('span', {}, [(Math.round(h.time_avg / 6) / 10) + ' min avg'])
        ])
      ]));
    });
    root.appendChild(tiles);

    // ----- Heatmap (12-week per-hall) -----
    const heatHdr = el('h4', { class: 'font-heraldic text-base text-navy mt-1' }, ['Engagement heatmap (last 12 weeks)']);
    root.appendChild(heatHdr);

    const heatBox = el('div', { class: 'overflow-x-auto' });
    const tbl = el('div', { class: 'grid gap-1', style: 'grid-template-columns: 130px repeat(12, minmax(20px, 1fr));' });
    // header row
    tbl.appendChild(el('div', {}, ['']));
    for (let w = 0; w < 12; w++) tbl.appendChild(el('div', { class: 'text-[9px] text-stone/55 text-center' }, ['w' + (w + 1)]));
    // body
    a.heatmap.forEach((row) => {
      tbl.appendChild(el('div', { class: 'text-xs text-navy' }, [row.title]));
      row.weeks.forEach((v) => {
        const cell = el('div', { class: 'heat-cell', title: v + '%' });
        // 0..100 to alpha
        const alpha = Math.max(0.08, Math.min(0.92, v / 100));
        cell.style.background = 'rgba(201,164,76,' + alpha + ')';
        tbl.appendChild(cell);
      });
    });
    heatBox.appendChild(tbl);
    root.appendChild(heatBox);

    // ----- Cold zones + Sokrates -----
    const colSplit = el('div', { class: 'grid grid-cols-1 lg:grid-cols-2 gap-3 pt-2' }, [
      el('div', { class: 'card' }, [
        el('h4', { class: 'font-semibold text-navy mb-2' }, ['Cold zones (engagement < 30%)']),
        a.cold_zones.length
          ? el('ul', { class: 'list-disc list-inside text-sm space-y-1 text-stone/85' },
              a.cold_zones.map((z) => el('li', {}, [z.lesson + '  —  ' + z.engagement + '%'])))
          : el('div', { class: 'text-sm text-stone/55' }, ['None flagged (data may be empty pre-launch).'])
      ]),
      el('div', { class: 'card' }, [
        el('h4', { class: 'font-semibold text-navy mb-2' }, ['Sokrates AI']),
        el('div', { class: 'text-sm text-stone' }, [
          el('div', {}, ['Conversations: ' + a.sokrates.conversations]),
          el('div', {}, ['Avg length: ' + a.sokrates.avg_length + ' turns'])
        ]),
        el('h5', { class: 'text-xs uppercase tracking-widest text-stone/55 mt-2 mb-1' }, ['Top 10 questions']),
        a.sokrates.top_questions.length
          ? el('ol', { class: 'list-decimal list-inside text-sm space-y-0.5 text-stone/85' },
              a.sokrates.top_questions.slice(0, 10).map((q) => el('li', {}, [q])))
          : el('div', { class: 'text-sm text-stone/55' }, ['No conversations yet.'])
      ])
    ]);
    root.appendChild(colSplit);
  }

  // ====================================================================
  //  BOOT
  // ====================================================================
  function refreshAll() {
    renderHierarchy();
    renderRoadmap();
    renderBuildStatus();
    renderAcquisitionReadiness();
    renderGoals();
    renderLegal();
    renderCosts();
    renderAnalytics();
    document.getElementById('footer-stamp').textContent = fmtDate(new Date());
  }

  document.addEventListener('DOMContentLoaded', () => {
    refreshAll();
    // auto-refresh build-status every 60s
    setInterval(() => { renderBuildStatus(); }, 60000);
  });
})();
