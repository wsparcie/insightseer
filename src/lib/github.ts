import { cacheGet, cacheSet } from './cache'
import { lastStarPage } from './velocity'

const API = 'https://api.github.com'

export class GitHubError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message)
    this.name = 'GitHubError'
  }
}

export interface GitHubRepo {
  name: string
  full_name: string
  html_url: string
  description: string | null
  language: string | null
  stargazers_count: number
  forks_count: number
  watchers_count: number
  subscribers_count?: number
  fork: boolean
  archived: boolean
  private: boolean
  pushed_at: string | null
  owner: { login: string }
}

export interface TrafficViews {
  count: number
  uniques: number
  views: { timestamp: string; count: number; uniques: number }[]
}

export interface GitHubUser {
  login: string
  name: string | null
  bio: string | null
  company: string | null
  location: string | null
  blog: string
  twitter_username: string | null
  avatar_url: string
  html_url: string
  followers: number
  following: number
  public_repos: number
  public_gists: number
  created_at: string
}

export interface GitHubOrg {
  login: string
  avatar_url: string
  html_url: string
  description: string | null
}

export interface ContributionStats {
  /** the number GitHub shows as "contributions in the last year" */
  totalContributions: number
  commits: number
  pullRequests: number
  pullRequestReviews: number
  issues: number
  repositoriesContributedTo: number
  /** one entry per day of the year, oldest first, zeros included */
  days: { day: string; count: number }[]
}

interface Stargazer {
  starred_at: string
}

const ETAG_TTL = 7 * 24 * 60 * 60

async function request<T>(
  token: string,
  login: string,
  path: string,
  accept = 'application/vnd.github+json',
): Promise<T> {
  const etagKey = `github:etag:${login.toLowerCase()}:${path}`
  const bodyKey = `github:body:${login.toLowerCase()}:${path}`
  const baseHeaders = {
    Authorization: `Bearer ${token}`,
    Accept: accept,
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'insightseer',
  }

  const fetchOnce = async (conditional: boolean) => {
    const etag = conditional ? await cacheGet(etagKey) : null
    const headers: Record<string, string> = { ...baseHeaders }
    if (etag) headers['If-None-Match'] = etag
    return fetch(`${API}${path}`, {
      headers,
      cache: 'no-store',
      signal: AbortSignal.timeout(15_000),
    })
  }

  const response = await fetchOnce(true)
  if (response.status === 304) {
    const body = await cacheGet(bodyKey)
    if (body !== null) return JSON.parse(body) as T
    const retry = await fetchOnce(false)
    if (!retry.ok) throw new GitHubError(retry.status, `GitHub ${retry.status} for ${path.split('?')[0]}`)
    return (await retry.json()) as T
  }
  if (!response.ok) {
    throw new GitHubError(response.status, `GitHub ${response.status} for ${path.split('?')[0]}`)
  }

  const text = await response.text()
  const nextEtag = response.headers.get('etag')
  if (nextEtag) {
    await cacheSet(etagKey, nextEtag, ETAG_TTL)
    await cacheSet(bodyKey, text, ETAG_TTL)
  }
  return JSON.parse(text) as T
}

export async function listRepos(token: string, login: string, includePrivate = false): Promise<GitHubRepo[]> {
  const all: GitHubRepo[] = []
  for (let page = 1; page <= 10; page++) {
    const batch = await request<GitHubRepo[]>(
      token,
      login,
      `/user/repos?affiliation=owner,organization_member&visibility=${includePrivate ? 'all' : 'public'}&sort=pushed&per_page=100&page=${page}`,
    )
    all.push(...batch)
    if (batch.length < 100) break
  }
  return all
}

export async function repoTraffic(
  token: string,
  login: string,
  owner: string,
  repo: string,
): Promise<TrafficViews | null> {
  try {
    return await request<TrafficViews>(token, login, `/repos/${owner}/${repo}/traffic/views`)
  } catch (error) {
    if (error instanceof GitHubError && (error.status === 403 || error.status === 404)) return null
    throw error
  }
}

