import { redirect } from 'next/navigation'
import Link from 'next/link'
import { SignInButton } from '@/components/AuthButtons'
import { getAuth } from '@/lib/auth'

export const dynamic = 'force-dynamic'

export default async function Home() {
  if (await getAuth()) redirect('/dashboard')
  return (
    <main>
      <section className="hero nes-container is-rounded is-centered">
        <p className="eyebrow">8-bit GitHub analytics</p>
        <h1>Insightseer</h1>
        <p>
          See which of your repositories people actually care about: stars over time, how many forks turn into
          real work, and the traffic GitHub only shows to owners.
        </p>
        <SignInButton />
        <p className="notice">
          Insightseer asks GitHub for your profile and the repositories you can access — public and private, yours
          and your organisations&apos;. It only reads, never writes, and keeps a short daily snapshot of your totals in
          its cache. Before signing in, read the{' '}
          <Link href="/privacy">privacy policy</Link>.
        </p>
      </section>
    </main>
  )
}
