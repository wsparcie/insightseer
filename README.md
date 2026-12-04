# Insightseer

See which of your GitHub repositories people actually care about. Sign in with GitHub and Insightseer ranks the
repositories you can access by influence, shows how fast each one is gaining stars, how many forks turn into real
work, and the traffic GitHub only shows to owners.

- **Influence ranking**: a score from stars, forks, watchers and 14-day views and unique visitors. The weights are
  in [`src/lib/score.ts`](src/lib/score.ts) and shown on the page.
- **Repositories you choose**: private and public, yours and your organisations'. The `repo` OAuth scope is the
  only way GitHub lets an app *read* private repositories (it also grants write, but Insightseer only reads). Use
  the selector above the dashboard to rank all of them, just yours, or a single organisation.
- **Star velocity**: stars a week and momentum (the last 30 days against the 30 before), from the timestamps of
  the newest stars, plus a cumulative **growth** chart.
- **Forks per star**: how much of the interest turns into people building on the work.
- **Traffic**: page views, unique visitors and clones a day from the `/repos/{owner}/{repo}/traffic/*` endpoints.
  The last 14 days come from GitHub; earlier days come from a daily snapshot Insightseer keeps in its cache.
- **Languages**: the spread of code across your repositories.
- **Repositories compared**: weekly stars for the most-starred repositories side by side.
- **Your GitHub profile**: followers, following, public and private repositories and gists, disk usage, two-factor
  auth status, the stars you have earned, and the organisations you belong to.
- **GitHub stats**: all-time commits, pull requests and issues (from the Search API), plus the repositories you have
  starred and watch.
- **Contribution activity**: the last year of contributions as a GitHub-style heatmap, with the breakdown GitHub
  shows on a profile — commits, pull requests, reviews, issues and repositories contributed to.
- **Export and share**: download the ranking as CSV, or open it as a shareable image (SVG).

## Stack

Next.js (App Router) and TypeScript, NextAuth.js (GitHub OAuth), the GitHub REST API, Redis for the cache,
Recharts. There is no database, snapshots live in the same cache. Forks are left out of the ranking, and details
(traffic, clones, star history, languages) are fetched for the 30 most-starred repositories to stay far from
GitHub's 5,000 requests an hour. The profile and organisations come from `/user` and `/user/orgs`, the contribution
heatmap and starred/watching counts from one GraphQL `contributionsCollection` query, and the all-time totals from
the Search API (which has its own, tighter rate limit, so they are cached for a day).

## Run it

1. Create an OAuth App at <https://github.com/settings/developers> with the callback URL
   `http://localhost:3000/api/auth/callback/github`.
2. Copy `.env.example` to `.env.local` and fill in `GITHUB_ID`, `GITHUB_SECRET` and `NEXTAUTH_SECRET`
   (`openssl rand -base64 32`).
3. `npm ci && npm run dev`, then open <http://localhost:3000>.

`REDIS_URL` is optional: without it the cache lives in the process.

## How it treats your data

The OAuth scopes are `read:user` and `repo`. The GitHub token lives only in the encrypted session cookie (eight
hours) and is read on the server; it is never sent to the browser. Nothing is written to a database, and
Insightseer only issues read requests to GitHub.

GitHub responses are cached per user for 10 minutes to a day, and "Refresh data" clears them (once a minute).
Revalidation uses ETag so a refresh of unchanged data does not consume GitHub's request limit. A daily snapshot of
your totals (stars, forks, traffic) is kept for up to about a year, bounded by the cache. "Delete my data" on the
dashboard clears everything for your account; the full picture is on the [privacy page](/privacy).

## Checks

`npm run typecheck`, `npm test` (Vitest) and `npm run build` run in CI on every pull request. The Coolify
deployment is `docker-compose.coolify.yml` (the app and a bounded Redis).
