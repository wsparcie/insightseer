import { cached } from './cache'
import {
  type ClonesTraffic,
  type ContributionStats,
  currentUser,
  githubTotals,
  type GitHubOrg,
  type GitHubRepo,
  type GitHubUser,
  listRepos,
  repoClones,
  repoLanguages,
  repoTraffic,
  type SearchTotals,
  starHistory,
  type TrafficViews,
  type UserActivity,
  userActivity,
  userOrgs,
} from './github'
import { readSnapshots, recordSnapshot, todayString, type DailyTrafficPoint } from './history'
import { mapLimit } from './pool'
import { forkToStarRatio, influenceScore } from './score'
import { cumulativeStars, starVelocity } from './velocity'

const DETAIL_LIMIT = 30
const CONCURRENCY = 5
const HISTORY_DAYS = 90
const COMPARE_REPOS = 6

const TTL = {
  repos: 10 * 60,
  traffic: 60 * 60,
  stars: 60 * 60,
  languages: 24 * 60 * 60,
  profile: 24 * 60 * 60,
  orgs: 24 * 60 * 60,
  activity: 24 * 60 * 60,
  totals: 24 * 60 * 60,
}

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
  clones14d: number | null
  clonesUniques14d: number | null
  starsLast7: number | null
  starsLast30: number | null
  momentum: number | null
  score: number
  archived: boolean
  private: boolean
}

export interface Profile {
  name: string | null
  bio: string | null
  company: string | null
  location: string | null
  blog: string
  twitter: string | null
  avatarUrl: string
  url: string
  createdAt: string
  followers: number
  following: number
  publicRepos: number
  publicGists: number
  /** present only when the token can read private repositories (the repo scope) */
  privateRepos: number | null
  /** present only when the token has the gist scope */
  privateGists: number | null
  /** repository disk usage in KB, present with the repo scope */
  diskUsageKb: number | null
  twoFactor: boolean | null
  /** stars across everything the user owns (all orgs, not just the selected owner) */
  starsEarned: number
}

export interface Social {
  starred: number
  watching: number
}

export interface Dashboard {
  login: string
  generatedAt: string
  owners: string[]
  owner: string
  rows: RepoRow[]
  skippedForks: number
  profile: Profile | null
  organizations: { login: string; avatarUrl: string; url: string; description: string | null }[]
  contributions: ContributionStats | null
  social: Social | null
  allTime: SearchTotals | null
  totals: { repos: number; stars: number; forks: number; views14d: number; uniques14d: number; clones14d: number; clonesUniques14d: number }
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
  clones: ClonesTraffic | null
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
  const all = await cached(`${prefix}repos:${includePrivate ? 'all' : 'public'}`, TTL.repos, () =>
    listRepos(token, login, includePrivate),
  )

  const own = all.filter((repo) => !repo.fork)

  // Profile, organisations, a year of contributions and all-time totals are supplementary: if GitHub refuses any
  // of them the ranking still works. Loaders resolve to null on failure so the null is cached and not retried.
  const [profileRaw, orgsRaw, activity, allTime] = await Promise.all([
    cached<GitHubUser | null>(`${prefix}profile`, TTL.profile, () => currentUser(token, login).catch(() => null)),
    cached<GitHubOrg[] | null>(`${prefix}orgs`, TTL.orgs, () => userOrgs(token, login).catch(() => null)),
    cached<UserActivity | null>(`${prefix}activity`, TTL.activity, () => userActivity(token).catch(() => null)),
    cached<SearchTotals | null>(`${prefix}totals`, TTL.totals, () => githubTotals(token, login).catch(() => null)),
  ])

  const profile: Profile | null = profileRaw
    ? {
        name: profileRaw.name,
        bio: profileRaw.bio,
        company: profileRaw.company,
        location: profileRaw.location,
        blog: profileRaw.blog,
        twitter: profileRaw.twitter_username,
        avatarUrl: profileRaw.avatar_url,
        url: profileRaw.html_url,
        createdAt: profileRaw.created_at,
        followers: profileRaw.followers,
        following: profileRaw.following,
        publicRepos: profileRaw.public_repos,
        publicGists: profileRaw.public_gists,
        privateRepos: profileRaw.owned_private_repos ?? null,
        privateGists: profileRaw.private_gists ?? null,
        diskUsageKb: profileRaw.disk_usage ?? null,
        twoFactor: profileRaw.two_factor_authentication ?? null,
        starsEarned: own.reduce((sum, repo) => sum + repo.stargazers_count, 0),
      }
    : null

  const organizations = (orgsRaw ?? []).map((org) => ({
    login: org.login,
    avatarUrl: org.avatar_url,
    url: org.html_url,
    description: org.description,
  }))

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
    const [traffic, clones, stars, languages] = await Promise.all([
      cached(`${prefix}traffic:${repo.name}`, TTL.traffic, () => repoTraffic(token, login, repoOwner, repo.name)),
      cached(`${prefix}clones:${repo.name}`, TTL.traffic, () => repoClones(token, login, repoOwner, repo.name)),
      repo.stargazers_count > 0
        ? cached(`${prefix}stars:${repo.name}`, TTL.stars, () =>
            starHistory(token, login, repoOwner, repo.name, repo.stargazers_count, starPages),
          )
        : Promise.resolve<string[] | null>(null),
      cached(`${prefix}lang:${repo.name}`, TTL.languages, () => repoLanguages(token, login, repoOwner, repo.name)),
    ])
    details.set(repo.name, { traffic, clones, stars, languages })
  })

  const now = Date.now()
  const weekly = new Map<string, number>()
  const daily = new Map<string, { views: number; uniques: number }>()
  const languageBytes = new Map<string, number>()
  const allStars: string[] = []
  let views14d = 0
  let uniques14d = 0
  let clones14d = 0
  let clonesUniques14d = 0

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
    if (detail?.clones) {
      clones14d += detail.clones.count
      clonesUniques14d += detail.clones.uniques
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
      clones14d: detail?.clones?.count ?? null,
      clonesUniques14d: detail?.clones?.uniques ?? null,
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
    clones14d,
    clonesUniques14d,
  }

  const totalBytes = [...languageBytes.values()].reduce((sum, value) => sum + value, 0)
  const sortedLanguages = [...languageBytes.entries()].sort((a, b) => b[1] - a[1])
  const top = sortedLanguages.slice(0, 8)
  const otherBytes = sortedLanguages.slice(8).reduce((sum, [, bytes]) => sum + bytes, 0)
  if (otherBytes > 0) top.push(['Other', otherBytes])

  const compare = detailTargets
    .filter((repo) => (details.get(repo.name)?.stars?.length ?? 0) > 0)
    .slice(0, COMPARE_REPOS)
    .map((repo) => {
      const stars = details.get(repo.name)?.stars ?? []
      return { name: repo.name, series: starVelocity(stars, now).weekly }
    })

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
    profile,
    organizations,
    contributions: activity?.contributions ?? null,
    social: activity ? { starred: activity.starred, watching: activity.watching } : null,
    allTime,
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
