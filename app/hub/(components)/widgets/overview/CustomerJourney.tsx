'use client'

/**
 * "Do visitors become customers?" Three numbers, and the same thing as
 * a hundred dots: how many of every 100 visitors sign up, and pay.
 */

import { ArrowRight } from '@phosphor-icons/react'
import { cn } from '@/lib/utils'
import { useRef, useState, type ReactNode } from 'react'
import { BlockHeader } from './BlockHeader'

export interface Journey {
  visitors: number
  signups: number
  /** Paid for the first time. */
  customers: number
}

const DOTS = 100
const count = new Intl.NumberFormat('en-US')

const rate = (part: number, whole: number) => (whole > 0 ? (part / whole) * 100 : 0)
const percent = (v: number) => `${v < 10 ? Number(v.toFixed(1)) : Math.round(v)}%`
/** Out of 100, never rounding somebody down to nobody. */
const outOf100 = (part: number, whole: number) =>
  part > 0 ? Math.max(1, Math.round(rate(part, whole))) : 0

export function CustomerJourney({
  journey: { visitors, signups, customers },
  sources,
  menu,
}: {
  journey: Journey
  sources: readonly { type: string; name: string }[]
  /** The block's ⋮ menu. */
  menu?: ReactNode
}) {
  const payingDots = outOf100(customers, visitors)
  const signupDots = Math.max(payingDots, outOf100(signups, visitors))
  const steps = [
    { label: 'Visitors', value: visitors, note: 'came to the website' },
    { label: 'Signed up', value: signups, note: `${percent(rate(signups, visitors))} of visitors` },
    { label: 'Paid', value: customers, note: `${percent(rate(customers, signups))} of sign-ups` },
  ]

  return (
    <section className="@container flex h-full flex-col gap-6">
      <BlockHeader title="From visitor to customer" sources={sources} menu={menu} />
      <ol className="grid grid-cols-3">
        {steps.map((s, i) => (
          <li key={s.label} className="relative min-w-0">
            <p className="text-sm font-medium text-muted-foreground">{s.label}</p>
            <p className="mt-1 text-[22px] leading-9 font-semibold tracking-[-0.03em] text-foreground tabular-nums sm:text-[30px]">
              {count.format(s.value)}
            </p>
            <p className="pr-2 text-[13px] text-pretty text-muted-foreground tabular-nums">{s.note}</p>
            {i > 0 && (
              <ArrowRight
                size={14}
                weight="bold"
                aria-hidden
                className="absolute top-0.5 -left-6 text-foreground/25"
              />
            )}
          </li>
        ))}
      </ol>

      <div className="mt-auto flex flex-col gap-4">
        <Dots
          visitors={visitors}
          signups={signups}
          customers={customers}
          payingDots={payingDots}
          signupDots={signupDots}
        />
        <p className="text-sm text-muted-foreground">
          Out of every 100 visitors,{' '}
          <span className="font-semibold text-foreground">{signupDots} sign up</span> and{' '}
          <span className="font-semibold text-foreground">
            {payingDots} {payingDots === 1 ? 'pays' : 'pay'}
          </span>
          .
        </p>
      </div>
    </section>
  )
}

type Group = 'paid' | 'signed' | 'visited'

const GROUP_DOT: Record<Group, string> = {
  paid: 'bg-primary',
  signed: 'bg-brand-secondary',
  visited: 'bg-hover-fill',
}

