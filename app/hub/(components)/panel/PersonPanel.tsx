'use client'

/**
 * One person: who they are, three numbers about them, then what they did,
 * day by day, newest first. Page views are grouped into visits that open
 * up into the pages they read.
 */

import { useState } from 'react'
import { CaretDown } from '@phosphor-icons/react'
import { PersonAvatar } from '@/app/hub/project/(components)/PersonAvatar'
import {
  formatClock,
  formatDate,
  formatDayLabel,
  formatStay,
  type ActivityItem,
  type Moment,
  type MomentCategory,
  type PersonActivity,
  type Visit,
} from '@/app/hub/project/(components)/person-events/buildPersonActivity'
import { ISLAND_FOCUS } from '@/app/hub/(components)/navigation/islands/Island'
import { SourceIcon } from '@/app/hub/(components)/widgets/(components)/SourceIcon'
import { CountryFlag } from '@/components/CountryFlag'
import { Pressable } from '@/components/ui/Pressable'
import { sourceStyle } from '@/constants/trafficSources'
import { cn } from '@/lib/utils'
import { countryName } from '@/utils/countryName'
import { PANEL_SCROLL, PanelHeading, PanelNote } from './PanelParts'

export const personName = (p: { name: string | null; email: string | null }) =>
  p.name ?? p.email ?? 'Anonymous visitor'

/** The activity colours, a step lighter for the dark panel. */
const DOT: Record<MomentCategory | 'visit', string> = {
  visit: 'bg-sky-400',
  signup: 'bg-violet-400',
  customer: 'bg-amber-400',
  payment: 'bg-emerald-400',
  payment_failed: 'bg-red-400',
  event: 'bg-white/40',
}

export interface PanelPerson {
  id: string
  name: string | null
  email: string | null
  /** Two-letter code. */
  country: string | null
  source: string | null
  lastSeenAt: string | null
}

export function PersonPanel({
  person,
  activity,
  notice,
  partial = false,
}: {
  person: PanelPerson
  /** `null` until it's there. */
  activity: PersonActivity | null
  /** Instead of what they did. */
  notice?: React.ReactNode
  /** There's more than was read. */
  partial?: boolean
}) {
  const lastSeen = person.lastSeenAt ? Date.parse(person.lastSeenAt) : null
  const { paidTotals, paymentCount, failedCount, visitCount, customerSince } = activity?.summary ?? {
    paidTotals: [],
    paymentCount: 0,
    failedCount: 0,
    visitCount: 0,
    customerSince: null,
  }
  const payments = [
    paymentCount > 0 && `${paymentCount} ${paymentCount === 1 ? 'payment' : 'payments'}`,
    failedCount > 0 && `${failedCount} failed`,
  ].filter(Boolean)
  const days = activity?.days ?? []

  return (
    <div className={cn(PANEL_SCROLL, 'pt-2')}>
      <Who person={person} customer={paymentCount > 0 || customerSince != null} />

      <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Figure label="Paid" note={activity ? payments.join(', ') || 'No payments yet' : ' '}>
          {activity ? paidTotals.join(' + ') || '$0' : '–'}
        </Figure>
        <Figure
          label="Visits"
          note={activity ? `In ${days.length} ${days.length === 1 ? 'day' : 'days'}` : ' '}
        >
          {activity ? visitCount : '–'}
        </Figure>
        <Figure
          label="Last seen"
          note={lastSeen ? `At ${formatClock(lastSeen)}` : ' '}
          className="max-sm:col-span-2"
        >
          {lastSeen ? formatDate(lastSeen) : '–'}
        </Figure>
      </dl>

      {notice ??
        (activity ? (
          days.length === 0 && <PanelNote>Nothing recorded for them yet.</PanelNote>
        ) : (
          <div aria-hidden className="mt-7 flex animate-pulse flex-col gap-3">
            {[0, 1, 2].map(i => (
              <div key={i} className="h-14 rounded-2xl bg-white/[0.06]" />
            ))}
          </div>
        ))}

      {days.map(day => (
        <section key={day.key} className="mt-7">
          <PanelHeading>{formatDayLabel(day.at)}</PanelHeading>
          <ol className="rounded-2xl bg-white/[0.06] p-1.5">
            {day.items.map(item => (
              <li key={item.id}>
                <Item item={item} />
              </li>
            ))}
          </ol>
        </section>
      ))}
      {partial && days.length > 0 && <PanelNote>Only their latest activity is shown.</PanelNote>}
    </div>
  )
}

