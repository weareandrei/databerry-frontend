'use client' // Error boundaries must be Client Components

import { useEffect } from 'react'
import { ErrorScreen } from '@/app/(components)/ErrorScreen'

export default function Error({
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
      message="This page hit an unexpected error. Try again, or head back home."
      onRetry={unstable_retry}
      homeHref="/"
    />
  )
}
