import { beforeAll, describe, expect, it } from 'vitest'
import { acquire, cacheGet, cacheSet, cached, increment, purge } from '@/lib/cache'

// These test the in-memory cache. CI sets REDIS_URL for its services, so it is cleared before the cache is first
// used (the client is created lazily).
beforeAll(() => {
  delete process.env.REDIS_URL
})

describe('cached', () => {
  it('loads once and serves the stored value afterwards', async () => {
    let calls = 0
    const load = async () => ({ n: ++calls })
    expect(await cached('t:once', 60, load)).toEqual({ n: 1 })
    expect(await cached('t:once', 60, load)).toEqual({ n: 1 })
    expect(calls).toBe(1)
  })

  it('shares one load between concurrent callers', async () => {
    let calls = 0
    const load = async () => {
      await new Promise((resolve) => setTimeout(resolve, 20))
      return ++calls
    }
    const results = await Promise.all([cached('t:flight', 60, load), cached('t:flight', 60, load), cached('t:flight', 60, load)])
    expect(results).toEqual([1, 1, 1])
  })

  it('does not keep a failed load', async () => {
    await expect(cached('t:fail', 60, async () => { throw new Error('boom') })).rejects.toThrow('boom')
    expect(await cached('t:fail', 60, async () => 'recovered')).toBe('recovered')
  })

  it('stores null results, which GitHub traffic returns for repositories you cannot push to', async () => {
    let calls = 0
    const load = async () => { calls++; return null }
    expect(await cached('t:null', 60, load)).toBeNull()
    expect(await cached('t:null', 60, load)).toBeNull()
    expect(calls).toBe(1)
  })
})

describe('purge and acquire', () => {
  it('purge removes only the keys under the prefix', async () => {
    await cached('p:a:1', 60, async () => 1)
    await cached('p:a:2', 60, async () => 2)
    await cached('p:b:1', 60, async () => 3)
    expect(await purge('p:a:')).toBe(2)
    expect(await cached('p:b:1', 60, async () => 99)).toBe(3)
    expect(await cached('p:a:1', 60, async () => 7)).toBe(7)
  })

  it('acquire grants a lock once until it expires', async () => {
    expect(await acquire('lock:x', 60)).toBe(true)
    expect(await acquire('lock:x', 60)).toBe(false)
  })
})

describe('raw cache and increment', () => {
  it('stores and reads raw strings (for ETag bodies and snapshots)', async () => {
    await cacheSet('raw:k', '{"a":1}', 60)
    expect(await cacheGet('raw:k')).toBe('{"a":1}')
    expect(await cacheGet('raw:missing')).toBeNull()
  })

  it('increment counts inside a fixed window', async () => {
    expect(await increment('inc:k', 60)).toBe(1)
    expect(await increment('inc:k', 60)).toBe(2)
    expect(await increment('inc:k', 60)).toBe(3)
  })
})
