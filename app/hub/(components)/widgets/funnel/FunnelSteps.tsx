'use client'

/**
 * Funnel steps, top to bottom: one row per step with how many people got
 * there, what share of the starters that is, and how many were lost since
 * the step before.
 *
 * The bar is the number: its width IS the share of people from step 1, so a
 * step nobody reached has no bar. Text sits on the row, not inside the bar,
 * so it reads at any size.
 */

import type { PosthogFunnelStep } from '@/lib/api'
import { eventLabel } from '@/lib/eventLabel'
import { cn } from '@/lib/utils'

const fmt = new Intl.NumberFormat('en-US')

/** 0..1 → "39%". Only a real 0 reads "0%" and only a real 1 reads "100%". */
export function formatShare(share: number): string {
  if (share <= 0) return '0%'
  if (share >= 1) return '100%'
  const pct = share * 100
  if (pct < 0.1) return '<0.1%'
  if (pct < 10) return `${Number(pct.toFixed(1))}%`
  return `${Math.min(99, Math.round(pct))}%`
}

/** 604800 → "7 days". */
function formatWindow(seconds: number): string {
  const hours = Math.round(seconds / 3600)
  if (hours < 48) return hours === 1 ? '1 hour' : `${hours} hours`
  return `${Math.round(hours / 24)} days`
}

const ROW =
  'grid grid-cols-[minmax(0,1fr)_3.5rem_3.5rem] items-center @md:grid-cols-[minmax(0,1fr)_4.5rem_4.5rem_5rem]'

export function FunnelSteps({
  steps,
  windowSeconds,
}: {
  steps: PosthogFunnelStep[]
  windowSeconds: number
}) {
  const start = steps[0]?.count ?? 0
  const finished = steps[steps.length - 1]?.count ?? 0

  if (start === 0) {
    return (
      <p className="flex h-full items-center justify-center px-4 text-center text-sm text-muted-foreground text-pretty">
        Nobody did “{eventLabel(steps[0]?.name ?? 'the first step')}” in this period, so there is
        nothing to follow yet.
      </p>
    )
  }

  return (
    <div className="@container flex h-full min-h-0 flex-col">
      <div className={cn(ROW, 'pb-1.5 text-right text-xs text-muted-foreground')} aria-hidden>
        <span className="text-left">Step</span>
        <span>People</span>
        <span>Of start</span>
        <span className="hidden @md:block">Dropped</span>
      </div>

      <ol className="grid min-h-0 flex-1 auto-rows-[minmax(1.5rem,3rem)] content-start gap-1">
        {steps.map((step, i) => {
          const previous = i === 0 ? step.count : steps[i - 1].count
          const lost = previous - step.count
          const label = eventLabel(step.name)
          const detail =
            i === 0
              ? `${label}: ${fmt.format(step.count)} people started here`
              : `${label}: ${fmt.format(step.count)} of the ${fmt.format(previous)} people from the step before (${formatShare(step.conversionFromPrev)})`
          return (
            <li key={`${i}-${step.name}`} title={detail} className={cn(ROW, 'text-sm')}>
              <span className="relative flex h-full min-w-0 items-center overflow-hidden rounded-md bg-surface">
                <Bar share={step.count / start} />
                <span className="relative truncate px-2.5 text-foreground">{label}</span>
              </span>
              <Cell label="people" className="font-semibold text-foreground">
                {fmt.format(step.count)}
              </Cell>
              <Cell label="of those who started" className="text-foreground">
                {formatShare(step.conversionFromStart)}
              </Cell>
              <span className="hidden text-right tabular-nums text-muted-foreground @md:block">
                {i > 0 && (lost > 0 ? `−${fmt.format(lost)}` : '0')}
                {i > 0 && <span className="sr-only"> dropped</span>}
              </span>
            </li>
          )
        })}
      </ol>

      <p className="pt-2 text-xs text-muted-foreground text-pretty">
        {fmt.format(finished)} of {fmt.format(start)} people did every step in this order, within{' '}
        {formatWindow(windowSeconds)}.
      </p>
    </div>
  )
}

/** Grows in from the left once, when the numbers arrive. */
function Bar({ share }: { share: number }) {
  if (share <= 0) return null
  return (
    <span
      aria-hidden
      // A sliver stays visible: 1 person out of 5,000 is not nobody.
      style={{ width: `max(3px, ${Math.min(1, share) * 100}%)` }}
      className={cn(
        'absolute inset-y-0 left-0 rounded-md bg-primary/35 [clip-path:inset(0)] starting:[clip-path:inset(0_100%_0_0)]',
        'transition-[clip-path] duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none',
      )}
    />
  )
}

function Cell({
  label,
  className,
  children,
}: {
  label: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <span className={cn('text-right tabular-nums', className)}>
      {children}
      <span className="sr-only"> {label}</span>
    </span>
  )
}
