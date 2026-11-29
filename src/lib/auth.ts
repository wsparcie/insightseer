import { cookies } from 'next/headers'
import type { NextAuthOptions } from 'next-auth'
import { decode } from 'next-auth/jwt'
import GitHub from 'next-auth/providers/github'
import { safeRedirect } from './redirect'
import { DEFAULT_SCOPE, hasPrivateAccess } from './scope'

export const authOptions: NextAuthOptions = {
  providers: [
    GitHub({
      clientId: process.env.GITHUB_ID ?? '',
      clientSecret: process.env.GITHUB_SECRET ?? '',
      // Public repositories only by default. `repo` is the only scope that reads private ones and it also allows
      // writing to them, so it is asked for separately, when the user presses "Include private repositories"
      // (signIn with an overriding scope, see PrivateAccessButton).
      authorization: { params: { scope: DEFAULT_SCOPE } },
    }),
  ],
  session: { strategy: 'jwt', maxAge: 8 * 60 * 60 },
  callbacks: {
    redirect: ({ url, baseUrl }) => safeRedirect(url, baseUrl),
    // The GitHub token lives only in the encrypted session cookie and is read on the server (getAuth).
    // It is deliberately not copied into `session`, which /api/auth/session sends to the browser.
    async jwt({ token, account, profile }) {
      if (account?.access_token) {
        token.accessToken = account.access_token
        token.scope = account.scope ?? ''
      }
      if (profile && typeof (profile as { login?: unknown }).login === 'string') {
        token.login = (profile as { login: string }).login
      }
      return token
    },
  },
}

export interface Auth {
  login: string
  name: string | null
  image: string | null
  token: string
  /** the token can read private repositories (the repo scope was granted) */
  privateAccess: boolean
}

/** The signed-in GitHub user and their token, or null. Server-side only. */
export async function getAuth(): Promise<Auth | null> {
  const secret = process.env.NEXTAUTH_SECRET
  if (!secret) return null
  const jar = await cookies()
  const raw =
    jar.get('__Secure-next-auth.session-token')?.value ?? jar.get('next-auth.session-token')?.value
  if (!raw) return null
  const jwt = await decode({ token: raw, secret })
  const token = typeof jwt?.accessToken === 'string' ? jwt.accessToken : null
  const login = typeof jwt?.login === 'string' ? jwt.login : null
  if (!jwt || !token || !login) return null
  return {
    login,
    name: typeof jwt.name === 'string' ? jwt.name : null,
    image: typeof jwt.picture === 'string' ? jwt.picture : null,
    token,
    privateAccess: hasPrivateAccess(jwt.scope),
  }
}
