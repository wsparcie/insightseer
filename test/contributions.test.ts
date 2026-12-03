import { describe, expect, it } from 'vitest'
import { contributionLevel, contributionWeeks } from '@/lib/contributions'

describe('contributionLevel', () => {
  it('buckets counts into GitHub-style intensity levels', () => {
    expect(contributionLevel(0)).toBe(0)
    expect(contributionLevel(1)).toBe(1)
    expect(contributionLevel(3)).toBe(1)
    expect(contributionLevel(4)).toBe(2)
    expect(contributionLevel(9)).toBe(2)
    expect(contributionLevel(10)).toBe(3)
    expect(contributionLevel(19)).toBe(3)
    expect(contributionLevel(20)).toBe(4)
    expect(contributionLevel(500)).toBe(4)
  })

  it('treats negative counts as no contribution', () => {
    expect(contributionLevel(-3)).toBe(0)
  })
})

describe('contributionWeeks', () => {
  it('returns an empty grid for no days', () => {
    expect(contributionWeeks([])).toEqual([])
  })

  it('aligns days into Sunday-started weeks and pads the edges', () => {
    // 2026-11-02 is a Monday; 2026-11-08 is a Sunday.
    const weeks = contributionWeeks([
      { day: '2026-11-02', count: 5 },
      { day: '2026-11-08', count: 1 },
    ])
    expect(weeks).toHaveLength(2)
    expect(weeks[0]!.start).toBe('2026-11-01') // the Sunday before the first Monday
    expect(weeks[0]!.cells).toHaveLength(7)
    expect(weeks[0]!.cells.map((cell) => cell.day)).toContain('2026-11-02')
    // the padding days are flagged and the real days are not
    const monday = weeks[0]!.cells.find((cell) => cell.day === '2026-11-02')
    expect(monday!.padding).toBe(false)
    expect(monday!.level).toBe(2)
    const sunday = weeks[0]!.cells[0]!
    expect(sunday.day).toBe('2026-11-01')
    expect(sunday.padding).toBe(true)
    expect(weeks[1]!.cells[0]!.day).toBe('2026-11-08')
    expect(weeks[1]!.cells[0]!.padding).toBe(false)
  })
})
