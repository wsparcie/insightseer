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
          Insightseer is a beta student and hobby project. You sign in on github.com, not here: this site never sees
          your GitHub password. By default it asks GitHub only for your profile and your public repositories, and it
          only reads. Private repositories are a separate opt-in after you sign in. It keeps a short daily snapshot
          of your totals in its cache. You can revoke access at any time in your{' '}
          <a href="https://github.com/settings/applications" rel="noopener noreferrer">
            GitHub application settings
          </a>
          . Read the <Link href="/privacy">privacy policy</Link> or inspect the{' '}
          <a href="https://github.com/wsparcie/insightseer" rel="noopener noreferrer">
            source code
          </a>
          .
        </p>
      </section>
    </main>
  )
}
