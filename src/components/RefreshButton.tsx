'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'

export function RefreshButton() {
  const router = useRouter()
  const [state, setState] = useState<'idle' | 'busy' | 'wait'>('idle')

  async function refresh() {
    setState('busy')
    const response = await fetch('/api/refresh', { method: 'POST' })
    if (response.status === 429) {
      setState('wait')
      return
    }
    setState('idle')
    router.refresh()
  }

  return (
    <button
      className={state === 'busy' ? 'nes-btn is-success is-disabled' : 'nes-btn is-success'}
      disabled={state === 'busy'}
      onClick={refresh}
    >
      {state === 'busy' ? 'Refreshing…' : state === 'wait' ? 'Try again in a minute' : 'Refresh data'}
    </button>
  )
}
