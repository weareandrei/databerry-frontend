'use client'

import { useSyncExternalStore } from 'react'
import { useAuth } from '@/contexts/AuthContext'

const keyFor = (userId: string) => `databerry:asked-agent:v1:${userId}`

/** Remembers that this person has asked the agent something, also after "New chat". */
export function rememberAskedAgent(userId: string): void {
  try {
    localStorage.setItem(keyFor(userId), '1')
  } catch {
    // Storage is full or off: the step just stays open.
  }
}

const subscribe = (onChange: () => void) => {
  window.addEventListener('storage', onChange)
  return () => window.removeEventListener('storage', onChange)
}

export function useHasAskedAgent(): boolean {
  const { user } = useAuth()
  return useSyncExternalStore(
    subscribe,
    () => {
      try {
        return !!user && localStorage.getItem(keyFor(user.id)) !== null
      } catch {
        return false
      }
    },
    () => false,
  )
}
