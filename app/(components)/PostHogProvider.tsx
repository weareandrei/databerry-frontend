'use client'

import { useEffect, Suspense } from 'react'
import { usePathname, useSearchParams } from 'next/navigation'
import posthog from 'posthog-js'
import { PostHogProvider as PHProvider } from 'posthog-js/react'
import { initPostHog, trackEvent } from '@/lib/posthog'

function PostHogPageView() {
  const pathname = usePathname()
  const searchParams = useSearchParams()

  useEffect(() => {
    if (!pathname) return
    const url = pathname + (searchParams.toString() ? `?${searchParams.toString()}` : '')
    trackEvent('$pageview', { $current_url: url })
  }, [pathname, searchParams])

  return null
}

export function PostHogProvider({
  token,
  host,
  children,
}: {
  /** Databerry's own PostHog project token (from the server's env). */
  token?: string
  host?: string
  children: React.ReactNode
}) {
  useEffect(() => {
    initPostHog(token, host)
  }, [token, host])

  return (
    <PHProvider client={posthog}>
      <Suspense fallback={null}>
        <PostHogPageView />
      </Suspense>
      {children}
    </PHProvider>
  )
}
