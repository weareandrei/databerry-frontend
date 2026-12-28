'use client'

/**
 * "Your data isn't updating" — shown at the top of every hub page while
 * the account has no subscription or running trial. The dashboard stays
 * open, but Databerry pulls no new data from Stripe, PostHog, GA and the
 * rest, so this says why the numbers are stale and how to turn it back
 * on. Not dismissable: it's the reason for what the page shows.
 *
 * Mounted once, by `PageBody`, inside the page's white sheet (a grey
 * panel inside the sheet, never on the grey page itself).
 */

import { useEffect } from 'react'
import { PauseCircle } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { useAccount } from '@/hooks/useAccount'
import { openTierPicker } from '@/hooks/useTierPicker'
import { EVENT, trackEvent } from '@/lib/posthog'
import { cn } from '@/lib/utils'
import { pausedCopy } from './billingCopy'

/** Once per page load, not once per page. */
let reported = false

export function DataPausedNotice({ className }: { className?: string }) {
  const { dataAccess, trialEligible } = useAccount()
  const paused = !dataAccess.active

  useEffect(() => {
    if (!paused || reported) return
    reported = true
    trackEvent(EVENT.DATA_PAUSED_NOTICE_SHOWN, { reason: dataAccess.pausedReason })
  }, [paused, dataAccess.pausedReason])

  if (!paused) return null
  const copy = pausedCopy(dataAccess.pausedReason, dataAccess.pausedSince, trialEligible)

  return (
    <div
      role="status"
      className={cn(
        'flex flex-col gap-3 rounded-2xl bg-surface p-4 sm:flex-row sm:items-center sm:gap-4',
        className,
      )}
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white text-primary">
        <PauseCircle size={20} weight="fill" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-foreground text-balance">{copy.title}</p>
        <p className="mt-0.5 text-[13px] leading-snug text-muted-foreground text-pretty">{copy.body}</p>
      </div>
      <Button
        size="lg"
        pill
        className="self-start px-4 font-semibold sm:self-center"
        onClick={() => openTierPicker('data_paused_notice')}
      >
        {copy.cta}
      </Button>
    </div>
  )
}
