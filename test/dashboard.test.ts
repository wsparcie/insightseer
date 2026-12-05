import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  cached: vi.fn(async <T>(_key: string, _ttl: number, loader: () => Promise<T>) => loader()),
  readSnapshots: vi.fn(async () => []),
  recordSnapshot: vi.fn(async () => {}),
  todayString: vi.fn(() => '2026-12-03'),
  listRepos: vi.fn(),
  repoTraffic: vi.fn(async () => null),
  repoClones: vi.fn(async () => null),
  starHistory: vi.fn(async () => [] as string[]),
  repoLanguages: vi.fn(async () => ({} as Record<string, number>)),
  currentUser: vi.fn(),
  userOrgs: vi.fn(),
  userActivity: vi.fn(),
  githubTotals: vi.fn(),
}))

vi.mock('@/lib/cache', () => ({ cached: mocks.cached }))
vi.mock('@/lib/history', () => ({
  readSnapshots: mocks.readSnapshots,
  recordSnapshot: mocks.recordSnapshot,
  todayString: mocks.todayString,
}))
vi.mock('@/lib/github', () => ({
  listRepos: mocks.listRepos,
  repoTraffic: mocks.repoTraffic,
  repoClones: mocks.repoClones,
  starHistory: mocks.starHistory,
  repoLanguages: mocks.repoLanguages,
  currentUser: mocks.currentUser,
  userOrgs: mocks.userOrgs,
  userActivity: mocks.userActivity,
  githubTotals: mocks.githubTotals,
}))

import { loadDashboard } from '@/lib/dashboard'
import type { GitHubRepo } from '@/lib/github'

const repo = (overrides: Partial<GitHubRepo>): GitHubRepo => ({
  name: 'alpha',
  full_name: 'me/alpha',
  html_url: 'https://github.com/me/alpha',
  description: null,
  language: 'TypeScript',
  stargazers_count: 10,
  forks_count: 2,
  watchers_count: 1,
  subscribers_count: 3,
  fork: false,
  archived: false,
  private: false,
  pushed_at: '2026-11-01T00:00:00Z',
  owner: { login: 'me' },
  ...overrides,
})

beforeEach(() => {
  vi.clearAllMocks()
  mocks.listRepos.mockResolvedValue([
    repo({ name: 'alpha', stargazers_count: 10, forks_count: 2 }),
    repo({ name: 'beta', stargazers_count: 5, forks_count: 1 }),
    repo({ name: 'fork-of-x', fork: true, stargazers_count: 100 }),
  ])
  mocks.currentUser.mockResolvedValue({
    login: 'me',
    name: 'Me',
    bio: 'hello',
    company: 'Acme',
    location: 'Earth',
    blog: 'https://me.example',
    twitter_username: 'me',
    avatar_url: 'https://avatars/me.png',
    html_url: 'https://github.com/me',
    followers: 42,
    following: 7,
    public_repos: 12,
    public_gists: 3,
    created_at: '2015-01-01T00:00:00Z',
    owned_private_repos: 4,
    private_gists: 1,
    disk_usage: 2048,
    two_factor_authentication: true,
  })
  mocks.userOrgs.mockResolvedValue([
    { login: 'acme', avatar_url: 'https://avatars/acme.png', html_url: 'https://github.com/acme', description: 'the org' },
  ])
  mocks.userActivity.mockResolvedValue({
    starred: 51,
    watching: 9,
    contributions: {
      totalContributions: 123,
      commits: 90,
      pullRequests: 20,
      pullRequestReviews: 10,
      issues: 3,
      repositoriesContributedTo: 8,
      days: [{ day: '2026-11-25', count: 4 }],
    },
  })
  mocks.githubTotals.mockResolvedValue({ commits: 1000, pullRequests: 50, issues: 12 })
})

describe('loadDashboard', () => {
  it('adds profile, organizations and contribution stats', async () => {
    const data = await loadDashboard('token', 'me')
    expect(data.profile).toEqual({
      name: 'Me',
      bio: 'hello',
      company: 'Acme',
      location: 'Earth',
      blog: 'https://me.example',
      twitter: 'me',
      avatarUrl: 'https://avatars/me.png',
      url: 'https://github.com/me',
      createdAt: '2015-01-01T00:00:00Z',
      followers: 42,
      following: 7,
      publicRepos: 12,
      publicGists: 3,
      privateRepos: 4,
      privateGists: 1,
      diskUsageKb: 2048,
      twoFactor: true,
      starsEarned: 15,
    })
    expect(data.organizations).toEqual([
      { login: 'acme', avatarUrl: 'https://avatars/acme.png', url: 'https://github.com/acme', description: 'the org' },
    ])
    expect(data.contributions?.totalContributions).toBe(123)
    expect(data.contributions?.days).toEqual([{ day: '2026-11-25', count: 4 }])
    expect(data.social).toEqual({ starred: 51, watching: 9 })
    expect(data.allTime).toEqual({ commits: 1000, pullRequests: 50, issues: 12 })
  })

  it('leaves the ranking intact when the extra calls fail', async () => {
    mocks.currentUser.mockRejectedValue(new Error('nope'))
    mocks.userOrgs.mockRejectedValue(new Error('nope'))
    mocks.userActivity.mockRejectedValue(new Error('nope'))
    mocks.githubTotals.mockRejectedValue(new Error('nope'))
    const data = await loadDashboard('token', 'me')
    expect(data.profile).toBeNull()
    expect(data.organizations).toEqual([])
    expect(data.contributions).toBeNull()
    expect(data.social).toBeNull()
    expect(data.allTime).toBeNull()
    expect(data.rows).toHaveLength(2)
    expect(data.totals.stars).toBe(15)
  })
})
