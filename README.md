# Insightseer

See which of your GitHub repositories people actually care about. Sign in with GitHub and Insightseer ranks the
repositories you own by influence, shows how fast each one is gaining stars, how many forks turn into real
work, and the traffic GitHub only shows to owners.

- **Influence ranking**: a score from stars, forks, watchers and 14-day views and unique visitors. The weights are
  in [`src/lib/score.ts`](src/lib/score.ts) and shown on the page.
- **Star velocity**: stars a week and momentum (the last 30 days against the 30 before), from the timestamps of
  the newest stars.
- **Forks per star**: how much of the interest turns into people building on the work.
- **Traffic**: page views and unique visitors a day from `/repos/{owner}/{repo}/traffic/views`, available to
  repository owners only.
- **Languages**: the spread of code across your repositories.

## Stack

Next.js (App Router) and TypeScript, NextAuth.js (GitHub OAuth), the GitHub REST API, Redis for the cache,
Recharts. There is no database. Forks are left out of the ranking, and details (traffic, star history,
languages) are fetched for the 30 most-starred repositories to stay far from GitHub's 5,000 requests an hour.

## Run it

1. Create an OAuth App at <https://github.com/settings/developers> with the callback URL
   `http://localhost:3000/api/auth/callback/github`.
2. Copy `.env.example` to `.env.local` and fill in `GITHUB_ID`, `GITHUB_SECRET` and `NEXTAUTH_SECRET`
   (`openssl rand -base64 32`).
3. `npm ci && npm run dev`, then open <http://localhost:3000>.

`REDIS_URL` is optional: without it the cache lives in the process.

## How it treats your data

The OAuth scopes are `read:user` and `public_repo`. The GitHub token lives only in the encrypted session cookie
(eight hours) and is read on the server; it is never sent to the browser. Nothing is written to a database.
GitHub responses are cached per user for 10 minutes to a day, and "Refresh data" clears them (once a minute).

## Checks

`npm run typecheck`, `npm test` (Vitest) and `npm run build` run in CI on every pull request. The Coolify
deployment is `docker-compose.coolify.yml` (the app and a bounded Redis).
