import { redirect } from 'next/navigation'
import { SignInButton } from '@/components/AuthButtons'
import { getAuth } from '@/lib/auth'

export const dynamic = 'force-dynamic'

export default async function Home() {
  if (await getAuth()) redirect('/dashboard')
  return (
    <main>
      <section className="hero">
        <h1>Insightseer</h1>
        <p>
          See which of your repositories people actually care about: stars over time, how many forks turn into
          real work, and the traffic GitHub only shows to owners.
        </p>
        <SignInButton />
        <p className="notice">
          Read-only: Insightseer asks GitHub for your profile and for public repositories you own, and stores
          nothing. Its data is cached for an hour or less.
        </p>
      </section>
    </main>
  )
}
