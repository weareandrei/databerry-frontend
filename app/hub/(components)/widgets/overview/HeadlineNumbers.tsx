'use client'

/**
 * The numbers that are always there, at the start of Overview's top row
 * (`KeyTilesRow` is the rest). Sizes follow the caller's `@container`.
 */

import { CaretDoubleDown, CaretDoubleUp } from '@phosphor-icons/react'
import { InfoHint } from '@/components/ui/info-hint'
import { cn } from '@/lib/utils'
import { Pressable } from '@/components/ui/Pressable'

export interface HeadlineNumber {
  id: string
  label: string
  /** `null`: couldn't be read. */
  value: number | null
  loading?: boolean
  /** Same number for the period before; `null` when there's no data for it. */
  previous: number | null
  format: 'money' | 'count' | 'percent' | 'seconds'
  /** For `money`; dollars when left out. */
  currency?: string
  /** Its tool isn't connected yet: offer that instead of a number. */
  connect?: { name: string; run: () => void }
  /** What the number means, behind an "i" beside the label. */
  hint?: string
}

const money = (value: number, currency = 'usd') =>
  value.toLocaleString('en-US', { style: 'currency', currency, minimumFractionDigits: 2 })
const count = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })

/** The figure in pieces: cents and units are `quiet`, so the digits lead. */
function pieces({ format, currency }: HeadlineNumber, value: number): { text: string; quiet?: boolean }[] {
  switch (format) {
    case 'money': {
      const [whole, cents] = money(value, currency).split('.')
      return [{ text: whole! }, ...(cents ? [{ text: `.${cents}`, quiet: true }] : [])]
    }
    case 'percent':
      return [{ text: value.toFixed(1) }, { text: '%', quiet: true }]
    case 'seconds': {
      const total = Math.round(value)
      return [
        { text: `${Math.floor(total / 60)}` },
        { text: 'm ', quiet: true },
        { text: `${total % 60}` },
        { text: 's', quiet: true },
      ]
    }
    case 'count':
      return [{ text: count.format(value) }]
  }
}

const plain = (n: HeadlineNumber, value: number) =>
  pieces(n, value)
    .map(p => p.text)
    .join('')

export function HeadlineNumbers({
  numbers,
  previousLabel,
  spread = false,
}: {
  numbers: readonly HeadlineNumber[]
  /** Share the full width equally instead of sitting side by side. */
  spread?: boolean
  /** The dates being compared against, e.g. "Mar 26 – Apr 1, 2026". */
  previousLabel: string | null
}) {
  // Many spread out: two by two until all of them fit in one row.
  const wrap = spread && numbers.length > 2
  return (
    <section aria-label="Key numbers" className={cn(spread && 'w-full')}>
      <dl className={cn(wrap ? 'grid grid-cols-2 gap-x-5 gap-y-6 @5xl:flex @5xl:gap-0' : 'flex')}>
        {numbers.map(n => (
          <div
            key={n.id}
            className={cn(
              'min-w-0',
              wrap
                ? '@5xl:flex-1 @5xl:not-first:border-l @5xl:not-first:border-stroke @5xl:not-first:pl-7 @5xl:not-last:pr-7'
                : 'not-first:border-l not-first:border-stroke not-first:pl-5 not-last:pr-5 @min-[68rem]:not-first:pl-7 @min-[68rem]:not-last:pr-7',
              spread && !wrap && 'flex-1',
            )}
          >
            <dt className="flex items-center gap-1.5 text-sm font-medium whitespace-nowrap text-muted-foreground">
              {n.label}
              {n.hint && (
                <InfoHint label={`About ${n.label}`}>
                  <p>{n.hint}</p>
                </InfoHint>
              )}
            </dt>
            <dd
              className="mt-1.5 flex flex-col items-start gap-1.5 @4xl:flex-row @4xl:items-center @4xl:gap-2"
            >
              {n.connect ? (
                <Pressable
                  onClick={n.connect.run}
                  className="mt-0.5 h-8 rounded-full bg-surface px-3.5 text-[13px] font-semibold text-foreground hover:bg-hover-fill"
                >
                  Connect {n.connect.name}
                </Pressable>
              ) : n.loading ? (
                <div aria-hidden className="h-9 w-24 animate-pulse rounded-lg bg-surface" />
              ) : (
                <p
                  className={cn(
                    'text-[23px] leading-9 font-semibold tracking-[-0.03em] whitespace-nowrap text-foreground tabular-nums @md:text-[28px]',
                    // Four across needs more room before the digits grow.
                    wrap
                      ? '@min-[84rem]:text-[36px] @min-[84rem]:leading-11'
                      : '@min-[68rem]:text-[36px] @min-[68rem]:leading-11',
                  )}
                >
                  {(n.value === null ? [{ text: '–', quiet: true }] : pieces(n, n.value)).map((p, i) => (
                    <span key={i} className={cn(p.quiet && 'text-foreground/30')}>
                      {p.text}
                    </span>
                  ))}
                </p>
              )}
              {!n.connect && <Change number={n} previousLabel={previousLabel} />}
            </dd>
            {!n.connect && !n.loading && n.value !== null && n.previous !== null && (
              <dd aria-hidden className="mt-1 hidden text-xs leading-4 @4xl:block whitespace-nowrap text-muted-foreground tabular-nums">
                vs prev. {pieces(n, n.previous)[0]!.text}
              </dd>
            )}
          </div>
        ))}
      </dl>
    </section>
  )
}

/** How much it moved. Green and red here, never the brand colour: it's close to red. */
function Change({
  number: n,
  previousLabel,
}: {
  number: HeadlineNumber
  previousLabel: string | null
}) {
  if (n.loading || n.value === null) return null
  if (!n.previous) return <p className="sr-only">Nothing earlier to compare with</p>

  const percent = Math.round(((n.value - n.previous) / n.previous) * 1000) / 10
  const up = percent > 0
  const Arrow = up ? CaretDoubleUp : CaretDoubleDown
  return (
    <p
      title={`Was ${plain(n, n.previous)}${previousLabel ? ` in ${previousLabel}` : ''}`}
      className={cn(
        'flex h-6 shrink-0 items-center gap-1 rounded-full px-2 text-xs font-semibold whitespace-nowrap tabular-nums',
        percent === 0
          ? 'bg-surface text-muted-foreground'
          : up
            ? 'bg-emerald-50 text-emerald-700'
            : 'bg-red-50 text-red-700',
      )}
    >
      {percent !== 0 && <Arrow size={11} weight="bold" aria-label={up ? 'Up' : 'Down'} />}
      {Math.abs(percent)}%
    </p>
  )
}
