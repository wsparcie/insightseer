import { describe, expect, it } from 'vitest'
import { safeRedirect } from '../src/lib/redirect'

const base = 'https://insightseer.example'

describe('safeRedirect', () => {
  it('keeps same-origin targets', () => {
    expect(safeRedirect('/dashboard', base)).toBe(`${base}/dashboard`)
    expect(safeRedirect(`${base}/a?b=1`, base)).toBe(`${base}/a?b=1`)
  })
  it.each(['//evil.example', '\\\\evil.example', '"', 'javascript:alert(1)', '<script>', 'https://evil.example/', '/\\evil.example', ''])(
    'falls back for %j',
    (url) => {
      expect(safeRedirect(url, base)).toBe(base)
    },
  )
})
