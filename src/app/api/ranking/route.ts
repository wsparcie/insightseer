import { getAuth } from '@/lib/auth'
import { loadDashboard } from '@/lib/dashboard'
import { userOverLimit } from '@/lib/rate'

export const dynamic = 'force-dynamic'

const WIDTH = 760
const ROW = 32
const PAD = 24

function esc(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

function truncate(value: string, max: number): string {
  return value.length > max ? `${value.slice(0, max - 1)}…` : value
}

export async function GET(request: Request) {
  const auth = await getAuth()
  if (!auth) return new Response('unauthorized', { status: 401 })
  if (await userOverLimit(auth.login)) return new Response('slow down', { status: 429 })

  const url = new URL(request.url)
  const owner = url.searchParams.get('owner') ?? undefined
  const data = await loadDashboard(auth.token, auth.login, owner ?? undefined, auth.privateAccess)

  const top = data.rows.slice(0, 10)
  const title = `Insightseer — ${auth.login}`
  const height = PAD + 40 + 24 + ROW + top.length * ROW + PAD

  const number = new Intl.NumberFormat('en')
  const rows = top
    .map((repo, index) => {
      const y = PAD + 40 + 24 + ROW + index * ROW
      return [
        `<text x="${PAD}" y="${y}" fill="#8b98a5" font-size="14">${repo.rank}</text>`,
        `<text x="${PAD + 36}" y="${y}" fill="#e6edf3" font-size="14">${esc(truncate(repo.name, 34))}</text>`,
        `<text x="${460}" y="${y}" fill="#e6edf3" font-size="14" text-anchor="end">${number.format(repo.stars)} ★</text>`,
        `<text x="${WIDTH - PAD}" y="${y}" fill="#58a6ff" font-size="14" font-weight="bold" text-anchor="end">${number.format(repo.score)}</text>`,
      ].join('')
    })
    .join('')

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${height}" viewBox="0 0 ${WIDTH} ${height}">
  <rect width="100%" height="100%" fill="#0f1419"/>
  <text x="${PAD}" y="${PAD + 24}" fill="#e6edf3" font-size="20" font-weight="bold">${esc(title)}</text>
  <text x="${PAD}" y="${PAD + 40}" fill="#8b98a5" font-size="13">Repositories ranked by influence (stars, forks, watchers, traffic)</text>
  <text x="${PAD}" y="${PAD + 40 + 24}" fill="#8b98a5" font-size="12">#</text>
  <text x="${PAD + 36}" y="${PAD + 40 + 24}" fill="#8b98a5" font-size="12">Repository</text>
  <text x="${WIDTH - PAD}" y="${PAD + 40 + 24}" fill="#8b98a5" font-size="12" text-anchor="end">Score</text>
  ${rows}
</svg>`

  return new Response(svg, {
    headers: { 'Content-Type': 'image/svg+xml; charset=utf-8', 'Cache-Control': 'private, no-store' },
  })
}