function Who({ person, customer }: { person: PanelPerson; customer: boolean }) {
  const name = personName(person)
  const country = person.country && countryName(person.country)
  const { source } = person
  return (
    <div className="flex items-center gap-4">
      <PersonAvatar
        seed={person.id}
        name={person.name ?? person.email}
        size={56}
        className="border-transparent"
      />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2.5">
          <span className="truncate text-xl font-semibold tracking-tight text-white">{name}</span>
          {customer && (
            <span className="shrink-0 rounded-full bg-emerald-400/15 px-2.5 py-0.5 text-xs font-medium text-emerald-300">
              Customer
            </span>
          )}
        </p>
        <p className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-white/60">
          {person.name && person.email && <span className="truncate">{person.email}</span>}
          {country && (
            <span className="inline-flex items-center gap-1.5">
              <CountryFlag code={person.country!} name={country} />
              {country}
            </span>
          )}
          {source && (
            <span className="inline-flex items-center gap-1.5">
              {/* Some logos are black: they need something light behind them. */}
              <span className="flex size-[18px] items-center justify-center rounded-[5px] bg-white">
                <SourceIcon
                  sourceKey={source}
                  label={source}
                  logo={sourceStyle(source).logo}
                  size={14}
                />
              </span>
              {source === 'direct' ? 'Came directly' : `From ${source}`}
            </span>
          )}
        </p>
      </div>
    </div>
  )
}

function Figure({
  label,
  note,
  className,
  children,
}: {
  label: string
  note: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <div className={cn('min-w-0 rounded-2xl bg-white/[0.06] p-4', className)}>
      <dt className="text-[13px] text-white/60">{label}</dt>
      <dd>
        <span className="mt-1 block truncate text-2xl font-semibold tracking-tight text-white tabular-nums">
          {children}
        </span>
        <span className="mt-1 block truncate text-[13px] text-white/60">{note}</span>
      </dd>
    </div>
  )
}

// ── What they did ───────────────────────────────────────────────────────

const ITEM = 'flex w-full min-w-0 items-start gap-3 rounded-xl px-3 py-2.5 text-left text-sm'

function Item({ item }: { item: ActivityItem }) {
  return item.type === 'visit' ? <VisitItem visit={item} /> : <MomentItem moment={item} />
}

function Lead({ at, category }: { at: number; category: MomentCategory | 'visit' }) {
  return (
    <>
      <span className="w-10 shrink-0 text-[13px] leading-5 text-white/50 tabular-nums">
        {formatClock(at)}
      </span>
      <span aria-hidden className={cn('mt-1.5 size-2 shrink-0 rounded-full', DOT[category])} />
    </>
  )
}

function MomentItem({ moment }: { moment: Moment }) {
  return (
    <div className={ITEM}>
      <Lead at={moment.at} category={moment.category} />
      <span className="min-w-0 flex-1 truncate font-medium text-white">{moment.label}</span>
      {moment.detail && (
        <span
          className={cn(
            'shrink-0 tabular-nums',
            moment.category === 'payment' && 'font-semibold text-emerald-300',
            moment.category === 'payment_failed' && 'font-semibold text-red-300',
            !moment.category.startsWith('payment') && 'text-white/60',
          )}
        >
          {moment.detail}
        </span>
      )}
    </div>
  )
}

function VisitItem({ visit }: { visit: Visit }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Pressable
        press="subtle"
        aria-expanded={open}
        onClick={() => setOpen(o => !o)}
        className={cn(ITEM, 'hover:bg-white/[0.06]', ISLAND_FOCUS)}
      >
        <Lead at={visit.at} category="visit" />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium text-white">
            {visit.pageCount === 1 ? `Visited ${visit.paths[0]}` : `Visited ${visit.pageCount} pages`}
          </span>
          {!open && visit.highlights.length > 0 && (
            <span className="mt-0.5 block truncate text-[13px] text-white/60">
              {visit.highlights.map(h => h.label).join(', ')}
            </span>
          )}
        </span>
        {visit.durationMs != null && (
          <span className="shrink-0 text-white/60 tabular-nums">{formatStay(visit.durationMs)}</span>
        )}
        <CaretDown
          size={12}
          weight="bold"
          aria-hidden
          className={cn(
            'mt-1 shrink-0 text-white/40 transition-transform duration-200 ease-out motion-reduce:transition-none',
            open && 'rotate-180',
          )}
        />
      </Pressable>

      {open && (
        <ol className="pb-2 text-[13px] text-white/60">
          {visit.steps.map(step => (
            <li key={step.id} className="flex items-baseline gap-3 py-1 pr-9 pl-3">
              <span className="w-10 shrink-0 text-white/50 tabular-nums">{formatClock(step.at)}</span>
              <span aria-hidden className="w-2 shrink-0" />
              <span className={cn('min-w-0 flex-1 truncate', step.kind === 'event' && 'font-medium text-white')}>
                {step.kind === 'page' ? step.path : step.label}
              </span>
              <span className="shrink-0 tabular-nums">
                {step.kind === 'event'
                  ? step.detail
                  : step.durationMs != null && step.durationMs >= 1000 && formatStay(step.durationMs)}
              </span>
            </li>
          ))}
        </ol>
      )}
    </>
  )
}
