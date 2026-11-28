import Link from 'next/link'
import { SignInButton, SignOutButton } from '@/components/AuthButtons'
import { getAuth } from '@/lib/auth'

export const dynamic = 'force-dynamic'

export default async function Privacy() {
  const auth = await getAuth()
  return (
    <main>
      <header className="bar">
        <h1>Privacy</h1>
        <div className="who">{auth ? <SignOutButton /> : <SignInButton />}</div>
      </header>

      <section className="panel">
        <h2>What Insightseer reads</h2>
        <p>
          To build the ranking, Insightseer uses your GitHub OAuth token (scope <code>read:user</code> and{' '}
          <code>repo</code>) to read, on your behalf:
        </p>
        <ul>
          <li>your profile (login, name, avatar),</li>
          <li>the repositories you own, collaborate on, or can see through your organisations,</li>
          <li>for the most-starred of those: star history, the last 14 days of traffic, and language usage.</li>
        </ul>
        <p>
          The <code>repo</code> scope grants read <em>and write</em> access to private repositories, because GitHub
          does not offer a read-only scope for them. Insightseer never writes: it only issues read requests.
        </p>
      </section>

      <section className="panel">
        <h2>What is stored, and for how long</h2>
        <p>There is no database. Insightseer keeps these things in its cache (Redis, or process memory in development):</p>
        <ul>
          <li>GitHub responses, cached for 10 minutes to a day so that reopening the dashboard is free.</li>
          <li>ETag values and response bodies, kept up to 7 days so a refresh does not burn GitHub's request limit.</li>
          <li>A daily snapshot of your aggregate stars, forks and daily traffic, kept up to about a year (and evicted earlier under memory pressure).</li>
        </ul>
        <p>The GitHub token lives only in an encrypted session cookie (eight hours) and is read on the server; it is never sent to the browser.</p>
      </section>

      <section className="panel">
        <h2>Deleting your data</h2>
        <p>
          Use the <strong>Delete my data</strong> button on the dashboard to clear every cached item and snapshot
          for your account, then sign out. Revoking the OAuth app at{' '}
          <a href="https://github.com/settings/connections/applications" target="_blank" rel="noreferrer">
            GitHub → Settings → Applications
          </a>{' '}
          also stops Insightseer from reading your account again.
        </p>
      </section>

      <p className="notice">
        <Link href="/">← Back</Link>
      </p>
    </main>
  )
}
