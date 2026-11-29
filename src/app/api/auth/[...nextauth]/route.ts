import NextAuth from 'next-auth'
import { authOptions } from '@/lib/auth'
import { withoutBadCallbackUrl } from '@/lib/redirect'

const handler = NextAuth(authOptions) as (req: Request, ctx: unknown) => Promise<Response>

async function guarded(req: Request, ctx: unknown): Promise<Response> {
  const clean = withoutBadCallbackUrl(new URL(req.url))
  if (clean !== null) return new Response(null, { status: 307, headers: { Location: clean } })
  return handler(req, ctx)
}

export { guarded as GET, guarded as POST }
