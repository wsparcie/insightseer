/** The scopes GitHub granted, from the `scope` it returns with the token ("read:user,repo" or "read:user repo"). */
export function grantedScopes(scope: unknown): string[] {
  return typeof scope === 'string' ? scope.split(/[\s,]+/).filter((item) => item !== '') : []
}

/** True when the token can read private repositories: only the `repo` scope does. */
export function hasPrivateAccess(scope: unknown): boolean {
  return grantedScopes(scope).includes('repo')
}

/** Scopes asked for at sign-in: public repositories only. Private ones are an explicit, separate step. */
export const DEFAULT_SCOPE = 'read:user public_repo'
export const PRIVATE_SCOPE = 'read:user repo'