/** The hundred dots. Pointing at one tells about everyone its colour stands for. */
function Dots({
  visitors,
  signups,
  customers,
  payingDots,
  signupDots,
}: Journey & { payingDots: number; signupDots: number }) {
  const gridRef = useRef<HTMLDivElement>(null)
  const [hover, setHover] = useState<{ i: number; x: number; y: number } | null>(null)

  const groupOf = (i: number): Group => (i < payingDots ? 'paid' : i < signupDots ? 'signed' : 'visited')
  const group = hover ? groupOf(hover.i) : null

  const point = (e: React.PointerEvent<HTMLDivElement>) => {
    const dot = (e.target as HTMLElement).closest<HTMLElement>('[data-dot]')
    const grid = gridRef.current
    if (!dot || !grid) return setHover(null)
    const i = Number(dot.dataset.dot)
    if (hover?.i === i) return
    const box = grid.getBoundingClientRect()
    const at = dot.getBoundingClientRect()
    setHover({ i, x: at.left + at.width / 2 - box.left, y: at.top - box.top })
  }

  return (
    <div className="relative">
      <div
        ref={gridRef}
        aria-hidden
        onPointerMove={point}
        onPointerDown={point}
        onPointerLeave={e => e.pointerType === 'mouse' && setHover(null)}
        className="grid grid-cols-[repeat(25,minmax(0,1fr))] gap-[clamp(3px,1cqw,8px)]"
      >
        {Array.from({ length: DOTS }, (_, i) => (
          <span
            key={i}
            data-dot={i}
            className={cn(
              'aspect-square rounded-full transition-[opacity,scale] duration-150 ease-out',
              GROUP_DOT[groupOf(i)],
              group !== null && groupOf(i) !== group && 'opacity-35',
              hover?.i === i && 'scale-125',
            )}
          />
        ))}
      </div>
      {hover && group && (
        <DotCard
          key={group}
          group={group}
          x={hover.x}
          y={hover.y}
          width={gridRef.current?.offsetWidth ?? 0}
          visitors={visitors}
          signups={signups}
          customers={customers}
        />
      )}
    </div>
  )
}

const CARD_PX = 210

function DotCard({
  group,
  x,
  y,
  width,
  visitors,
  signups,
  customers,
}: Journey & { group: Group; x: number; y: number; width: number }) {
  const reached = Math.max(signups, customers)
  const { title, people, detail } = {
    paid: {
      title: 'Paid',
      people: customers,
      detail:
        signups > 0 && customers <= signups
          ? `${percent(rate(customers, signups))} of the ${count.format(signups)} who signed up`
          : 'Paid for the first time in this period',
    },
    signed: {
      title: 'Signed up',
      people: signups,
      detail:
        customers < signups
          ? `${count.format(signups - customers)} haven’t paid yet`
          : 'Some paid without the sign-up event',
    },
    visited: {
      title: 'Only visited',
      people: Math.max(0, visitors - reached),
      detail: 'Came to the website, didn’t sign up',
    },
  }[group]
  const perDot = visitors / DOTS
  // Stays inside the block, centred on the dot where there's room.
  const left = Math.max(0, Math.min(width - CARD_PX, x - CARD_PX / 2))

  return (
    <div
      role="tooltip"
      className="pointer-events-none absolute z-20 -translate-y-full pb-2.5 transition-[left,top] duration-150 ease-out"
      style={{ left, top: y, width: CARD_PX }}
    >
      <div className="flex flex-col gap-1.5 rounded-2xl bg-white p-3 text-[13px] text-foreground shadow-[0_2px_4px_rgba(27,27,27,0.04),0_16px_40px_-10px_rgba(27,27,27,0.25)] ring-1 ring-foreground/[0.07] transition-[opacity,scale] duration-150 ease-out starting:scale-95 starting:opacity-0 motion-reduce:transition-none">
        <p className="flex items-center gap-2 font-semibold">
          <span className={cn('size-2.5 shrink-0 rounded-full', GROUP_DOT[group], group === 'visited' && 'ring-1 ring-foreground/15')} />
          {title}
          <span className="ml-auto tabular-nums">{count.format(people)}</span>
        </p>
        <p className="text-muted-foreground tabular-nums">
          {percent(rate(people, visitors))} of visitors · {detail}
        </p>
        {perDot >= 1 && (
          <p className="text-xs text-subtle tabular-nums">
            One dot ≈ {count.format(Math.round(perDot))} {Math.round(perDot) === 1 ? 'visitor' : 'visitors'}
          </p>
        )}
      </div>
    </div>
  )
}
