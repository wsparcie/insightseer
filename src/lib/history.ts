import { cacheGet, cacheSet } from './cache'

export interface DailyTrafficPoint {
  day: string
  views: number
  uniques: number
}

export interface Snapshot {
  date: string
  stars: number
  forks: number
  repos: number
  daily: DailyTrafficPoint[]
}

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
    }
  }
  return out
}
