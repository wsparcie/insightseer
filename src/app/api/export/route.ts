import { getAuth } from '@/lib/auth'
import { loadDashboard } from '@/lib/dashboard'
import { userOverLimit } from '@/lib/rate'

export const dynamic = 'force-dynamic'

function cell(value: string | number | boolean | null): string {
  if (value === null) return ''
  const text = String(value)
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

function row(values: (string | number | boolean | null)[]): string {
  return values.map(cell).join(',')
}

export async function GET(request: Request) {
  const auth = await getAuth()
  if (!auth) return new Response('unauthorized', { status: 401 })
  if (await userOverLimit(auth.login)) return new Response('slow down', { status: 429 })

  const url = new URL(request.url)
  const owner = url.searchParams.get('owner') ?? undefined
  const data = await loadDashboard(auth.token, auth.login, owner ?? undefined, auth.privateAccess)

  const header = row([
    'rank', 'repository', 'owner', 'private', 'archived', 'score', 'stars', 'stars_last_30',
    'forks', 'forks_per_star', 'watchers', 'views_14d', 'uniques_14d', 'clones_14d', 'clones_uniques_14d',
    'momentum', 'language',
  ])
  const lines = data.rows.map((repo) =>
    row([
      repo.rank,
      repo.name,
      repo.owner,
      repo.private,
      repo.archived,
      repo.score,
      repo.stars,
      repo.starsLast30,
      repo.forks,
      repo.ratio,
      repo.watchers,
      repo.views14d,
      repo.uniques14d,
      repo.clones14d,
      repo.clonesUniques14d,
      repo.momentum,
      repo.language,
    ]),
  )

  const body = [header, ...lines].join('\r\n')
  return new Response(body, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Cache-Control': 'private, no-store',
      'Content-Disposition': `attachment; filename="insightseer-${auth.login}.csv"`,
    },
  })
}
