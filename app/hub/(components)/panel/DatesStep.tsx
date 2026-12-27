'use client'

/** The dates, on a phone: what the bottom bar holds on a computer. Changes show right away. */

import { CaretLeft, CaretRight } from '@phosphor-icons/react'
import type { BottomBarDates } from '@/app/hub/(components)/navigation/islands/BottomBar'
import { IslandIconButton } from '@/app/hub/(components)/navigation/islands/Island'
import { PERIOD_OPTIONS } from '@/components/BucketSizeControls'
import { useGlobalDates } from '@/hooks/useGlobalDates'
import { cn } from '@/lib/utils'
import { formatPeriod } from '@/utils/dateHelpers'
import { PANEL_SCROLL, PanelButton, PanelFooter, PanelHeading, PanelToggle } from './PanelParts'

export function DatesPicker({ dates, onDone }: { dates: BottomBarDates; onDone: () => void }) {
  const { period, from, periodEnd, atEnd, onShift, onPeriod } = dates

  return (
    <>
      <div className={cn(PANEL_SCROLL, 'flex flex-col gap-8 pt-2')}>
        <div className="flex items-center rounded-2xl bg-white/[0.06] p-1.5">
          <IslandIconButton aria-label="Earlier" onClick={() => onShift(-1)}>
            <CaretLeft size={14} weight="bold" aria-hidden />
          </IslandIconButton>
          <p
            aria-live="polite"
            className="min-w-0 flex-1 truncate text-center text-sm font-medium text-white tabular-nums"
          >
            {formatPeriod(period, { from, to: periodEnd })}
          </p>
          <IslandIconButton aria-label="Later" disabled={atEnd} onClick={() => onShift(1)}>
            <CaretRight size={14} weight="bold" aria-hidden />
          </IslandIconButton>
        </div>

        <section>
          <PanelHeading>Period</PanelHeading>
          <ul className="grid grid-cols-2 gap-3">
            {PERIOD_OPTIONS.map(o => (
              <li key={o.value} className="flex">
                <PanelToggle label={o.label} on={o.value === period} onToggle={() => onPeriod(o.value)} />
              </li>
            ))}
          </ul>
        </section>
      </div>
      <PanelFooter note="Every page uses these dates.">
        <PanelButton onClick={onDone}>Done</PanelButton>
      </PanelFooter>
    </>
  )
}

/** The dates every page of the dashboard shows. */
export function DatesStep({ onDone }: { onDone: () => void }) {
  return <DatesPicker dates={useGlobalDates()} onDone={onDone} />
}
