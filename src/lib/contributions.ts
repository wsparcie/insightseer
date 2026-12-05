export interface ContributionDay {
  /** YYYY-MM-DD */
  day: string
  count: number
}

const DAY_MS = 24 * 60 * 60 * 1000

/** A GitHub-style intensity bucket for a day's contribution count. */
export function contributionLevel(count: number): 0 | 1 | 2 | 3 | 4 {
  if (count <= 0) return 0
  if (count < 4) return 1
  if (count < 10) return 2
  if (count < 20) return 3
  return 4
}

export interface ContributionCell {
  day: string
  count: number
  level: 0 | 1 | 2 | 3 | 4
  /** a padding day outside the range, kept so the grid is a clean rectangle */
  padding: boolean
}

export interface ContributionWeek {
  /** YYYY-MM-DD of the Sunday that starts this week */
  start: string
  cells: ContributionCell[]
}

/**
 * Turns a list of daily counts into Sunday-aligned weeks for a GitHub-style calendar. Missing days around the
 * edges are filled in as padding so the grid is a clean rectangle.
 */
export function contributionWeeks(days: ContributionDay[]): ContributionWeek[] {
  if (days.length === 0) return []
  const counts = new Map(days.map((d) => [d.day, d.count]))
  const sorted = days.map((d) => d.day).sort()
  const start = Date.parse(`${sorted[0]}T00:00:00Z`)
  const end = Date.parse(`${sorted[sorted.length - 1]}T00:00:00Z`)
  const startDate = new Date(start)
  const endDate = new Date(end)
  const firstSunday = start - startDate.getUTCDay() * DAY_MS
  const lastSaturday = end + (6 - endDate.getUTCDay()) * DAY_MS

  const weeks: ContributionWeek[] = []
  let weekStart = firstSunday
  while (weekStart <= lastSaturday) {
    const cells: ContributionCell[] = []
    for (let weekday = 0; weekday < 7; weekday++) {
      const time = weekStart + weekday * DAY_MS
      const day = new Date(time).toISOString().slice(0, 10)
      const count = counts.get(day) ?? 0
      cells.push({ day, count, level: contributionLevel(count), padding: time < start || time > end })
    }
    weeks.push({ start: new Date(weekStart).toISOString().slice(0, 10), cells })
    weekStart += 7 * DAY_MS
  }
  return weeks
}
