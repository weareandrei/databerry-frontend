'use client'

import { useEffect, useState } from 'react'
import { formatRelativeAgo } from '@/lib/formatRelative'

const TICK_MS = 30_000

/**
 * "just now", "5 min ago"… for a moment in time, kept correct while the page
 * stays open (a label rendered once would say "just now" for hours).
 */
export function useRelativeAgo(at: string | number | null | undefined): string | null {
  const [, setTick] = useState(0)

  useEffect(() => {
    if (!at) return
    const id = setInterval(() => setTick(t => t + 1), TICK_MS)
    return () => clearInterval(id)
  }, [at])

  if (!at) return null
  return formatRelativeAgo(typeof at === 'number' ? new Date(at).toISOString() : at)
}
