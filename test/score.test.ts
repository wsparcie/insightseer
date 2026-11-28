import { describe, expect, it } from 'vitest'
import { forkToStarRatio, influenceScore, WEIGHTS } from '@/lib/score'

describe('influenceScore', () => {
  it('weights forks above stars and traffic below', () => {
    const base = { stars: 10, forks: 0, watchers: 0, views14d: null, uniques14d: null }
    expect(influenceScore(base)).toBe(10)
    expect(influenceScore({ ...base, stars: 0, forks: 10 })).toBe(10 * WEIGHTS.forks)
    expect(influenceScore({ ...base, stars: 0, views14d: 100, uniques14d: 20 })).toBe(
      100 * WEIGHTS.views + 20 * WEIGHTS.uniques,
    )
  })

  it('treats missing traffic as zero and rounds to one decimal', () => {
    expect(influenceScore({ stars: 1, forks: 0, watchers: 0, views14d: 3, uniques14d: null })).toBe(1.3)
  })
})

describe('forkToStarRatio', () => {
  it('is forks per star, and null without stars', () => {
    expect(forkToStarRatio(5, 20)).toBe(0.25)
    expect(forkToStarRatio(1, 3)).toBe(0.333)
    expect(forkToStarRatio(4, 0)).toBeNull()
  })
})
