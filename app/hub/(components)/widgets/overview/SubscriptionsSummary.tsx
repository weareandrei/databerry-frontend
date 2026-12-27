'use client'

/** "Is the money steady?" What comes in every month, how many pay it, how many leave, and who pays most. */

import { ArrowDown, ArrowUp } from '@phosphor-icons/react'
import { cn } from '@/lib/utils'
import type { ReactNode } from 'react'
import { BlockHeader } from './BlockHeader'
import { changeOf } from './keyChange'

export interface Subscriptions {
  /** Per month, in major units of `currency`. `null` anywhere here: couldn't be read. */
  mrr: number | null
  previousMrr: number | null
  subscribers: number | null
  /** How many ended in the period. */
  cancelled: number | null
  currency: string
  topCustomers: readonly { id: string; name: string; paid: number }[]
}

const count = new Intl.NumberFormat('en-US')

export function SubscriptionsSummary({
  data: { mrr, previousMrr, subscribers, cancelled, currency, topCustomers },
  sources,
  menu,
}: {
  data: Subscriptions
  sources: readonly { type: string; name: string }[]
  /** The block's ⋮ menu. */
  menu?: ReactNode
}) {
  const money = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  })
  const change = changeOf(mrr, previousMrr)
  const Arrow = change && change.percent < 0 ? ArrowDown : ArrowUp

  return (
    <section className="flex h-full flex-col gap-6">
      <BlockHeader title="Subscriptions" sources={sources} menu={menu} />
      <dl className="grid grid-cols-3">
        {[
          {
            label: 'Every month',
            value: mrr === null ? '–' : money.format(mrr),
            note: change && change.percent !== 0 && (
              <span
                title={`Was ${money.format(previousMrr!)} in the period before`}
                className={cn(
                  'flex items-center gap-1 font-semibold',
                  change.good ? 'text-emerald-700' : 'text-red-700',
                )}
              >
                <Arrow size={12} weight="bold" aria-label={change.percent > 0 ? 'Up' : 'Down'} />
                {Math.abs(change.percent)}%
              </span>
            ),
          },
          {
            label: 'Subscribers',
            value: subscribers === null ? '–' : count.format(subscribers),
            note: mrr !== null && !!subscribers && `${money.format(mrr / subscribers)} each on average`,
          },
          {
            label: 'Cancelled',
            value: cancelled === null ? '–' : count.format(cancelled),
            note: 'in this period',
          },
        ].map(s => (
          <div key={s.label} className="min-w-0">
            <dt className="text-sm font-medium text-muted-foreground">{s.label}</dt>
            <dd>
              <p className="mt-1 text-[22px] leading-9 font-semibold tracking-[-0.03em] text-foreground tabular-nums sm:text-[30px]">
                {s.value}
              </p>
              <div className="pr-2 text-[13px] text-pretty text-muted-foreground tabular-nums">
                {s.note}
              </div>
            </dd>
          </div>
        ))}
      </dl>

      <div className="mt-auto">
        <h3 className="pb-1 text-sm font-medium text-muted-foreground">Best customers</h3>
        {topCustomers.length === 0 && (
          <p className="py-2 text-sm text-muted-foreground">Nobody paid in this period.</p>
        )}
        <ul className="divide-y divide-stroke">
          {topCustomers.map(c => (
            <li key={c.id} className="flex items-center justify-between gap-3 py-2 text-sm last:pb-0">
              <span className="min-w-0 truncate text-foreground">{c.name}</span>
              <span className="shrink-0 font-semibold text-foreground tabular-nums">
                {money.format(c.paid)}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
