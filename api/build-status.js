// =====================================================================
// /api/build-status — Live GitHub + Vercel snapshot for the kid app.
//
// Query params:
//   ?repo=owner/name        default: bullet05887/griffin-hall
//   ?project=<vercel-slug>  default: griffin-hall
//
// Env vars (Vercel project settings):
//   GITHUB_TOKEN   read-only PAT (repo:read)
//   VERCEL_TOKEN   account-scoped token, read access to deployments
//   VERCEL_TEAM_ID (optional) if the kid app lives in a team scope
//
// Response shape:
//   { ok, github: { default_branch, stars, open_issues, latest_commit: {...} },
//     vercel: { latest: { state, url, ago } },
//     activity: [ { kind, when, summary } ] }
// =====================================================================

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 's-maxage=30, stale-while-revalidate=120');

  const repo    = (req.query && req.query.repo)    || 'bullet05887/griffin-hall';
  const project = (req.query && req.query.project) || 'griffin-hall';

  const GH = process.env.GITHUB_TOKEN || '';
  const VC = process.env.VERCEL_TOKEN || '';
  const VC_TEAM = process.env.VERCEL_TEAM_ID || '';

  const out = { ok: true, github: null, vercel: null, activity: [] };

  // ---- GitHub ----
  if (GH) {
    try {
      const repoInfo = await ghFetch('https://api.github.com/repos/' + repo, GH);
      const commits  = await ghFetch('https://api.github.com/repos/' + repo + '/commits?per_page=10', GH);
      if (repoInfo && !repoInfo.message) {
        out.github = {
          default_branch: repoInfo.default_branch,
          stars: repoInfo.stargazers_count,
          open_issues: repoInfo.open_issues_count,
          latest_commit: null
        };
      }
      if (Array.isArray(commits) && commits.length) {
        const c = commits[0];
        out.github = out.github || {};
        out.github.latest_commit = {
          sha: c.sha,
          author: (c.commit && c.commit.author && c.commit.author.name) || (c.author && c.author.login) || '',
          message: ((c.commit && c.commit.message) || '').split('\n')[0],
          date: c.commit && c.commit.author && c.commit.author.date
        };
        // last 7 days of commits → activity feed
        const cutoff = Date.now() - 7 * 86400 * 1000;
        commits.forEach((x) => {
          const d = x.commit && x.commit.author && x.commit.author.date;
          if (!d) return;
          if (new Date(d).getTime() < cutoff) return;
          out.activity.push({
            kind: 'commit',
            when: d,
            summary: (x.commit.message || '').split('\n')[0] + '  —  ' +
                     ((x.commit.author && x.commit.author.name) || '')
          });
        });
      }
    } catch (e) {
      out.github_error = String(e && e.message || e);
    }
  }

  // ---- Vercel ----
  if (VC) {
    try {
      const teamQS = VC_TEAM ? ('&teamId=' + encodeURIComponent(VC_TEAM)) : '';
      const url = 'https://api.vercel.com/v6/deployments?app=' + encodeURIComponent(project) + '&limit=5' + teamQS;
      const j = await vcFetch(url, VC);
      if (j && Array.isArray(j.deployments) && j.deployments.length) {
        const latest = j.deployments[0];
        out.vercel = {
          latest: {
            state: latest.state || latest.readyState,
            url: latest.url,
            ago: timeAgo(latest.created || latest.createdAt)
          }
        };
        const cutoff = Date.now() - 7 * 86400 * 1000;
        j.deployments.forEach((d) => {
          const t = d.created || d.createdAt;
          if (!t || new Date(t).getTime() < cutoff) return;
          out.activity.push({
            kind: 'deploy',
            when: new Date(t).toISOString(),
            summary: 'Vercel deploy → ' + (d.url || '(no url)') + '  —  ' + (d.state || d.readyState || '')
          });
        });
      }
    } catch (e) {
      out.vercel_error = String(e && e.message || e);
    }
  }

  // sort activity desc
  out.activity.sort((a, b) => new Date(b.when) - new Date(a.when));

  res.statusCode = 200;
  return res.end(JSON.stringify(out));
};

async function ghFetch(url, token) {
  const r = await fetch(url, {
    headers: {
      Authorization: 'Bearer ' + token,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'griffin-exec-dashboard'
    }
  });
  if (!r.ok) {
    return { message: 'GitHub ' + r.status + ' for ' + url };
  }
  return r.json();
}

async function vcFetch(url, token) {
  const r = await fetch(url, {
    headers: { Authorization: 'Bearer ' + token }
  });
  if (!r.ok) throw new Error('Vercel ' + r.status);
  return r.json();
}

function timeAgo(d) {
  if (!d) return '';
  const t = (typeof d === 'number') ? d : new Date(d).getTime();
  const diff = Date.now() - t;
  const mins = Math.round(diff / 60000);
  if (mins < 1)   return 'just now';
  if (mins < 60)  return mins + ' min ago';
  const hrs = Math.round(mins / 60);
  if (hrs < 24)   return hrs + ' hr ago';
  const days = Math.round(hrs / 24);
  return days + ' day' + (days === 1 ? '' : 's') + ' ago';
}
