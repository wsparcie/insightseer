import { cacheHealthy } from '@/lib/cache'

export const dynamic = 'force-dynamic'

export async function GET() {
  const cache = await cacheHealthy()
  return Response.json({ status: cache ? 'ok' : 'degraded', cache: cache ? 'ok' : 'down' }, { status: cache ? 200 : 503 })
}
