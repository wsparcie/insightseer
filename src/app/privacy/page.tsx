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

      <section className="panel nes-container is-rounded with-title">
        <h2 className="title">What Insightseer reads</h2>
        <p>
          To build the ranking, Insightseer uses your GitHub OAuth token to read, on your behalf:
        </p>
        <ul className="nes-list is-disc">
          <li>your GitHub login (your name and e-mail are not kept; your avatar is only shown to you from the session cookie),</li>
          <li>the public repositories you own or that belong to your organisations,</li>
          <li>for the most-starred of those: star history, the last 14 days of traffic, and language usage.</li>
        </ul>
        <p>
          By default the token has the scopes <code>read:user</code> and <code>public_repo</code>. Private
          repositories are included only if you press <strong>Include private repositories</strong>, which asks
          GitHub for the <code>repo</code> scope. That scope grants read <em>and write</em> access to private
          repositories, because GitHub does not offer a read-only scope for them. Insightseer never writes: it only
          issues read requests. You can sign out and sign in again to go back to public repositories only.
        </p>
      </section>

      <section className="panel nes-container is-rounded with-title">
        <h2 className="title">What is stored, and for how long</h2>
        <p>There is no database. Insightseer keeps these things in its cache (Redis, or process memory in development):</p>
        <ul className="nes-list is-disc">
          <li>GitHub responses, cached for 10 minutes to a day so that reopening the dashboard is free.</li>
          <li>ETag values and response bodies, kept up to 7 days so a refresh does not burn GitHub's request limit.</li>
          <li>A daily snapshot of your aggregate stars, forks and daily traffic, kept up to about a year (and evicted earlier under memory pressure).</li>
        </ul>
        <p>The GitHub token and your login live only in an encrypted session cookie (eight hours) and are read on the server; the token is never sent to the browser. IP addresses and browser details are not stored by the application or written to its logs.</p>
      </section>

      <section className="panel nes-container is-rounded with-title">
        <h2 className="title">Deleting your data</h2>
        <p>
          Use the <strong>Delete my data</strong> button on the dashboard to clear every cached item and snapshot
          for your account, then sign out. Revoking the OAuth app at{' '}
          <a href="https://github.com/settings/connections/applications" target="_blank" rel="noreferrer">
            GitHub → Settings → Applications
          </a>{' '}
          also stops Insightseer from reading your account again.
        </p>
      </section>

      <section className="panel nes-container is-rounded with-title">
        <h2 className="title">Who runs it, and how to reach me</h2>
        <p>
          Insightseer is a personal project run by the owner of ksztabert.eu. It is not a company service and has no
          advertising or analytics. Questions, access or deletion requests, and security reports:{' '}
          <a href="mailto:privacy@ksztabert.eu">privacy@ksztabert.eu</a>. Besides the button above, a deletion
          request by e-mail is handled the same way: the cached data for your login is removed.
        </p>
      </section>

      <p className="notice">
        <Link href="/">← Back</Link>
      </p>
    </main>
  )
}