export async function starHistory(
  token: string,
  login: string,
  owner: string,
  repo: string,
  totalStars: number,
  maxPages: number,
): Promise<string[]> {
  if (totalStars <= 0) return []
  const lastPage = lastStarPage(totalStars)
  const startPage = Math.max(1, lastPage - maxPages + 1)
  const stamps: string[] = []
  for (let page = startPage; page <= lastPage; page++) {
    const batch = await request<Stargazer[]>(
      token,
      login,
      `/repos/${owner}/${repo}/stargazers?per_page=100&page=${page}`,
      'application/vnd.github.star+json',
    )
    stamps.push(...batch.map((item) => item.starred_at))
    if (batch.length === 0) break
  }
  return stamps
}

export async function repoLanguages(
  token: string,
  login: string,
  owner: string,
  repo: string,
): Promise<Record<string, number>> {
  return request<Record<string, number>>(token, login, `/repos/${owner}/${repo}/languages`)
}

/** The signed-in user's public profile (followers, following, gists, …). */
export async function currentUser(token: string, login: string): Promise<GitHubUser> {
  return request<GitHubUser>(token, login, '/user')
}

/** Organisations the user belongs to (public ones without the read:org scope). */
export async function userOrgs(token: string, login: string): Promise<GitHubOrg[]> {
  return request<GitHubOrg[]>(token, login, '/user/orgs?per_page=100')
}

const DAY_MS = 24 * 60 * 60 * 1000

interface GraphQLResult {
  data: {
    viewer: {
      contributionsCollection: {
        totalCommitContributions: number
        totalIssueContributions: number
        totalPullRequestContributions: number
        totalPullRequestReviewContributions: number
        totalRepositoriesWithContributedCommits: number
        contributionCalendar: {
          totalContributions: number
          weeks: { contributionDays: { date: string; contributionCount: number }[] }[]
        }
      }
    }
  }
  errors?: { message: string }[]
}

/**
 * A year of contribution data — the numbers GitHub shows on a profile ("contributions in the last year" and the
 * activity breakdown). Only available through the GraphQL API, which uses the same token as the REST calls.
 */
export async function contributionStats(token: string): Promise<ContributionStats> {
  const now = Date.now()
  const from = new Date(now - 365 * DAY_MS).toISOString().slice(0, 10)
  const to = new Date(now).toISOString().slice(0, 10)
  const query = `query {
  viewer {
    contributionsCollection(from: "${from}", to: "${to}") {
      totalCommitContributions
      totalIssueContributions
      totalPullRequestContributions
      totalPullRequestReviewContributions
      totalRepositoriesWithContributedCommits
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount } }
      }
    }
  }
}`
  const response = await fetch(`${API}/graphql`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'insightseer',
    },
    body: JSON.stringify({ query }),
    cache: 'no-store',
    signal: AbortSignal.timeout(15_000),
  })
  if (!response.ok) throw new GitHubError(response.status, `GitHub ${response.status} for /graphql`)
  const result = (await response.json()) as GraphQLResult
  if (result.errors && result.errors.length > 0) {
    throw new GitHubError(502, result.errors[0]?.message ?? 'GitHub GraphQL error')
  }
  const collection = result.data.viewer.contributionsCollection
  const days: { day: string; count: number }[] = []
  for (const week of collection.contributionCalendar.weeks) {
    for (const day of week.contributionDays) {
      days.push({ day: day.date, count: day.contributionCount })
    }
  }
  return {
    totalContributions: collection.contributionCalendar.totalContributions,
    commits: collection.totalCommitContributions,
    pullRequests: collection.totalPullRequestContributions,
    pullRequestReviews: collection.totalPullRequestReviewContributions,
    issues: collection.totalIssueContributions,
    repositoriesContributedTo: collection.totalRepositoriesWithContributedCommits,
    days,
  }
}
