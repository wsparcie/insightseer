import { NextResponse } from 'next/server'
import { getAuth } from '@/lib/auth'
import { acquire, purge } from '@/lib/cache'
import { cachePrefix } from '@/lib/dashboard'

export const dynamic = 'force-dynamic'

/** Drops the signed-in user's cached GitHub data so the next load fetches it again. Once a minute per user. */
export async function POST(request: Request) {
  // A same-site check on top of the session cookie's SameSite=Lax
  const origin = request.headers.get('origin')
  if (origin && origin !== new URL(request.url).origin) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 })
  }
  const auth = await getAuth()
  if (!auth) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  if (!(await acquire(`is:v1:cooldown:${auth.login.toLowerCase()}`, 60))) {
    return NextResponse.json({ error: 'wait a minute before refreshing again' }, { status: 429 })
  }
  const removed = await purge(cachePrefix(auth.login))
  return NextResponse.json({ refreshed: removed })
}
