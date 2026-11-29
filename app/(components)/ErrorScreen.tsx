'use client'

/**
 * Shared body of the app's error / not-found screens (`app/error.tsx`,
 * `app/hub/error.tsx`, `app/global-error.tsx`, `app/not-found.tsx`): white
 * background, Bricolage heading, one short line and the landing page's
 * `CtaButton` as the way out (retry or go home).
 */

import { CtaButton } from '@/components/ui/CtaButton'

interface ErrorScreenProps {
  title: string
  message: string
  /** Renders a "Try again" button wired to this. */
  onRetry?: () => void
  /** Renders a link button to this path (e.g. `/` or `/hub/home`). */
  homeHref?: string
  homeLabel?: string
  /** Fill the viewport (top-level screens) or just the parent (hub body). */
  fullScreen?: boolean
}

export function ErrorScreen({
  title,
  message,
  onRetry,
  homeHref,
  homeLabel = 'Go home',
  fullScreen = true,
}: ErrorScreenProps) {
  return (
    <main
      className={
        fullScreen
          ? 'flex min-h-screen w-full items-center justify-center bg-white px-4'
          : 'flex h-full w-full flex-1 items-center justify-center bg-white px-4'
      }
    >
      <div className="flex max-w-md flex-col items-center gap-4 text-center">
        <h1
          className="text-3xl font-semibold text-foreground"
          style={{ fontFamily: 'var(--font-bricolage)', letterSpacing: '-0.01em' }}
        >
          {title}
        </h1>
        <p className="text-sm text-muted-foreground">{message}</p>
        <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
          {onRetry && (
            <CtaButton tone="brand" size="sm" onClick={onRetry}>
              Try again
            </CtaButton>
          )}
          {homeHref && (
            <CtaButton tone={onRetry ? 'black' : 'brand'} size="sm" href={homeHref}>
              {homeLabel}
            </CtaButton>
          )}
        </div>
      </div>
    </main>
  )
}
