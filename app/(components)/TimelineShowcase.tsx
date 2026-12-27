'use client'

/**
 * Auto-playing "it knows everything that happens" showcase for the landing
 * page: today's hub activity timeline (days down, time of day across) over a
 * month so far of the demo project, with the bottom bar and its dates.
 *
 * The grid is the hub's own `ActivityGrid`, fed through its own
 * `buildDayMarks`. Its page wrapper (`ProjectActivityTimeline`) fetches by
 * project, so this hands the grid sample events instead: the demo people's
 * histories (`buildPersonEvents`) plus a steady trickle of anonymous visits.
 * In turn, a payment, a sign-up or a visit shows its tooltip, as if hovered.
 */

import { useEffect, useMemo, useState } from 'react'
import { useReducedMotion } from 'framer-motion'
import { PageBody } from '@/app/hub/(components)/layout/PageBody'
import { ActivityGrid } from '@/app/hub/project/(components)/activity-timeline/ActivityGrid'
import {
  ActivityFilters,
  useActivityFilter,
} from '@/app/hub/project/(components)/activity-timeline/ActivityFilters'
import {
  buildDayMarks,
  daysInRange,
} from '@/app/hub/project/(components)/activity-timeline/activityLayout'
import type { ActivityCategory, ActivityEvent, PersonEvent } from '@/lib/api'
import { TODAY_ISO } from './InteractableDemo/(components)/context/demoDate'
import { useDemoContext } from './InteractableDemo/(components)/context/DemoContext'
import { DEMO_PEOPLE, toDemoPersonRow, type DemoPerson } from './InteractableDemo/(components)/demoPeopleData'
import { buildPersonEvents } from './InteractableDemo/(components)/demoPersonEvents'
import { SHOWCASE_PROJECT, ShowcaseHub, ShowcaseMount } from './PeopleShowcase'

// ── Sample days ─────────────────────────────────────────────────────

const CATEGORY_OF: Record<string, ActivityCategory> = {
  $pageview: 'visit',
  $pageleave: 'leave',
  signed_up: 'signup',
  customer_created: 'customer',
  charge_succeeded: 'payment',
  charge_failed: 'payment_failed',
}

/** A person's event as the timeline endpoint sends it. */
function toActivity(personId: string, e: PersonEvent): ActivityEvent {
  const p = e.properties ?? {}
  return {
    id: e.id,
    at: e.occurredAt,
    personId,
    key: e.eventKey ?? 'event',
    label: e.eventLabel ?? e.eventKey ?? 'Event',
    source: e.source ?? 'posthog',
    category: CATEGORY_OF[e.eventKey ?? ''] ?? 'event',
    path: typeof p.path === 'string' ? p.path : undefined,
    amount: typeof p.amount === 'number' ? p.amount : undefined,
    currency: typeof p.currency === 'string' ? p.currency : undefined,
  }
}

/** Small seeded random, so the days look the same on every load. */
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const PAGES = ['/', '/', '/pricing', '/features', '/blog/launch', '/docs', '/changelog']
const CLICKS = ['Clicked “Get started”', 'Watched demo video', 'Copied install command']

/** New faces who sign up or pay during the sample days. */
const NEWCOMERS: DemoPerson[] = [
  ['maya@northwind.io', 'Maya Chen', 'google.com', 'SG'],
  ['liam@brightlabs.co', null, 'direct', 'IE'],
  ['sofia@paperplane.design', 'Sofia Rossi', 'producthunt.com', 'IT'],
  ['noah@kitebase.com', 'Noah Becker', 'reddit.com', 'DE'],
  ['ava@quillhq.com', null, 't.co', 'US'],
  ['kai@orbitly.app', 'Kai Tanaka', 'google.com', 'JP'],
].map(([email, name, source, country], i) => ({
  id: `new-${i}`,
  email,
  name,
  source: source!,
  country: country!,
  lastSeen: `${TODAY_ISO}T12:00:00Z`,
}))

/**
 * Everyone else: a few visits a day, busiest late morning and evening, in
 * the viewer's own time so they land on the right rows. Some sign up at
 * the end of their visit; now and then a returning customer pays.
 */
