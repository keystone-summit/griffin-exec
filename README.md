# Griffin Hall Executive Dashboard

John's command-center for the parent brand and the Griffin Hall family of products.

**Live URL:** https://griffin-exec-dashboard.vercel.app
**Repo:** https://github.com/bullet05887/griffin-exec-dashboard

This is a **separate** project from the kid-facing Griffin Hall app at `bullet05887/griffin-hall`. Do not touch that repo from this codebase.

## Sections

1. **Hierarchy Visual** — parent brand → Griffin Hall (active) → 5 sub-halls + Sokrates AI, with future Halls (Lion's, Forge, Phoenix) greyed out.
2. **Phase Roadmap** — 5-phase horizontal timeline (MVP → Sokrates → Branding+Login+Payment → Public Launch → Scale).
3. **Live Build Status** — GitHub + Vercel API pulls for `bullet05887/griffin-hall`.
4. **Auto-Tracked Goals** — countdown timers + on-track indicators against marketing-plan deadlines.
5. **Cost Trackers** — build costs to date (left) + operating cost + MRR projection (right).
6. **Usage Analytics + Engagement Heatmap** — Plausible/Posthog placeholder until wired.

## Stack

- Vanilla HTML + Tailwind (CDN) + vanilla JS — same pattern as the OsteoStrong Executive Dashboard
- Recharts via standalone CDN for charts
- Vercel serverless functions (`/api/*`) for token-protected upstream calls
- Heraldic palette: navy `#1a2942`, gold `#c9a44c`, parchment `#f4ecd8`, crimson `#9b2226`

## Environment variables

Set on the Vercel project (Production + Preview):

| Var                  | Purpose                                            |
|----------------------|----------------------------------------------------|
| `GITHUB_TOKEN`       | Read-only token for the kid-app repo + deploys    |
| `VERCEL_TOKEN`       | Read deployment status for `griffin-hall`          |
| `VERCEL_TEAM_ID`     | Optional, if the project sits inside a team scope |
| `ANTHROPIC_API_KEY`  | Future: read API spend (manual entry until wired)  |
| `STRIPE_SECRET_KEY`  | Phase 3: read MRR (placeholder until launch)       |
| `PLAUSIBLE_API_KEY`  | Phase 2: read engagement (placeholder until wired) |

## Local dev

```
npx vercel dev
```

Or just open `index.html` in a browser (API calls fall through to placeholder data when serverless endpoints are unavailable).
