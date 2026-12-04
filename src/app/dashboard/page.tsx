import Link from 'next/link'
import { redirect } from 'next/navigation'
import { DeleteDataButton, PrivateAccessButton, SignOutButton } from '@/components/AuthButtons'
import { RefreshButton } from '@/components/RefreshButton'
import { CompareChart, CumulativeChart, LanguageChart, StarVelocityChart, TrafficChart } from '@/components/Charts'
import { ContributionCalendar } from '@/components/ContributionCalendar'
import { getAuth } from '@/lib/auth'
import { type Dashboard as DashboardData, loadDashboard } from '@/lib/dashboard'
import { GitHubError } from '@/lib/github'
import { userOverLimit } from '@/lib/rate'
import { WEIGHTS } from '@/lib/score'

export const dynamic = 'force-dynamic'

const number = new Intl.NumberFormat('en')
const orDash = (value: number | null) => (value === null ? '-' : number.format(value))
const formatDate = (value: string) =>
  new Date(value).toLocaleDateString('en-GB', { timeZone: 'UTC', year: 'numeric', month: 'short', day: 'numeric' })
const websiteHref = (value: string) => (/^https?:\/\//i.test(value) ? value : `https://${value}`)
const formatKb = (kb: number) =>
  kb >= 1024 * 1024 ? `${Math.round((kb / 1024 / 1024) * 10) / 10} GB` : `${Math.round(kb / 1024)} MB`

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="stat">
      <div className="stat-value">{typeof value === 'number' ? number.format(value) : value}</div>
      <div className="stat-label">{label}</div>
    </div>
  )
}

