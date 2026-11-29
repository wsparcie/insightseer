import NextAuth from 'next-auth'
import { authOptions } from '@/lib/auth'
import { withoutBadCallbackUrl } from '@/lib/redirect'

const handler = NextAuth(authOptions)

function guarded(...args: Parameters<typeof handler>): ReturnType<typeof handler> {
  const clean = withoutBadCallbackUrl(new URL(args[0].url))
  if (clean !== null) return Promise.resolve(new Response(null, { status: 307, headers: { Location: clean } }))
  return handler(...args)
}

export { guarded as GET, guarded as POST }
