'use client'

import { useCallback, useRef, useState } from 'react'
import { usePlanLimits } from '@/hooks/usePlanLimits'
import type { ConnectionType } from '@/types/connection'

/** One attempt at a time, what went wrong with the last one, and the plan's limit first. */
export function useConnect(type: ConnectionType) {
  const { enforceConnectionLimit } = usePlanLimits()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // A second click can land before the button shows it's busy.
  const running = useRef(false)

  const run = useCallback(
    async (attempt: () => Promise<void>, fallback: string) => {
      if (running.current) return
      // Plans know Stripe by one name, however it's connected.
      if (!enforceConnectionLimit(type === 'stripe_manual' ? 'stripe' : type)) return
      running.current = true
      setBusy(true)
      setError(null)
      try {
        await attempt()
      } catch (err) {
        // The server says what's wrong in words people can act on.
        setError(err instanceof Error && err.message ? err.message : fallback)
      } finally {
        running.current = false
        setBusy(false)
      }
    },
    [enforceConnectionLimit, type],
  )

  return { busy, error, setError, run }
}
