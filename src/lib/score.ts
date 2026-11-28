export interface RepoMetrics {
  stars: number
  forks: number
  watchers: number
  /** page views over the last 14 days, null when GitHub does not share traffic for this repository */
  views14d: number | null
  uniques14d: number | null
}

/**
 * What each signal is worth. A fork is someone building on the work, so it counts more than a star; traffic is
 * plentiful and noisy, so a view counts for little and a unique visitor for a bit more.
 */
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

/** Forks per star. Null when there are no stars to compare against. */
export function forkToStarRatio(forks: number, stars: number): number | null {
  if (stars <= 0) return null
  return Math.round((forks / stars) * 1000) / 1000
}
