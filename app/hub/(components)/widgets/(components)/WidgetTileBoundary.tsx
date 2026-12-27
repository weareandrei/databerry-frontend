'use client'

/**
 * Error boundary around one hub widget tile. A tile that throws while
 * rendering (bad payload, unexpected view config, …) shows a small
 * "Couldn't render this widget" card in its own cell instead of
 * unmounting the whole hub page.
 *
 * Resets itself when `resetKeys` change (pass the view id / date range),
 * and the card's "Try again" re-mounts the tile on demand.
 */

import type { ReactNode } from 'react'
import { Warning } from '@phosphor-icons/react'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { Pressable } from '@/components/ui/Pressable'
import { BaseWidget } from './BaseWidget'

interface WidgetTileBoundaryProps {
  children: ReactNode
  resetKeys?: readonly unknown[]
}

export function WidgetTileBoundary({ children, resetKeys }: WidgetTileBoundaryProps) {
  return (
    <ErrorBoundary
      resetKeys={resetKeys}
      onError={error => console.error('[widget] render failed', error)}
      fallback={({ reset }) => <WidgetErrorCard onRetry={reset} />}
    >
      {children}
    </ErrorBoundary>
  )
}

function WidgetErrorCard({ onRetry }: { onRetry: () => void }) {
  return (
    <BaseWidget className="min-h-[120px]">
      <div
        role="alert"
        className="flex h-full flex-col items-center justify-center gap-2 p-4 text-center"
      >
        <Warning size={20} className="text-muted-foreground" aria-hidden />
        <p className="text-sm font-medium text-foreground">Couldn&apos;t render this widget</p>
        <Pressable
          press="none"
          onClick={onRetry}
          className="text-xs font-medium text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
        >
          Try again
        </Pressable>
      </div>
    </BaseWidget>
  )
}
