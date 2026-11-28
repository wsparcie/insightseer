import { describe, expect, it } from 'vitest'
import { cumulativeStars, lastStarPage, starVelocity } from '@/lib/velocity'

const DAY = 24 * 60 * 60 * 1000
const now = Date.parse('2026-11-25T12:00:00Z') // a Wednesday
const ago = (days: number) => new Date(now - days * DAY).toISOString()

describe('starVelocity', () => {
  it('counts the last 7 and 30 days and the change against the 30 days before', () => {
    const v = starVelocity([ago(1), ago(3), ago(20), ago(40), ago(50), ago(55)], now)
    expect(v.last7).toBe(2)
    expect(v.last30).toBe(3)
    expect(v.momentum).toBe(1) // 3 now, 3 before
  })

  it('returns a full row of weekly buckets, zeros included, ending with this week', () => {
    const v = starVelocity([ago(1)], now, 4)
    expect(v.weekly).toHaveLength(4)
    expect(v.weekly[3]).toEqual({ week: '2026-11-23', stars: 1 })
    expect(v.weekly.slice(0, 3).every((bucket) => bucket.stars === 0)).toBe(true)
  })

  it('has no momentum to report without an earlier period, and ignores bad timestamps', () => {
    expect(starVelocity([ago(2)], now).momentum).toBeNull()
    expect(starVelocity(['not a date'], now).last30).toBe(0)
    expect(starVelocity([], now).momentum).toBe(0)
  })
})

describe('lastStarPage', () => {
  it('is the page that holds the newest stars', () => {
    expect(lastStarPage(0)).toBe(1)
    expect(lastStarPage(100)).toBe(1)
    expect(lastStarPage(101)).toBe(2)
    expect(lastStarPage(2345)).toBe(24)
  })
})

describe('cumulativeStars', () => {
  it('accumulates stars week by week, oldest first, zeros included', () => {
    const v = cumulativeStars([ago(1), ago(8), ago(15)], now, 4)
    expect(v).toEqual([
      { week: '2026-11-02', total: 0 },
      { week: '2026-11-09', total: 1 },
      { week: '2026-11-16', total: 2 },
      { week: '2026-11-23', total: 3 },
    ])
  })

  it('ignores bad timestamps', () => {
    expect(cumulativeStars(['not a date'], now, 2).every((point) => point.total === 0)).toBe(true)
  })
})
