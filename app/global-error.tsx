'use client' // Error boundaries must be Client Components

/**
 * Last-resort boundary for errors in the root layout itself. It replaces
 * the root layout when active, so it brings its own <html>/<body>, global
 * styles and fonts.
 */

import { useEffect } from 'react'
import { Inter, Bricolage_Grotesque } from 'next/font/google'
import { ErrorScreen } from '@/app/(components)/ErrorScreen'
import { BRAND_CSS_VARS } from '@/constants/brand'
import './globals.css'

const inter = Inter({
  variable: '--font-inter',
  subsets: ['latin'],
})

const bricolage = Bricolage_Grotesque({
  variable: '--font-bricolage',
  subsets: ['latin'],
})

export default function GlobalError({
  error,
  retry,
}: {
  error: Error & { digest?: string }
  retry: () => void
}) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <html
      lang="en"
      className={`${inter.variable} ${bricolage.variable} h-full antialiased`}
      style={BRAND_CSS_VARS}
    >
      <body className="min-h-full bg-white text-foreground">
        <title>Something went wrong · Databerry</title>
        <ErrorScreen
          title="Something went wrong"
          message="Databerry hit an unexpected error. Try again, or head back home."
          onRetry={retry}
          homeHref="/"
        />
      </body>
    </html>
  )
}
