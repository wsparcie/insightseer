import { cached } from './cache'
import {
  type GitHubRepo,
  listRepos,
  repoLanguages,
  repoTraffic,
  starHistory,
  type TrafficViews,
} from './github'
import { readSnapshots, recordSnapshot, todayString, type DailyTrafficPoint } from './history'
import { mapLimit } from './pool'
import { forkToStarRatio, influenceScore } from './score'
import { cumulativeStars, starVelocity } from './velocity'

// Details (traffic, star history, languages) cost three requests per repository, so they are fetched only for
// the repositories most likely to matter.
const DETAIL_LIMIT = 30
const CONCURRENCY = 5
const HISTORY_DAYS = 90
const COMPARE_REPOS = 6

const TTL = { repos: 10 * 60, traffic: 60 * 60, stars: 60 * 60, languages: 24 * 60 * 60 }

/** How many pages (100 stars each) of star history to fetch per detailed repository. */
const STAR_HISTORY_PAGES = () => {
  const parsed = Number.parseInt(process.env.STAR_HISTORY_PAGES ?? '', 10)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 10
}

export interface RepoRow {
  rank: number
  name: string
  owner: string
  url: string
  description: string | null
  language: string | null
  stars: number
  forks: number
  watchers: number
  ratio: number | null
  views14d: number | null
  uniques14d: number | null
  starsLast7: number | null
  starsLast30: number | null
  momentum: number | null
  score: number
  archived: boolean
  private: boolean
}

export interface Dashboard {
  login: string
  generatedAt: string
  /** every owner (the signed-in user and their organisations) whose repositories are shown */
  owners: string[]
  /** the owner selected by the user, or 'all' */
  owner: string
  rows: RepoRow[]
  skippedForks: number
  totals: { repos: number; stars: number; forks: number; views14d: number; uniques14d: number }
  weeklyStars: { week: string; stars: number }[]
  cumulativeStars: { week: string; total: number }[]
  dailyTraffic: { day: string; views: number; uniques: number }[]
  trafficHistory: { day: string; views: number; uniques: number }[]
  languages: { name: string; bytes: number; percent: number }[]
  compare: { name: string; series: { week: string; stars: number }[] }[]
  detailed: number
}

export const cachePrefix = (login: string) => `is:v1:${login.toLowerCase()}:`

interface Detail {
  traffic: TrafficViews | null
  stars: string[] | null
  languages: Record<string, number>
}

