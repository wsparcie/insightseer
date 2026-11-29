import { describe, expect, it } from 'vitest'
import { safeRedirect, withoutBadCallbackUrl } from '../src/lib/redirect'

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

describe('withoutBadCallbackUrl', () => {
  const clean = (q: string) => withoutBadCallbackUrl(new URL(`https://insightseer.example/api/auth/signin${q}`))
  it.each(['', '?a=1', '?callbackUrl=%2Fdashboard', '?callbackUrl=https%3A%2F%2Fother.example%2F'])('leaves %j alone', (q) => {
    expect(clean(q)).toBeNull()
  })
  it.each(['?callbackUrl=%22', '?callbackUrl=x', '?callbackUrl=%22%3E%3Cb%3E', '?callbackUrl=%2F%2Fevil.example', '?callbackUrl=javascript%3Aalert(1)'])(
    'drops the parameter for %j',
    (q) => {
      expect(clean(q)).toBe('/api/auth/signin')
    },
  )
  it('keeps the other parameters', () => {
    expect(clean('?error=x&callbackUrl=x')).toBe('/api/auth/signin?error=x')
  })
})
