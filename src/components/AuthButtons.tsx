'use client'

import { signIn, signOut } from 'next-auth/react'
import { useState } from 'react'
import { PRIVATE_SCOPE } from '@/lib/scope'

export function SignInButton() {
  return <button onClick={() => signIn('github', { callbackUrl: '/dashboard' })}>Sign in with GitHub</button>
}

/** Signs in again asking for the repo scope, which is what lets Insightseer read private repositories. */
export function PrivateAccessButton() {
  return (
    <button
      className="secondary"
      onClick={() => signIn('github', { callbackUrl: '/dashboard' }, { scope: PRIVATE_SCOPE })}
    >
      Include private repositories
    </button>
  )
}

export function SignOutButton() {
  return (
    <button className="secondary" onClick={() => signOut({ callbackUrl: '/' })}>
      Sign out
    </button>
  )
}

export function DeleteDataButton() {
  const [state, setState] = useState<'idle' | 'busy'>('idle')

  async function remove() {
    if (!window.confirm('Remove all cached data for your account and sign out?')) return
    setState('busy')
    try {
      await fetch('/api/account/delete', { method: 'POST' })
    } finally {
      await signOut({ callbackUrl: '/' })
    }
  }

  return (
    <button className="danger" disabled={state === 'busy'} onClick={remove}>
      {state === 'busy' ? 'Deleting…' : 'Delete my data'}
    </button>
  )
}
