import { cached } from './cache'
import {
  type GitHubRepo,
  listRepos,
  recentStars,
  repoLanguages,
  repoTraffic,
  type TrafficViews,
} from './github'
import { mapLimit } from './pool'
import { forkToStarRatio, influenceScore } from './score'
import { lastStarPage, starVelocity } from './velocity'

// Details (traffic, star history, languages) cost three requests per repository, so they are fetched only for
// the repositories most likely to matter.
const DETAIL_LIMIT = 30
const CONCURRENCY = 5

const TTL = { repos: 10 * 60, traffic: 60 * 60, stars: 60 * 60, languages: 24 * 60 * 60 }

export interface RepoRow {
  rank: number
  name: string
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
}

export interface Dashboard {
  login: string
  generatedAt: string
  rows: RepoRow[]
  skippedForks: number
  totals: { repos: number; stars: number; forks: number; views14d: number; uniques14d: number }
  weeklyStars: { week: string; stars: number }[]
  dailyTraffic: { day: string; views: number; uniques: number }[]
  languages: { name: string; bytes: number; percent: number }[]
  detailed: number
}

export const cachePrefix = (login: string) => `is:v1:${login.toLowerCase()}:`

export async function loadDashboard(token: string, login: string): Promise<Dashboard> {
  const prefix = cachePrefix(login)
  const all = await cached(`${prefix}repos`, TTL.repos, () => listRepos(token))

  // A fork's stars rarely belong to its owner, so forks are left out of the ranking and only counted.
  const own = all.filter((repo) => !repo.fork)
  const ranked = [...own].sort((a, b) => b.stargazers_count + b.forks_count * 3 - (a.stargazers_count + a.forks_count * 3))
  const detailTargets = ranked.slice(0, DETAIL_LIMIT)

  const details = new Map<
    string,
    { traffic: TrafficViews | null; stars: string[] | null; languages: Record<string, number> }
  >()
  await mapLimit(detailTargets, CONCURRENCY, async (repo: GitHubRepo) => {
    const owner = repo.owner.login
    const [traffic, stars, languages] = await Promise.all([
      cached(`${prefix}traffic:${repo.name}`, TTL.traffic, () => repoTraffic(token, owner, repo.name)),
      repo.stargazers_count > 0
        ? cached(`${prefix}stars:${repo.name}`, TTL.stars, () =>
            recentStars(token, owner, repo.name, lastStarPage(repo.stargazers_count)),
          )
        : Promise.resolve<string[] | null>(null),
      cached(`${prefix}lang:${repo.name}`, TTL.languages, () => repoLanguages(token, owner, repo.name)),
    ])
    details.set(repo.name, { traffic, stars, languages })
  })

  const now = Date.now()
  const weekly = new Map<string, number>()
  const daily = new Map<string, { views: number; uniques: number }>()
  const languageBytes = new Map<string, number>()
  let views14d = 0
  let uniques14d = 0

  const rows: RepoRow[] = own.map((repo) => {
    const detail = details.get(repo.name)
    const velocity = detail?.stars ? starVelocity(detail.stars, now) : null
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
    }
  })
  rows.sort((a, b) => b.score - a.score || b.stars - a.stars || a.name.localeCompare(b.name))
  rows.forEach((row, index) => (row.rank = index + 1))

  const totalBytes = [...languageBytes.values()].reduce((sum, value) => sum + value, 0)
  const sortedLanguages = [...languageBytes.entries()].sort((a, b) => b[1] - a[1])
  const top = sortedLanguages.slice(0, 8)
  const otherBytes = sortedLanguages.slice(8).reduce((sum, [, bytes]) => sum + bytes, 0)
  if (otherBytes > 0) top.push(['Other', otherBytes])

  return {
    login,
    generatedAt: new Date(now).toISOString(),
    rows,
    skippedForks: all.length - own.length,
    totals: {
      repos: own.length,
      stars: rows.reduce((sum, row) => sum + row.stars, 0),
      forks: rows.reduce((sum, row) => sum + row.forks, 0),
      views14d,
      uniques14d,
    },
    weeklyStars: [...weekly.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([week, stars]) => ({ week, stars })),
    dailyTraffic: [...daily.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([day, value]) => ({ day, ...value })),
    languages: top.map(([name, bytes]) => ({
      name,
      bytes,
      percent: totalBytes > 0 ? Math.round((bytes / totalBytes) * 1000) / 10 : 0,
    })),
    detailed: detailTargets.length,
  }
}
