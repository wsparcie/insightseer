import { describe, expect, it } from 'vitest'
import { DEFAULT_SCOPE, grantedScopes, hasPrivateAccess, PRIVATE_SCOPE } from '@/lib/scope'

describe('scopes', () => {
  it('reads the scope list GitHub sends back, comma or space separated', () => {
    expect(grantedScopes('read:user,repo')).toEqual(['read:user', 'repo'])
    expect(grantedScopes('read:user public_repo')).toEqual(['read:user', 'public_repo'])
    expect(grantedScopes(undefined)).toEqual([])
    expect(grantedScopes('')).toEqual([])
  })

  it('only the repo scope reads private repositories', () => {
    expect(hasPrivateAccess('read:user,repo')).toBe(true)
    expect(hasPrivateAccess('read:user,public_repo')).toBe(false)
    expect(hasPrivateAccess('read:user,repo:status')).toBe(false)
    expect(hasPrivateAccess(null)).toBe(false)
  })

  it('asks for public repositories by default and for repo only on request', () => {
    expect(hasPrivateAccess(DEFAULT_SCOPE)).toBe(false)
    expect(hasPrivateAccess(PRIVATE_SCOPE)).toBe(true)
  })
})
