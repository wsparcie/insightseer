import Redis from 'ioredis'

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
  redis = new Redis(url, { maxRetriesPerRequest: 2, connectTimeout: 3000 })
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
    }
    return
  }
  memory.set(key, { value, expires: Date.now() + ttlSeconds * 1000 })
}

export async function cached<T>(key: string, ttlSeconds: number, loader: () => Promise<T>): Promise<T> {
  const hit = await read(key)
  if (hit !== null) return JSON.parse(hit) as T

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

export async function cacheGet(key: string): Promise<string | null> {
  return read(key)
}

export async function cacheSet(key: string, value: string, ttlSeconds: number): Promise<void> {
  await write(key, value, ttlSeconds)
}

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
