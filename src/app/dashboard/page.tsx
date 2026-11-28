import { redirect } from 'next/navigation'
import { RefreshButton } from '@/components/RefreshButton'
import { SignOutButton } from '@/components/AuthButtons'
import { LanguageChart, StarVelocityChart, TrafficChart } from '@/components/Charts'
import { getAuth } from '@/lib/auth'
import { type Dashboard as DashboardData, loadDashboard } from '@/lib/dashboard'
import { GitHubError } from '@/lib/github'
import { WEIGHTS } from '@/lib/score'

export const dynamic = 'force-dynamic'

const number = new Intl.NumberFormat('en')
const orDash = (value: number | null) => (value === null ? '–' : number.format(value))

export default async function Dashboard() {
  const auth = await getAuth()
  if (!auth) redirect('/')

  let data: DashboardData
  try {
    data = await loadDashboard(auth.token, auth.login)
  } catch (error) {
    if (error instanceof GitHubError && error.status === 401) redirect('/')
    const rateLimited = error instanceof GitHubError && (error.status === 403 || error.status === 429)
    return (
      <main>
        <p>{rateLimited ? 'GitHub is limiting requests right now. Try again in a few minutes.' : 'GitHub did not answer. Try again in a moment.'}</p>
        <RefreshButton />
      </main>
    )
  }

  return (
    <main>
      <header className="bar">
        <h1>Insightseer</h1>
        <div className="who">
          {auth.image && <img src={auth.image} alt="" width={28} height={28} />}
          <span>{auth.login}</span>
          <RefreshButton />
          <SignOutButton />
        </div>
      </header>

      <div className="cards">
        <div className="card"><div className="label">Repositories</div><div className="value">{number.format(data.totals.repos)}</div></div>
        <div className="card"><div className="label">Stars</div><div className="value">{number.format(data.totals.stars)}</div></div>
        <div className="card"><div className="label">Forks</div><div className="value">{number.format(data.totals.forks)}</div></div>
        <div className="card"><div className="label">Views, 14 days</div><div className="value">{number.format(data.totals.views14d)}</div></div>
        <div className="card"><div className="label">Unique visitors</div><div className="value">{number.format(data.totals.uniques14d)}</div></div>
      </div>

      <div className="grid">
        <section className="panel">
          <h2>Star velocity</h2>
          <p className="hint">New stars a week across your repositories (newest 300 stars of each of the top {data.detailed}).</p>
          <StarVelocityChart data={data.weeklyStars} />
        </section>
        <section className="panel">
          <h2>Traffic</h2>
          <p className="hint">Page views and unique visitors a day, last 14 days. GitHub shares this only with repository owners.</p>
          {data.dailyTraffic.length > 0 ? <TrafficChart data={data.dailyTraffic} /> : <p className="muted">No traffic data available.</p>}
        </section>
        <section className="panel">
          <h2>Languages</h2>
          <p className="hint">Share of code across your repositories.</p>
          {data.languages.length > 0 ? <LanguageChart data={data.languages} /> : <p className="muted">No language data.</p>}
        </section>
      </div>

      <section className="panel">
        <h2>Influence ranking</h2>
        <p className="hint">
          Score = stars × {WEIGHTS.stars} + forks × {WEIGHTS.forks} + watchers × {WEIGHTS.watchers} + views × {WEIGHTS.views} + unique visitors × {WEIGHTS.uniques}.
          Forks per star shows how much of the interest turns into people building on the work.
        </p>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>#</th><th>Repository</th><th>Score</th><th>Stars</th><th>+30 d</th><th>Forks</th><th>Forks/star</th><th>Watchers</th><th>Views</th><th>Visitors</th>
              </tr>
            </thead>
            <tbody>
              {data.rows.map((row) => (
                <tr key={row.name}>
                  <td>{row.rank}</td>
                  <td>
                    <a href={row.url} target="_blank" rel="noreferrer">{row.name}</a>
                    {row.archived && <span className="tag">archived</span>}
                    {row.language && <span className="tag">{row.language}</span>}
                    {row.description && <div className="desc">{row.description}</div>}
                  </td>
                  <td><strong>{number.format(row.score)}</strong></td>
                  <td>{number.format(row.stars)}</td>
                  <td className={row.starsLast30 ? 'up' : 'muted'}>{row.starsLast30 === null ? '–' : `+${row.starsLast30}`}</td>
                  <td>{number.format(row.forks)}</td>
                  <td>{row.ratio === null ? '–' : row.ratio.toFixed(2)}</td>
                  <td>{number.format(row.watchers)}</td>
                  <td>{orDash(row.views14d)}</td>
                  <td>{orDash(row.uniques14d)}</td>
                </tr>
              ))}
            </tbody>
          </table>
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
