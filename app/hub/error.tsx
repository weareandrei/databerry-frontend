'use client' // Error boundaries must be Client Components

/**
 * Hub-wide error boundary. Renders inside the hub layout's body column, so
 * the sidebar (and its providers) stay up and the user can navigate away.
 */

import { useEffect } from 'react'
import { ErrorScreen } from '@/app/(components)/ErrorScreen'

export default function HubError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string }
  unstable_retry: () => void
}) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <ErrorScreen
      title="Something went wrong"
      message="This part of your dashboard couldn't load. Try again, or go back to home."
      onRetry={unstable_retry}
      homeHref="/hub/home"
      homeLabel="Back to home"
      fullScreen={false}
    />
  )
}