function dailyTraffic(dayKeys: string[]): ActivityEvent[] {
  const rand = seeded(7)
  const pick = <T,>(list: readonly T[]) => list[Math.floor(rand() * list.length)]!
  const out: ActivityEvent[] = []
  let newcomer = 0
  dayKeys.forEach((key, d) => {
    const [y, m, day] = key.split('-').map(Number) as [number, number, number]
    const midnight = new Date(y, m - 1, day).getTime()
    const weekend = [0, 6].includes(new Date(midnight).getDay())
    const visitors = (weekend ? 4 : 8) + Math.floor(rand() * 5)
    for (let v = 0; v < visitors; v++) {
      const hour = rand() < 0.5 ? 9 + rand() * 5 : 15 + rand() * 7
      let t = midnight + hour * 3_600_000
      const outcome = rand()
      // Who it was: a newcomer when they leave a name behind.
      const personId =
        outcome < 0.24 ? NEWCOMERS[newcomer++ % NEWCOMERS.length]!.id : `anon-${d}-${v}`
      const at = (ms: number) => new Date(ms).toISOString()
      const pages = 1 + Math.floor(rand() * 3)
      for (let p = 0; p < pages; p++) {
        const id = `${d}-${v}-${p}`
        const base = { personId, source: 'posthog', path: pick(PAGES) }
        const stay = (0.5 + rand() * 6) * 60_000
        out.push({ ...base, id: `${id}-in`, at: at(t), key: '$pageview', label: 'Page view', category: 'visit' })
        if (outcome > 0.9) {
          out.push({ ...base, id: `${id}-ev`, at: at(t + stay / 2), key: 'clicked', label: pick(CLICKS), category: 'event' })
        }
        t += stay
        out.push({ ...base, id: `${id}-out`, at: at(t), key: '$pageleave', label: 'Page leave', category: 'leave' })
        t += 2_000
      }
      const base = { id: `${d}-${v}-x`, personId, at: at(t + 30_000) }
      if (outcome < 0.16) {
        out.push({ ...base, source: 'posthog', key: 'signed_up', label: 'Signed up', category: 'signup', detail: `via ${pick(['Google', 'GitHub', 'email'])}` })
      } else if (outcome < 0.22) {
        out.push({ ...base, source: 'stripe', key: 'charge_succeeded', label: 'Payment', category: 'payment', amount: pick([2900, 4900, 6900]), currency: 'usd' })
      } else if (outcome < 0.24) {
        out.push({ ...base, source: 'stripe', key: 'customer_created', label: 'Became a customer', category: 'customer' })
      }
    }
  })
  return out
}

function sampleDays(dateFrom: string, dateTo: string) {
  const days = daysInRange(dateFrom, dateTo)
  const known = DEMO_PEOPLE.flatMap(p => buildPersonEvents(p).map(e => toActivity(p.id, e)))
  const events = [...known, ...dailyTraffic(days.map(d => d.key))].sort(
    (a, b) => Date.parse(a.at) - Date.parse(b.at),
  )
  return {
    days,
    events,
    peopleById: new Map(
      [...DEMO_PEOPLE, ...NEWCOMERS].map(p => [p.id, toDemoPersonRow(p, SHOWCASE_PROJECT.id)]),
    ),
  }
}

// ── Showcase ────────────────────────────────────────────────────────

export function TimelineShowcase() {
  return <ShowcaseMount>{playing => <TimelinePlayer playing={playing} />}</ShowcaseMount>
}

/** What gets "hovered", in this order: by its label in the grid. */
const TOUR = [/^Payment$/, /^1 page view$/, /^Signed up$/, /^\d+ events — zoom in$/, /^[2-9] page views$/, /^Became a customer$/]

function TimelinePlayer({ playing }: { playing: boolean }) {
  const { globalDate, setGlobalPeriod } = useDemoContext()
  // The month so far: a week and a bit of rows.
  useEffect(() => setGlobalPeriod('month'), [setGlobalPeriod])
  const sample = useMemo(
    () => sampleDays(globalDate.from, globalDate.to),
    [globalDate.from, globalDate.to],
  )
  const filter = useActivityFilter(sample.events)
  const reduced = useReducedMotion()
  const [frame, setFrame] = useState<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!playing || !frame) return
    // The grid shows its tooltip on mouseover and hides it on mouseout.
    const hover = (el: Element, on: boolean) =>
      el.dispatchEvent(new MouseEvent(on ? 'mouseover' : 'mouseout', { bubbles: true }))

    let turn = 0
    let current: Element | null = null
    const step = () => {
      if (current) hover(current, false)
      current = null
      const marks = [...frame.querySelectorAll('button[aria-label]')]
      // Each kind in turn (skipping any not drawn), a different one of it each round.
      for (let tries = 0; !current && tries < TOUR.length; tries++, turn++) {
        const pattern = TOUR[turn % TOUR.length]!
        const matches = marks.filter(m => pattern.test(m.getAttribute('aria-label') ?? ''))
        current = matches[Math.floor(turn / TOUR.length) % Math.max(1, matches.length)] ?? null
      }
      if (current) hover(current, true)
    }
    const start = setTimeout(step, 900)
    const timer = setInterval(step, reduced ? 3600 : 2600)
    return () => {
      clearTimeout(start)
      clearInterval(timer)
      if (current) hover(current, false)
    }
  }, [playing, frame, reduced])

  return (
    <ShowcaseHub page="overview" pageName="Timeline" showDates frameRef={setFrame}>
      <PageBody title="Timeline">
        <ActivityFilters counts={filter.counts} hidden={filter.hidden} onToggle={filter.toggle} />
        <ActivityGrid
          days={sample.days}
          marksByDay={filter.marksByDay}
          peopleById={sample.peopleById}
          onOpenPerson={() => {}}
        />
      </PageBody>
    </ShowcaseHub>
  )
}
