'use client'

import { useEffect, useRef } from 'react'

/**
 * Scrolls the returned section into view when the URL's hash is `#<id>`:
 * on mount (a deep link from another page, e.g. the menu's "Subscription"
 * → `/hub/settings#subscription`) and when the hash changes while the
 * page is open.
 */
export function useScrollToAnchor(id: string) {
  const sectionRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (typeof window === 'undefined') return
    const scroll = () => {
      if (window.location.hash !== `#${id}`) return
      // rAF so the layout has settled; `start` sits the section at the top.
      requestAnimationFrame(() => {
        sectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      })
    }
    scroll()
    window.addEventListener('hashchange', scroll)
    return () => window.removeEventListener('hashchange', scroll)
  }, [id])

  return sectionRef
}
