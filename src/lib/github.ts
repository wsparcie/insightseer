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

interface Stargazer {
  starred_at: string
}

// The ETag body cache outlives the short-lived `cached()` layer: it is keyed per user and only touched here, so
// a "Refresh data" clears the cached() entries but `request` can then revalidate with If-None-Match. A 304 does
// not count against GitHub's rate limit, so refreshing unchanged data is free.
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
    // The body fell out of the cache but the ETag stayed; refetch without the condition.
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

/**
 * Repositories the user can see: ones they own and ones owned by their organisations. Private repositories are
 * included only when the token has the `repo` scope (includePrivate); otherwise just the public ones. Repositories merely
 * collaborated on (owned by other people) are left out, so "whose to count" is only you and your organisations.
 */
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

/**
 * Views of the last 14 days. GitHub shares them only with people who can push to the repository, so a 403 or
 * 404 means "not available" and is reported as null instead of failing the dashboard.
 */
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

/**
 * Star timestamps, oldest first, for the newest `maxPages` pages (100 stars each). That is the full history for
 * repositories with `maxPages * 100` stars or fewer, and a long recent window for the rest.
 */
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

/** Bytes of code per language. */
export async function repoLanguages(
  token: string,
  login: string,
  owner: string,
  repo: string,
): Promise<Record<string, number>> {
  return request<Record<string, number>>(token, login, `/repos/${owner}/${repo}/languages`)
}