export default async function Dashboard({
  searchParams,
}: {
  searchParams: Promise<{ owner?: string }>
}) {
  const auth = await getAuth()
  if (!auth) redirect('/')

  if (await userOverLimit(auth.login)) {
    return (
      <main>
        <header className="bar">
          <h1>Insightseer</h1>
        </header>
        <section className="panel nes-container is-rounded with-title">
          <h2 className="title">Slow down</h2>
          <p className="muted">
            You have loaded the dashboard too many times in the last minute. Wait a moment and try again, the
            results are cached, so reopening them does not cost GitHub requests.
          </p>
        </section>
      </main>
    )
  }

  const { owner } = await searchParams
  let data: DashboardData
  try {
    data = await loadDashboard(auth.token, auth.login, typeof owner === 'string' ? owner : undefined, auth.privateAccess)
  } catch (error) {
    if (error instanceof GitHubError && error.status === 401) {
      return (
        <main>
          <header className="bar">
            <h1>Insightseer</h1>
            <SignOutButton />
          </header>
          <section className="panel nes-container is-rounded with-title">
            <h2 className="title">Session expired</h2>
            <p className="muted">
              Your GitHub sign-in is no longer valid (the token was revoked or expired). Sign in again to continue.
            </p>
            <SignOutButton />
          </section>
        </main>
      )
    }
    const rateLimited = error instanceof GitHubError && (error.status === 403 || error.status === 429)
    return (
      <main>
        <header className="bar">
          <h1>Insightseer</h1>
          <SignOutButton />
        </header>
        <section className="panel nes-container is-rounded with-title">
          <h2 className="title">{rateLimited ? 'GitHub is limiting requests' : 'GitHub did not answer'}</h2>
          <p className="muted">
            {rateLimited
              ? 'GitHub limits how many requests one account can make an hour. Insightseer caches results, so try again in a few minutes, it should recover on its own.'
              : 'GitHub could not be reached. This is usually temporary; try again in a moment.'}
          </p>
          <RefreshButton />
        </section>
      </main>
    )
  }

  const ownerHref = (value: string) => (value === 'all' ? '/dashboard' : `/dashboard?owner=${encodeURIComponent(value)}`)

  return (
    <main>
      <header className="bar">
        <h1>Insightseer</h1>
        <div className="who">
          {auth.image && <img className="nes-avatar is-rounded" src={auth.image} alt="" width={32} height={32} />}
          <span>{auth.login}</span>
          <RefreshButton />
          <SignOutButton />
        </div>
      </header>

      {data.profile && (
        <section className="panel nes-container is-rounded with-title">
          <h2 className="title">GitHub profile</h2>
          <div className="profile-head">
            {data.profile.avatarUrl && (
              <img className="profile-avatar" src={data.profile.avatarUrl} alt="" width={64} height={64} />
            )}
            <div>
              <div className="profile-name">
                <a href={data.profile.url} target="_blank" rel="noreferrer">{data.profile.name ?? data.login}</a>
              </div>
              {data.profile.name && <div className="profile-login">@{data.login}</div>}
              {data.profile.bio && <p className="profile-bio">{data.profile.bio}</p>}
              <div className="profile-meta">
                {data.profile.company && <span>{data.profile.company}</span>}
                {data.profile.location && <span>{data.profile.location}</span>}
                {data.profile.blog && (
                  <a href={websiteHref(data.profile.blog)} target="_blank" rel="noreferrer">{data.profile.blog}</a>
                )}
                {data.profile.twitter && (
                  <a href={`https://x.com/${data.profile.twitter}`} target="_blank" rel="noreferrer">
                    @{data.profile.twitter}
                  </a>
                )}
                <span>Joined {formatDate(data.profile.createdAt)}</span>
              </div>
            </div>
          </div>
          <div className="stat-grid">
            <Stat label="Followers" value={data.profile.followers} />
            <Stat label="Following" value={data.profile.following} />
            <Stat label="Public repositories" value={data.profile.publicRepos} />
            <Stat label="Public gists" value={data.profile.publicGists} />
            {data.profile.privateRepos !== null && <Stat label="Private repositories" value={data.profile.privateRepos} />}
            {data.profile.privateGists !== null && <Stat label="Private gists" value={data.profile.privateGists} />}
            <Stat label="Stars earned" value={data.profile.starsEarned} />
            {data.profile.diskUsageKb !== null && <Stat label="Disk usage" value={formatKb(data.profile.diskUsageKb)} />}
            {data.profile.twoFactor !== null && (
              <Stat label="Two-factor auth" value={data.profile.twoFactor ? 'On' : 'Off'} />
            )}
          </div>
        </section>
      )}

      {(data.allTime || data.social) && (
        <section className="panel nes-container is-rounded with-title">
          <h2 className="title">GitHub stats</h2>
          <p className="hint">All-time totals from the GitHub Search API (approximate), plus what you star and watch.</p>
          <div className="stat-grid">
            {data.allTime && <Stat label="Commits" value={orDash(data.allTime.commits)} />}
            {data.allTime && <Stat label="Pull requests" value={data.allTime.pullRequests} />}
            {data.allTime && <Stat label="Issues" value={data.allTime.issues} />}
            {data.social && <Stat label="Starred" value={data.social.starred} />}
            {data.social && <Stat label="Watching" value={data.social.watching} />}
          </div>
        </section>
      )}

      {data.organizations.length > 0 && (
        <section className="panel nes-container is-rounded with-title">
          <h2 className="title">Organizations</h2>
          <div className="orgs">
            {data.organizations.map((org) => (
              <a key={org.login} className="org" href={org.url} target="_blank" rel="noreferrer">
                {org.avatarUrl && <img src={org.avatarUrl} alt="" width={28} height={28} />}
                <span className="org-text">
                  <span className="org-name">{org.login}</span>
                  {org.description && <span className="org-desc">{org.description}</span>}
                </span>
              </a>
            ))}
          </div>
        </section>
      )}

      {data.contributions ? (
        <section className="panel nes-container is-rounded with-title">
          <h2 className="title">Contribution activity</h2>
          <p className="hint">Contributions in the last year, from GitHub&apos;s activity graph.</p>
          <div className="stat-grid">
            <Stat label="Contributions, last year" value={data.contributions.totalContributions} />
            <Stat label="Commits" value={data.contributions.commits} />
            <Stat label="Pull requests" value={data.contributions.pullRequests} />
            <Stat label="Pull request reviews" value={data.contributions.pullRequestReviews} />
            <Stat label="Issues" value={data.contributions.issues} />
            <Stat label="Repositories contributed to" value={data.contributions.repositoriesContributedTo} />
          </div>
          <ContributionCalendar days={data.contributions.days} />
        </section>
      ) : (
        <section className="panel nes-container is-rounded with-title">
          <h2 className="title">Contribution activity</h2>
          <p className="muted">Contribution data could not be loaded from GitHub.</p>
        </section>
      )}

      {!auth.privateAccess && (
        <p className="notice">
          Showing public repositories only. <PrivateAccessButton />
        </p>
      )}

      <nav className="owners" aria-label="Whose repositories to rank">
        <Link className={data.owner === 'all' ? 'nes-btn is-primary' : 'nes-btn'} href={ownerHref('all')}>
          All
        </Link>
        {data.owners.map((name) => (
          <Link key={name} className={data.owner === name ? 'nes-btn is-primary' : 'nes-btn'} href={ownerHref(name)}>
            {name}
          </Link>
        ))}
      </nav>

      <div className="cards">
        <div className="card nes-container is-rounded">
          <div className="icon-box"><i className="nes-icon github is-small" aria-hidden="true" /></div>
          <div>
            <div className="label">Repositories</div>
            <div className="value">{number.format(data.totals.repos)}</div>
          </div>
        </div>
        <div className="card nes-container is-rounded">
          <div className="icon-box"><i className="nes-icon star is-small" aria-hidden="true" /></div>
          <div>
            <div className="label">Stars</div>
            <div className="value">{number.format(data.totals.stars)}</div>
          </div>
        </div>
        <div className="card nes-container is-rounded">
          <div className="icon-box"><i className="nes-icon trophy is-small" aria-hidden="true" /></div>
          <div>
            <div className="label">Forks</div>
            <div className="value">{number.format(data.totals.forks)}</div>
          </div>
        </div>
        <div className="card nes-container is-rounded">
          <div className="icon-box"><i className="nes-icon like is-small" aria-hidden="true" /></div>
          <div>
            <div className="label">Views, 14 days</div>
            <div className="value">{number.format(data.totals.views14d)}</div>
          </div>
        </div>
        <div className="card nes-container is-rounded">
          <div className="icon-box"><i className="nes-icon heart is-small" aria-hidden="true" /></div>
          <div>
            <div className="label">Unique visitors</div>
            <div className="value">{number.format(data.totals.uniques14d)}</div>
          </div>
        </div>
        <div className="card nes-container is-rounded">
          <div className="icon-box"><i className="nes-icon coin is-small" aria-hidden="true" /></div>
          <div>
            <div className="label">Clones, 14 days</div>
            <div className="value">{number.format(data.totals.clones14d)}</div>
          </div>
        </div>
        <div className="card nes-container is-rounded">
          <div className="icon-box"><i className="nes-icon coin is-small" aria-hidden="true" /></div>
          <div>
            <div className="label">Unique cloners</div>
            <div className="value">{number.format(data.totals.clonesUniques14d)}</div>
          </div>
        </div>
      </div>

      <div className="grid">
        <section className="panel nes-container is-rounded with-title">
          <h2 className="title">Star velocity</h2>
          <p className="hint">New stars a week across your repositories (newest star history of each of the top {data.detailed}).</p>
          <StarVelocityChart data={data.weeklyStars} />
        </section>
        <section className="panel nes-container is-rounded with-title">
          <h2 className="title">Growth</h2>
          <p className="hint">Cumulative stars earned over time, from the star history Insightseer has seen.</p>
          <CumulativeChart data={data.cumulativeStars} />
        </section>
        <section className="panel nes-container is-rounded with-title">
          <h2 className="title">Traffic</h2>
          <p className="hint">
            Page views and unique visitors a day. The last 14 days come from GitHub; earlier days come from
            Insightseer&apos;s own daily snapshot.
          </p>
          {data.trafficHistory.length > 0 ? <TrafficChart data={data.trafficHistory} /> : <p className="muted">No traffic data available.</p>}
        </section>
        <section className="panel nes-container is-rounded with-title">
          <h2 className="title">Languages</h2>
          <p className="hint">Share of code across your repositories.</p>
          {data.languages.length > 0 ? <LanguageChart data={data.languages} /> : <p className="muted">No language data.</p>}
        </section>
      </div>

      {data.compare.length > 1 && (
        <section className="panel nes-container is-rounded with-title">
          <h2 className="title">Repositories compared</h2>
          <p className="hint">New stars a week for the most-starred repositories.</p>
          <CompareChart data={data.compare} />
        </section>
      )}

      <section className="panel nes-container is-rounded with-title">
        <h2 className="title">Influence ranking</h2>
        <p className="hint">
          Score = stars × {WEIGHTS.stars} + forks × {WEIGHTS.forks} + watchers × {WEIGHTS.watchers} + views × {WEIGHTS.views} + unique visitors × {WEIGHTS.uniques}.
          Forks per star shows how much of the interest turns into people building on the work.
        </p>
        <div className="table-wrap">
          <table className="nes-table is-bordered ranking-table">
            <thead>
              <tr>
                <th>#</th><th>Repository</th><th>Score</th><th>Stars</th><th>+30 d</th><th>Forks</th><th>Forks/star</th><th>Watchers</th><th>Views</th><th>Visitors</th><th>Clones</th><th>Cloners</th>
              </tr>
            </thead>
            <tbody>
              {data.rows.map((row) => (
                <tr key={row.name}>
                  <td>{row.rank}</td>
                  <td>
                    <a href={row.url} target="_blank" rel="noreferrer">{row.name}</a>
                    {row.private && <span className="tag">private</span>}
                    {data.owner === 'all' && row.owner !== data.login && <span className="tag">{row.owner}</span>}
                    {row.archived && <span className="tag">archived</span>}
                    {row.language && <span className="tag">{row.language}</span>}
                    {row.description && <div className="desc">{row.description}</div>}
                  </td>
                  <td><strong>{number.format(row.score)}</strong></td>
                  <td>{number.format(row.stars)}</td>
                  <td className={row.starsLast30 ? 'up' : 'muted'}>{row.starsLast30 === null ? '-' : `+${row.starsLast30}`}</td>
                  <td>{number.format(row.forks)}</td>
                  <td>{row.ratio === null ? '-' : row.ratio.toFixed(2)}</td>
                  <td>{number.format(row.watchers)}</td>
                  <td>{orDash(row.views14d)}</td>
                  <td>{orDash(row.uniques14d)}</td>
                  <td>{orDash(row.clones14d)}</td>
                  <td>{orDash(row.clonesUniques14d)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="actions">
          <a className="nes-btn" href={`/api/export?owner=${encodeURIComponent(data.owner)}`}>Export CSV</a>
          <a className="nes-btn" href={`/api/ranking?owner=${encodeURIComponent(data.owner)}`} target="_blank" rel="noreferrer">Share as image</a>
          <DeleteDataButton />
        </div>
        <p className="notice">
          {data.skippedForks > 0 && `${data.skippedForks} forked repositories are left out. `}
          Star history and traffic are loaded for the {data.detailed} most-starred repositories; the rest are ranked on stars, forks and watchers.
          Data as of {new Date(data.generatedAt).toLocaleString('en-GB', { timeZone: 'UTC' })} UTC.
        </p>
      </section>
    </main>
  )
}
