import Redis from 'ioredis'

// GitHub allows 5,000 authenticated requests an hour per user. Responses are kept for a while so that opening
// the dashboard again, or two tabs at once, costs no extra requests. Redis when REDIS_URL is set, otherwise
// a Map in the process.

interface MemoryEntry {
  value: string
  expires: number
}

const memory = new Map<string, MemoryEntry>()
const inFlight = new Map<string, Promise<unknown>>()

let redis: Redis | null | undefined

function client(): Redis | null {
  if (redis !== undefined) return redis
  const url = process.env.REDIS_URL
  if (!url) {
    redis = null
    return redis
  }
  // Commands wait in the offline queue while the connection is being made, so the first requests after a start
  // are cached too; maxRetriesPerRequest makes them fail (and fall back to the loader) when Redis is really down.
  redis = new Redis(url, { maxRetriesPerRequest: 2, connectTimeout: 3000 })
  // A cache outage must not take the dashboard down: errors are logged and calls fall back to the loader.
  redis.on('error', (error: Error) => console.error('redis:', error.message))
  return redis
}

async function read(key: string): Promise<string | null> {
  const r = client()
  if (r) {
    try {
      return await r.get(key)
    } catch {
      return null
    }
  }
  const entry = memory.get(key)
  if (!entry) return null
  if (entry.expires < Date.now()) {
    memory.delete(key)
    return null
  }
  return entry.value
}

async function write(key: string, value: string, ttlSeconds: number): Promise<void> {
  const r = client()
  if (r) {
    try {
      await r.set(key, value, 'EX', ttlSeconds)
    } catch {
      // not cached, the next call loads it again
    }
    return
  }
  memory.set(key, { value, expires: Date.now() + ttlSeconds * 1000 })
}

/** Returns the cached value for `key`, or runs `loader`, stores its result for `ttlSeconds` and returns that. */
export async function cached<T>(key: string, ttlSeconds: number, loader: () => Promise<T>): Promise<T> {
  const hit = await read(key)
  if (hit !== null) return JSON.parse(hit) as T

  // Concurrent callers of the same key share one load instead of each calling GitHub.
  const running = inFlight.get(key) as Promise<T> | undefined
  if (running) return running

  const promise = (async () => {
    const value = await loader()
    await write(key, JSON.stringify(value), ttlSeconds)
    return value
  })()
  inFlight.set(key, promise)
  try {
    return await promise
  } finally {
    inFlight.delete(key)
  }
}

/** Removes every cached entry whose key starts with `prefix`. */
export async function purge(prefix: string): Promise<number> {
  const r = client()
  let removed = 0
  if (r) {
    try {
      let cursor = '0'
      do {
        const [next, keys] = await r.scan(cursor, 'MATCH', `${prefix}*`, 'COUNT', 200)
        cursor = next
        if (keys.length > 0) removed += await r.unlink(...keys)
      } while (cursor !== '0')
    } catch {
      // best effort
    }
    return removed
  }
  for (const key of [...memory.keys()]) {
    if (key.startsWith(prefix)) {
      memory.delete(key)
      removed++
    }
  }
  return removed
}

/** A short lock, for rate-limiting an action per user. True when the caller got it. */
export async function acquire(key: string, ttlSeconds: number): Promise<boolean> {
  const r = client()
  if (r) {
    try {
      return (await r.set(key, '1', 'EX', ttlSeconds, 'NX')) === 'OK'
    } catch {
      return true
    }
  }
  const entry = memory.get(key)
  if (entry && entry.expires > Date.now()) return false
  memory.set(key, { value: '1', expires: Date.now() + ttlSeconds * 1000 })
  return true
}

export async function cacheHealthy(): Promise<boolean> {
  const r = client()
  if (!r) return true
  try {
    return (await r.ping()) === 'PONG'
  } catch {
    return false
  }
}

/** Raw string read, for values that are not JSON-shaped (ETag bodies, snapshots). */
export async function cacheGet(key: string): Promise<string | null> {
  return read(key)
}

/** Raw string write with a TTL. */
export async function cacheSet(key: string, value: string, ttlSeconds: number): Promise<void> {
  await write(key, value, ttlSeconds)
}

/**
 * Increments a counter and returns its new value. The TTL is set on the first increment, so the window is a
 * fixed window from the first hit. Returns 0 (and never throws) when the store is unavailable.
 */
export async function increment(key: string, ttlSeconds: number): Promise<number> {
  const r = client()
  if (r) {
    try {
      const value = await r.incr(key)
      if (value === 1) await r.expire(key, ttlSeconds)
      return value
    } catch {
      return 0
    }
  }
  const entry = memory.get(key)
  if (entry && entry.expires > Date.now()) {
    const value = Number.parseInt(entry.value, 10) + 1
    memory.set(key, { value: String(value), expires: entry.expires })
    return value
  }
  memory.set(key, { value: '1', expires: Date.now() + ttlSeconds * 1000 })
  return 1
}
