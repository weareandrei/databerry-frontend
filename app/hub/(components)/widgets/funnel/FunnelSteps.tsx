'use client'

/**
 * The funnel: one column per step, left to right, with a shape running
 * through them that narrows where people leave.
 *
 * The shape is drawn to scale. Inside a step it is flat and its height IS the
 * share of people from step 1; it only slopes on the way to the next step. A
 * step nobody reached has no shape at all. Numbers sit above it, never on it,
 * so they read at any size.
 */

import { useId } from 'react'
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

/** One step's width in the drawing; its height is 100. */
const STEP = 100
/** Where, inside a step, the shape starts sloping towards the next one. */
const SLOPE_FROM = 55
/** Thinnest the shape gets while anyone is left: 1 in 5,000 is not nobody. */
const MIN_HEIGHT = 2

/** Outline of the funnel: along the top edge, then back along the bottom. */
function funnelPath(shares: number[]): string {
  const half = shares.map(s => (s > 0 ? Math.max(MIN_HEIGHT, Math.min(1, s) * 100) / 2 : 0))
  const last = half.length - 1
  const top = (i: number) => 50 - half[i]
  const bottom = (i: number) => 50 + half[i]
  const slope = (i: number) => {
    const from = i * STEP + SLOPE_FROM
    const to = (i + 1) * STEP
    return { from, to, mid: (from + to) / 2 }
  }

  let d = `M0 ${top(0)}`
  for (let i = 0; i < last; i++) {
    const { from, to, mid } = slope(i)
    d += ` H${from} C${mid} ${top(i)} ${mid} ${top(i + 1)} ${to} ${top(i + 1)}`
  }
  d += ` H${(last + 1) * STEP} V${bottom(last)}`
  for (let i = last - 1; i >= 0; i--) {
    const { from, to, mid } = slope(i)
    d += ` H${to} C${mid} ${bottom(i + 1)} ${mid} ${bottom(i)} ${from} ${bottom(i)}`
  }
  return `${d} H0 Z`
}

export function FunnelSteps({
  steps,
  windowSeconds,
}: {
  steps: PosthogFunnelStep[]
  windowSeconds: number
}) {
  const gradientId = useId()
  const start = steps[0]?.count ?? 0
  const finished = steps[steps.length - 1]?.count ?? 0
  // Narrow columns: names get two lines on a small card, and "dropped" is cut.
  const twoLineNames = steps.length > 3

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
      <div className="relative min-h-0 flex-1">
        <ol
          className="grid h-full"
          style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}
        >
          {steps.map((step, i) => {
            const label = eventLabel(step.name)
            const previous = i === 0 ? step.count : steps[i - 1].count
            const lost = previous - step.count
            return (
              <li
                key={`${i}-${step.name}`}
                title={
                  i === 0
                    ? `${label}: ${fmt.format(step.count)} people started here`
                    : `${label}: ${fmt.format(step.count)} of the ${fmt.format(previous)} people from the step before (${formatShare(step.conversionFromPrev)})`
                }
                className={cn('min-w-0 border-stroke pr-2', i > 0 && 'border-l pl-2 @xl:pl-3')}
              >
                <p
                  className={cn(
                    'text-xs text-muted-foreground @xl:block @xl:h-auto @xl:truncate',
                    twoLineNames ? 'line-clamp-2 h-8 break-words' : 'truncate',
                  )}
                >
                  {label}
                </p>
                <p className="mt-0.5 text-base font-semibold leading-tight tabular-nums text-foreground @xl:text-xl @xl:leading-tight">
                  {fmt.format(step.count)}
                  <span className="sr-only"> people</span>
                </p>
                <p className="truncate text-xs tabular-nums text-muted-foreground">
                  {formatShare(step.conversionFromStart)}
                  {lost > 0 && (
                    <span className="hidden @xl:inline">
                      {' · '}−{fmt.format(lost)}
                      <span className={steps.length > 4 ? 'sr-only' : undefined}> dropped</span>
                    </span>
                  )}
                </p>
              </li>
            )
          })}
        </ol>

        {/* Grows in from the left once, when the numbers arrive. */}
        <svg
          aria-hidden
          viewBox={`0 0 ${steps.length * STEP} 100`}
          preserveAspectRatio="none"
          className={cn(
            'pointer-events-none absolute inset-x-0 bottom-0 w-full @xl:h-[calc(100%-4.5rem)]',
            twoLineNames ? 'h-[calc(100%-5rem)]' : 'h-[calc(100%-4rem)]',
            'transition-[clip-path] duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none',
            '[clip-path:inset(0_round_8px)] starting:[clip-path:inset(0_100%_0_0_round_8px)]',
          )}
        >
          <defs>
            {/* The overview chart's brand gradient, laid on its side. */}
            <linearGradient id={gradientId} x1="0" x2="1" y1="0" y2="0">
              <stop offset="0" stopColor="var(--c-primary)" />
              <stop offset="1" stopColor="var(--c-chart-bar-bottom)" />
            </linearGradient>
          </defs>
          <path d={funnelPath(steps.map(s => s.count / start))} fill={`url(#${gradientId})`} />
        </svg>
      </div>

      <p className="pt-2.5 text-xs text-muted-foreground text-pretty">
        {fmt.format(finished)} of {fmt.format(start)} people did every step in this order, within{' '}
        {formatWindow(windowSeconds)}.
      </p>
    </div>
  )
}
