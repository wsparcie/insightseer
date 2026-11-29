export interface RepoMetrics {
  stars: number
  forks: number
  watchers: number
  views14d: number | null
  uniques14d: number | null
}

export const WEIGHTS = { stars: 1, forks: 3, watchers: 2, views: 0.1, uniques: 0.5 } as const

export function influenceScore(metrics: RepoMetrics): number {
  const raw =
    metrics.stars * WEIGHTS.stars +
    metrics.forks * WEIGHTS.forks +
    metrics.watchers * WEIGHTS.watchers +
    (metrics.views14d ?? 0) * WEIGHTS.views +
    (metrics.uniques14d ?? 0) * WEIGHTS.uniques
  return Math.round(raw * 10) / 10
}

export function forkToStarRatio(forks: number, stars: number): number | null {
  if (stars <= 0) return null
  return Math.round((forks / stars) * 1000) / 1000
}
