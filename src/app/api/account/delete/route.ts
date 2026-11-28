import { NextResponse } from 'next/server'
import { getAuth } from '@/lib/auth'
import { purge } from '@/lib/cache'
import { snapshotPrefix } from '@/lib/history'

export const dynamic = 'force-dynamic'

/** Clears every cached item and snapshot for the signed-in user (there is no database). */
export async function POST(request: Request) {
  const origin = request.headers.get('origin')
  if (origin && origin !== new URL(request.url).origin) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 })
  }
  const auth = await getAuth()
  if (!auth) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })

  const login = auth.login.toLowerCase()
  let removed = 0
  for (const prefix of [`is:v1:${login}:`, snapshotPrefix(login), `github:etag:${login}:`, `github:body:${login}:`]) {
    removed += await purge(prefix)
  }
  return NextResponse.json({ removed })
}
