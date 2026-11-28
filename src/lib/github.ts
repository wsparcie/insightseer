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

async function request<T>(token: string, path: string, accept = 'application/vnd.github+json'): Promise<T> {
  const response = await fetch(`${API}${path}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: accept,
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'insightseer',
    },
    cache: 'no-store',
    signal: AbortSignal.timeout(15_000),
  })
  if (!response.ok) {
    throw new GitHubError(response.status, `GitHub ${response.status} for ${path.split('?')[0]}`)
  }
  return (await response.json()) as T
}

/** Repositories the user owns, public ones (the OAuth scope is public_repo), newest push first. */
export async function listRepos(token: string): Promise<GitHubRepo[]> {
  const all: GitHubRepo[] = []
  for (let page = 1; page <= 10; page++) {
    const batch = await request<GitHubRepo[]>(
      token,
      `/user/repos?affiliation=owner&visibility=public&sort=pushed&per_page=100&page=${page}`,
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
export async function repoTraffic(token: string, owner: string, repo: string): Promise<TrafficViews | null> {
  try {
    return await request<TrafficViews>(token, `/repos/${owner}/${repo}/traffic/views`)
  } catch (error) {
    if (error instanceof GitHubError && (error.status === 403 || error.status === 404)) return null
    throw error
  }
}

interface Stargazer {
  starred_at: string
}

/**
 * Timestamps of the newest stars. The list is oldest-first, so the newest sit on the last pages; at most
 * `pages` pages (100 stars each) are read, which is enough for velocity but not a full history.
 */
export async function recentStars(
  token: string,
  owner: string,
  repo: string,
  lastPage: number,
  pages = 3,
): Promise<string[]> {
  const stamps: string[] = []
  for (let page = lastPage; page > Math.max(0, lastPage - pages); page--) {
    const batch = await request<Stargazer[]>(
      token,
      `/repos/${owner}/${repo}/stargazers?per_page=100&page=${page}`,
      'application/vnd.github.star+json',
    )
    stamps.push(...batch.map((item) => item.starred_at))
    if (batch.length === 0) break
  }
  return stamps
}

/** Bytes of code per language. */
export async function repoLanguages(token: string, owner: string, repo: string): Promise<Record<string, number>> {
  return request<Record<string, number>>(token, `/repos/${owner}/${repo}/languages`)
}
