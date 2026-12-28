'use client'

import { Pause, Warning } from '@phosphor-icons/react'
import { pausedLine, pausedShort } from '@/app/hub/(components)/billing/billingCopy'
import { useAccount } from '@/hooks/useAccount'

/**
 * The small amber badge a widget shows when its data couldn't load.
 *
 * While the account's data is paused (no subscription or trial), provider
 * requests answer 402 on purpose — that isn't a broken widget, so the
 * badge turns into a calm grey "Paused · <reason>" instead. The hub's
 * paused notice at the top of the page carries the way to fix it.
 */
export function FetchErrorBadge({ message }: { message: string }) {
  const { dataAccess } = useAccount()
  if (!dataAccess.active) return <PausedBadge />
  return (
    <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-amber-50 border border-amber-200 text-amber-600 text-xs font-medium">
      <Warning size={11} weight="bold" />
      {message}
    </span>
  )
}

/** "Paused · trial ended" — a widget whose data stopped updating. */
export function PausedBadge() {
  const { dataAccess } = useAccount()
  const line = pausedLine(dataAccess)
  return (
    <span
      title={line}
      className="inline-flex items-center gap-1.5 rounded-md border border-stroke bg-surface px-2 py-1 text-xs font-medium text-muted-foreground"
    >
      <Pause size={11} weight="fill" aria-hidden />
      Paused · {pausedShort(dataAccess.pausedReason)}
      <span className="sr-only">. {line}</span>
    </span>
  )
}
