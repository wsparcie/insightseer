import { cacheGet, cacheSet } from './cache'

// GitHub only shares the last 14 days of traffic. To keep a longer view, the dashboard records a daily snapshot
// (aggregate stars, forks and per-day traffic) that survives the 14-day window and is merged back into the
// traffic chart on later loads. Snapshots are best-effort: they live in the same bounded cache and may be evicted.
//
// Snapshots use their own key prefix (not cachePrefix) so "Refresh data" clears the short-lived GitHub responses
// without discarding history; only "Delete my data" removes snapshots.

export interface DailyTrafficPoint {
  day: string
  views: number
  uniques: number
}

export interface Snapshot {
  /** YYYY-MM-DD the snapshot was recorded */
  date: string
  stars: number
  forks: number
  repos: number
  daily: DailyTrafficPoint[]
}

// ~13 months. The Redis instance is bounded (64 MB, allkeys-lru), so this is an upper bound, not a guarantee.
const SNAPSHOT_TTL = 400 * 24 * 60 * 60

const DAY = 24 * 60 * 60 * 1000

export function snapshotPrefix(login: string): string {
  return `is:v1:snap:${login.toLowerCase()}:`
}

function snapshotKey(login: string, date: string): string {
  return `${snapshotPrefix(login)}${date}`
}

export function todayString(now = Date.now()): string {
  return new Date(now).toISOString().slice(0, 10)
}

export async function recordSnapshot(login: string, snapshot: Snapshot): Promise<void> {
  await cacheSet(snapshotKey(login, snapshot.date), JSON.stringify(snapshot), SNAPSHOT_TTL)
}

/** Snapshots for the `days` days ending today, oldest first. Days without a snapshot are simply absent. */
export async function readSnapshots(login: string, days: number): Promise<Snapshot[]> {
  const out: Snapshot[] = []
  const now = Date.now()
  for (let offset = days - 1; offset >= 0; offset--) {
    const date = new Date(now - offset * DAY).toISOString().slice(0, 10)
    const raw = await cacheGet(snapshotKey(login, date))
    if (raw === null) continue
    try {
      out.push(JSON.parse(raw) as Snapshot)
    } catch {
      // ignore a corrupt snapshot
    }
  }
  return out
}
