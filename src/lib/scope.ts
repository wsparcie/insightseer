export function grantedScopes(scope: unknown): string[] {
  return typeof scope === 'string' ? scope.split(/[\s,]+/).filter((item) => item !== '') : []
}

export function hasPrivateAccess(scope: unknown): boolean {
  return grantedScopes(scope).includes('repo')
}

export const DEFAULT_SCOPE = 'read:user public_repo'
export const PRIVATE_SCOPE = 'read:user repo'
