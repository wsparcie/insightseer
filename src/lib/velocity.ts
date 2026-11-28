const DAY = 24 * 60 * 60 * 1000

export interface StarVelocity {
  last7: number
  last30: number
  momentum: number | null
  weekly: { week: string; stars: number }[]
}

function weekStart(time: number): number {
  const date = new Date(time)
  const day = (date.getUTCDay() + 6) % 7
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) - day * DAY
}

export function starVelocity(starredAt: string[], now: number, weeks = 8): StarVelocity {
  const times = starredAt.map((value) => Date.parse(value)).filter((value) => Number.isFinite(value))

  const last7 = times.filter((time) => now - time <= 7 * DAY && time <= now).length
  const last30 = times.filter((time) => now - time <= 30 * DAY && time <= now).length
  const previous30 = times.filter((time) => now - time > 30 * DAY && now - time <= 60 * DAY).length

  const thisWeek = weekStart(now)
  const buckets = new Map<number, number>()
  for (let index = weeks - 1; index >= 0; index--) buckets.set(thisWeek - index * 7 * DAY, 0)
  for (const time of times) {
    const key = weekStart(time)
    if (buckets.has(key)) buckets.set(key, (buckets.get(key) ?? 0) + 1)
  }

  return {
    last7,
    last30,
    momentum: previous30 > 0 ? Math.round((last30 / previous30) * 100) / 100 : last30 > 0 ? null : 0,
    weekly: [...buckets.entries()].map(([start, stars]) => ({
      week: new Date(start).toISOString().slice(0, 10),
      stars,
    })),
  }
}

export function lastStarPage(totalStars: number, perPage = 100): number {
  return Math.max(1, Math.ceil(totalStars / perPage))
}

export interface CumulativePoint {
  week: string
  total: number
}

export function cumulativeStars(starredAt: string[], now: number, weeks = 26): CumulativePoint[] {
  const times = starredAt.map((value) => Date.parse(value)).filter((value) => Number.isFinite(value))
  const thisWeek = weekStart(now)
  const buckets = new Map<number, number>()
  for (let index = weeks - 1; index >= 0; index--) buckets.set(thisWeek - index * 7 * DAY, 0)
  for (const time of times) {
    const key = weekStart(time)
    if (buckets.has(key)) buckets.set(key, (buckets.get(key) ?? 0) + 1)
  }
  let running = 0
  return [...buckets.entries()].map(([start, stars]) => {
    running += stars
    return { week: new Date(start).toISOString().slice(0, 10), total: running }
  })
}
