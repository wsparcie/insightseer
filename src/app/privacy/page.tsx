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
        <h2 className="title">Who is responsible</h2>
        <p>
          The controller of your personal data is the operator of this service, a personal project that is not a
          company service and has no advertising or analytics. Contact for any privacy question or request:{' '}
          <a href="mailto:privacy@ksztabert.eu">privacy@ksztabert.eu</a>.
        </p>
      </section>

      <section className="panel nes-container is-rounded with-title">
        <h2 className="title">What is processed</h2>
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
        <p>
          There is no database. Your login, your GitHub token, the granted scope and your avatar address live in an
          encrypted session cookie that expires after eight hours. It is read on the server; the token is never sent
          to the browser.
        </p>
        <p>The server keeps these things in its cache (Redis, or process memory in development):</p>
        <ul className="nes-list is-disc">
          <li>computed results from GitHub (repositories, traffic, star history, languages), cached for 10 minutes to 24 hours,</li>
          <li>ETag values and response bodies, kept for 7 days so a refresh does not burn GitHub&apos;s request limit,</li>
          <li>a daily snapshot of your aggregate stars, forks and daily traffic, kept for 400 days,</li>
          <li>short-lived rate-limit and refresh-cooldown counters keyed by your login (one minute).</li>
        </ul>
        <p>
          All cache entries expire on their own; they may be evicted earlier under memory pressure. Nothing is sold
          and there are no analytics or advertising trackers.
        </p>
      </section>

      <section className="panel nes-container is-rounded with-title">
        <h2 className="title">Legal basis</h2>
        <p>
          Providing the service you asked for by signing in (GDPR art. 6(1)(b)), and the security of the service,
          such as abuse and rate limiting (art. 6(1)(f)).
        </p>
      </section>

      <section className="panel nes-container is-rounded with-title">
        <h2 className="title">Recipients</h2>
        <ul className="nes-list is-disc">
          <li>GitHub, the source of the data, which receives the requests Insightseer makes with your token.</li>
          <li>
            Cloudflare, which carries the traffic to the service and keeps network, security and access logs that
            include IP addresses.
          </li>
        </ul>
        <p>
          IP addresses and browser details are not stored by the application itself. Your data is not shared with
          anyone else.
        </p>
      </section>

      <section className="panel nes-container is-rounded with-title">
        <h2 className="title">Your rights</h2>
        <p>
          You can ask for access, rectification, erasure, restriction, portability, and you can object to processing
          based on legitimate interest. Signing out clears the session cookie. The <strong>Delete my data</strong>{' '}
          button on the dashboard clears every cached item and snapshot for your account and signs you out; an
          e-mail request to the address above is handled the same way. Revoking the OAuth app at{' '}
          <a href="https://github.com/settings/connections/applications" target="_blank" rel="noreferrer">
            GitHub → Settings → Applications
          </a>{' '}
          also stops Insightseer from reading your account again. For anything else, write to{' '}
          <a href="mailto:privacy@ksztabert.eu">privacy@ksztabert.eu</a>.
        </p>
        <p>
          You have the right to lodge a complaint with the supervisory authority: Prezes Urzędu Ochrony Danych
          Osobowych, ul. Stawki 2, 00-193 Warszawa,{' '}
          <a href="https://uodo.gov.pl" target="_blank" rel="noreferrer">
            uodo.gov.pl
          </a>
          .
        </p>
      </section>

      <p className="notice">Last updated: 29 November 2026</p>

      <p className="notice">
        <Link href="/">← Back</Link>
      </p>
    </main>
  )
}