export async function loadDashboard(
  token: string,
  login: string,
  owner?: string,
  includePrivate = false,
): Promise<Dashboard> {
  const prefix = cachePrefix(login)
  // The list is cached per visibility, so signing in again with a narrower scope never reuses a list that held
  // private repositories.
  const all = await cached(`${prefix}repos:${includePrivate ? 'all' : 'public'}`, TTL.repos, () =>
    listRepos(token, login, includePrivate),
  )

  // A fork's stars rarely belong to its owner, so forks are left out of the ranking and only counted.
  const own = all.filter((repo) => !repo.fork)

  const ownerSet = new Set<string>(own.map((repo) => repo.owner.login))
  ownerSet.add(login)
  const owners = [login, ...[...ownerSet].filter((name) => name !== login).sort((a, b) => a.localeCompare(b))]

  const selectedOwner = owner && owner !== 'all' ? owner : null
  const selected = selectedOwner ? own.filter((repo) => repo.owner.login.toLowerCase() === selectedOwner.toLowerCase()) : own

  const ranked = [...selected].sort(
    (a, b) => b.stargazers_count + b.forks_count * 3 - (a.stargazers_count + a.forks_count * 3),
  )
  const detailTargets = ranked.slice(0, DETAIL_LIMIT)
  const starPages = STAR_HISTORY_PAGES()

  const details = new Map<string, Detail>()
  await mapLimit(detailTargets, CONCURRENCY, async (repo: GitHubRepo) => {
    const repoOwner = repo.owner.login
    const [traffic, stars, languages] = await Promise.all([
      cached(`${prefix}traffic:${repo.name}`, TTL.traffic, () => repoTraffic(token, login, repoOwner, repo.name)),
      repo.stargazers_count > 0
        ? cached(`${prefix}stars:${repo.name}`, TTL.stars, () =>
            starHistory(token, login, repoOwner, repo.name, repo.stargazers_count, starPages),
          )
        : Promise.resolve<string[] | null>(null),
      cached(`${prefix}lang:${repo.name}`, TTL.languages, () => repoLanguages(token, login, repoOwner, repo.name)),
    ])
    details.set(repo.name, { traffic, stars, languages })
  })

  const now = Date.now()
  const weekly = new Map<string, number>()
  const daily = new Map<string, { views: number; uniques: number }>()
  const languageBytes = new Map<string, number>()
  const allStars: string[] = []
  let views14d = 0
  let uniques14d = 0

  const rows: RepoRow[] = selected.map((repo) => {
    const detail = details.get(repo.name)
    const velocity = detail?.stars ? starVelocity(detail.stars, now) : null
    if (detail?.stars) allStars.push(...detail.stars)
    if (velocity) for (const bucket of velocity.weekly) weekly.set(bucket.week, (weekly.get(bucket.week) ?? 0) + bucket.stars)
    if (detail?.traffic) {
      views14d += detail.traffic.count
      uniques14d += detail.traffic.uniques
      for (const point of detail.traffic.views) {
        const day = point.timestamp.slice(0, 10)
        const entry = daily.get(day) ?? { views: 0, uniques: 0 }
        entry.views += point.count
        entry.uniques += point.uniques
        daily.set(day, entry)
      }
    }
    for (const [name, bytes] of Object.entries(detail?.languages ?? {})) {
      languageBytes.set(name, (languageBytes.get(name) ?? 0) + bytes)
    }
    const watchers = repo.subscribers_count ?? repo.watchers_count
    return {
      rank: 0,
      name: repo.name,
      owner: repo.owner.login,
      url: repo.html_url,
      description: repo.description,
      language: repo.language,
      stars: repo.stargazers_count,
      forks: repo.forks_count,
      watchers,
      ratio: forkToStarRatio(repo.forks_count, repo.stargazers_count),
      views14d: detail?.traffic?.count ?? null,
      uniques14d: detail?.traffic?.uniques ?? null,
      starsLast7: velocity?.last7 ?? null,
      starsLast30: velocity?.last30 ?? null,
      momentum: velocity?.momentum ?? null,
      score: influenceScore({
        stars: repo.stargazers_count,
        forks: repo.forks_count,
        watchers,
        views14d: detail?.traffic?.count ?? null,
        uniques14d: detail?.traffic?.uniques ?? null,
      }),
      archived: repo.archived,
      private: repo.private,
    }
  })
  rows.sort((a, b) => b.score - a.score || b.stars - a.stars || a.name.localeCompare(b.name))
  rows.forEach((row, index) => (row.rank = index + 1))

  const totals = {
    repos: rows.length,
    stars: rows.reduce((sum, row) => sum + row.stars, 0),
    forks: rows.reduce((sum, row) => sum + row.forks, 0),
    views14d,
    uniques14d,
  }

  const totalBytes = [...languageBytes.values()].reduce((sum, value) => sum + value, 0)
  const sortedLanguages = [...languageBytes.entries()].sort((a, b) => b[1] - a[1])
  const top = sortedLanguages.slice(0, 8)
  const otherBytes = sortedLanguages.slice(8).reduce((sum, [, bytes]) => sum + bytes, 0)
  if (otherBytes > 0) top.push(['Other', otherBytes])

  // Comparison chart: the weekly star series of the most-starred repositories.
  const compare = detailTargets
    .filter((repo) => (details.get(repo.name)?.stars?.length ?? 0) > 0)
    .slice(0, COMPARE_REPOS)
    .map((repo) => {
      const stars = details.get(repo.name)?.stars ?? []
      return { name: repo.name, series: starVelocity(stars, now).weekly }
    })

  // Traffic history: merge the live 14 days with whatever daily snapshots survive from earlier loads.
  const merged = new Map<string, DailyTrafficPoint>()
  for (const snapshot of await readSnapshots(login, HISTORY_DAYS)) {
    for (const point of snapshot.daily) merged.set(point.day, point)
  }
  for (const [day, value] of daily) merged.set(day, { day, ...value })
  const trafficHistory = [...merged.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, value]) => value)

  await recordSnapshot(login, {
    date: todayString(now),
    stars: totals.stars,
    forks: totals.forks,
    repos: totals.repos,
    daily: [...daily.entries()].map(([day, value]) => ({ day, ...value })),
  })

  return {
    login,
    generatedAt: new Date(now).toISOString(),
    owners,
    owner: owner && owner !== 'all' ? owner : 'all',
    rows,
    skippedForks: all.length - own.length,
    totals,
    weeklyStars: [...weekly.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([week, stars]) => ({ week, stars })),
    cumulativeStars: cumulativeStars(allStars, now),
    dailyTraffic: [...daily.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([day, value]) => ({ day, ...value })),
    trafficHistory,
    languages: top.map(([name, bytes]) => ({
      name,
      bytes,
      percent: totalBytes > 0 ? Math.round((bytes / totalBytes) * 1000) / 10 : 0,
    })),
    compare,
    detailed: detailTargets.length,
  }
}
