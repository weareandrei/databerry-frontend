/**
 * Turns one person's raw events into the story the person sheet tells:
 * days, newest first; in each day, visits (page views grouped, with what
 * they did along the way) and the moments that matter on their own —
 * payments, failed payments, becoming a customer.
 *
 * Raw tracking detail stays out: no `$pageview` keys, no separate "page
 * leave" rows, no per-row tool names.
 */

import type { PersonEvent } from '@/lib/api'
import { formatAmount } from '../personEventUtils'

/** A quiet gap longer than this starts a new visit (the usual analytics rule). */
const VISIT_GAP_MS = 30 * 60 * 1000

export type MomentCategory = 'payment' | 'payment_failed' | 'customer' | 'signup' | 'event'

export type VisitStep =
  | { kind: 'page'; id: string; at: number; path: string; durationMs: number | null }
  | {
      kind: 'event'
      id: string
      at: number
      label: string
      category: 'signup' | 'event'
      detail: string | null
    }

export interface Visit {
  type: 'visit'
  id: string
  at: number
  steps: VisitStep[]
  /** Distinct pages, in the order first seen. */
  paths: string[]
  pageCount: number
  durationMs: number | null
  /** What they did besides reading pages (sign-ups first). */
  highlights: { label: string; category: 'signup' | 'event' }[]
}

export interface Moment {
  type: 'moment'
  id: string
  at: number
  category: MomentCategory
  label: string
  detail: string | null
}

export type ActivityItem = Visit | Moment

export interface ActivityDay {
  key: string
  at: number
  items: ActivityItem[]
}

export interface PersonActivitySummary {
  /** Successful payments, totalled per currency ("$58.00"). */
  paidTotals: string[]
  paymentCount: number
  failedCount: number
  customerSince: number | null
  /** Any Stripe data at all — decides whether "Paid" is shown. */
  hasBilling: boolean
  visitCount: number
}

export interface PersonActivity {
  days: ActivityDay[]
  summary: PersonActivitySummary
}

const SIGNUP =
  /sign[\s_-]?up|signed[\s_-]?up|register|create[d]?[\s_-]?account|account[\s_-]?created/i

type Kind = 'page' | 'leave' | 'visit' | MomentCategory

function kindOf(ev: PersonEvent): Kind {
  switch (ev.eventKey) {
    case '$visit':
      return 'visit'
    case '$pageview':
      return 'page'
    case '$pageleave':
      return 'leave'
    case 'charge_succeeded':
      return 'payment'
    case 'charge_failed':
      return 'payment_failed'
    case 'customer_created':
      return 'customer'
  }
  return SIGNUP.test(ev.eventKey ?? ev.eventLabel ?? '') ? 'signup' : 'event'
}

function pathOf(ev: PersonEvent): string | null {
  const p = ev.properties?.path
  if (typeof p !== 'string' || !p.trim()) return null
  const v = p.trim()
  try {
    if (v.startsWith('http')) return new URL(v).pathname || '/'
  } catch {
    /* keep as-is */
  }
  return v.startsWith('/') ? v : `/${v}`
}

function labelOf(ev: PersonEvent): string {
  return ev.eventLabel ?? ev.eventKey ?? 'Event'
}

/** The one extra fact worth a glance: amount, login method or clicked text. */
function detailOf(ev: PersonEvent): string | null {
  const p = ev.properties ?? {}
  const amount = formatAmount(p)
  if (amount) return amount
  if (typeof p.method === 'string' && p.method) {
    return `via ${p.method.charAt(0).toUpperCase()}${p.method.slice(1)}`
  }
  if (typeof p.elementText === 'string' && p.elementText) return `“${p.elementText}”`
  return null
}

const isBilling = (k: Kind) => k === 'payment' || k === 'payment_failed' || k === 'customer'

const sessionOf = (ev: PersonEvent): string | null =>
  typeof ev.properties?.sessionId === 'string' ? ev.properties.sessionId : null

/**
 * A visit the backend already put together (`$visit`): its pages come in
 * `properties.steps`, so there's nothing to group.
 */
function visitFromSummary(ev: PersonEvent, at: number): Visit & { endAt: number } {
  const p = ev.properties ?? {}
  const steps: VisitStep[] = (Array.isArray(p.steps) ? p.steps : [])
    .map((s: { at?: unknown; path?: unknown; durationMs?: unknown }, i: number) => ({
      kind: 'page' as const,
      id: `${ev.id}-${i}`,
      at: typeof s.at === 'string' ? Date.parse(s.at) : NaN,
      path: typeof s.path === 'string' && s.path ? s.path : '/',
      durationMs: typeof s.durationMs === 'number' ? s.durationMs : null,
    }))
    .filter((s: VisitStep) => Number.isFinite(s.at))
  const endAt = typeof p.endedAt === 'string' && Number.isFinite(Date.parse(p.endedAt)) ? Date.parse(p.endedAt) : at
  return {
    type: 'visit',
    id: ev.id,
    at,
    endAt,
    steps,
    paths: [],
    pageCount: typeof p.pageCount === 'number' ? p.pageCount : steps.length,
    durationMs: null,
    highlights: [],
  }
}

export function buildPersonActivity(events: PersonEvent[]): PersonActivity {
  const sorted = events
    .map(ev => ({ ev, at: Date.parse(ev.occurredAt), kind: kindOf(ev) }))
    .filter(e => Number.isFinite(e.at))
    .sort((a, b) => a.at - b.at)

  const items: ActivityItem[] = []
  let visit: (Visit & { lastAt: number }) | null = null

  // Visits the backend summarised, and the custom events that happened in them.
  const summarised = new Map<string, Visit & { endAt: number }>()
  const summarisedBySession = new Map<string, Visit & { endAt: number }>()
  for (const { ev, at, kind } of sorted) {
    if (kind !== 'visit') continue
    const v = visitFromSummary(ev, at)
    summarised.set(ev.id, v)
    const session = sessionOf(ev)
    if (session) summarisedBySession.set(session, v)
  }
  /** The summarised visit an event happened in: same session, else within its time. */
  const summarisedVisitOf = (ev: PersonEvent, at: number) => {
    const session = sessionOf(ev)
    if (session && summarisedBySession.has(session)) return summarisedBySession.get(session)!
    if (session) return null
    for (const v of summarised.values()) if (at >= v.at && at <= v.endAt + 60_000) return v
    return null
  }

  const closeVisit = () => {
    if (!visit) return
    const v = visit
    visit = null
    const pages = v.steps.filter(s => s.kind === 'page')
    if (pages.length === 0) {
      // Events with no page around them (sent from a server, say) aren't a
      // visit — show them as moments of their own.
      for (const s of v.steps) {
        if (s.kind === 'event') {
          items.push({
            type: 'moment',
            id: s.id,
            at: s.at,
            category: s.category,
            label: s.label,
            detail: s.detail,
          })
        }
      }
      return
    }
    // A page without a "left" time lasted until the next step, when there is one.
    v.steps.forEach((s, i) => {
      if (s.kind === 'page' && s.durationMs == null && i < v.steps.length - 1) {
        s.durationMs = v.steps[i + 1].at - s.at
      }
    })
    const span = v.lastAt - v.at
    const seen = new Set<string>()
    const highlights: Visit['highlights'] = []
    for (const s of v.steps) {
      if (s.kind === 'event' && !seen.has(s.label)) {
        seen.add(s.label)
        highlights.push({ label: s.label, category: s.category })
      }
    }
    highlights.sort((a, b) => Number(b.category === 'signup') - Number(a.category === 'signup'))
    items.push({
      type: 'visit',
      id: v.id,
      at: v.at,
      steps: v.steps,
      paths: [...new Set(pages.map(p => (p as { path: string }).path))],
      pageCount: pages.length,
      durationMs: span >= 1000 ? span : null,
      highlights,
    })
  }

  for (const { ev, at, kind } of sorted) {
    if (kind === 'visit') continue
    if (!isBilling(kind) && kind !== 'page' && kind !== 'leave') {
      const into = summarisedVisitOf(ev, at)
      if (into) {
        into.steps.push({
          kind: 'event',
          id: ev.id,
          at,
          label: labelOf(ev),
          category: kind === 'signup' ? 'signup' : 'event',
          detail: detailOf(ev),
        })
        continue
      }
    }
    if (isBilling(kind)) {
      items.push({
        type: 'moment',
        id: ev.id,
        at,
        category: kind as MomentCategory,
        label: labelOf(ev),
        detail: detailOf(ev),
      })
      continue
    }

    if (kind === 'leave') {
      // Closes the matching page: that's how long they stayed on it.
      const path = pathOf(ev)
      if (!visit || !path || at - visit.lastAt > VISIT_GAP_MS) continue
      for (let i = visit.steps.length - 1; i >= 0; i--) {
        const s = visit.steps[i]
        if (s.kind === 'page' && s.path === path && s.durationMs == null) {
          s.durationMs = at - s.at
          break
        }
      }
      visit.lastAt = Math.max(visit.lastAt, at)
      continue
    }

    if (!visit || at - visit.lastAt > VISIT_GAP_MS) {
      closeVisit()
      visit = {
        type: 'visit',
        id: `visit-${ev.id}`,
        at,
        lastAt: at,
        steps: [],
        paths: [],
        pageCount: 0,
        durationMs: null,
        highlights: [],
      }
    }
    const v: Visit & { lastAt: number } = visit
    v.lastAt = at

    if (kind === 'page') {
      const path = pathOf(ev) ?? '/'
      const prev = v.steps[v.steps.length - 1]
      // A reload of the same page isn't a new step.
      if (prev?.kind === 'page' && prev.path === path) continue
      v.steps.push({ kind: 'page', id: ev.id, at, path, durationMs: null })
    } else {
      v.steps.push({
        kind: 'event',
        id: ev.id,
        at,
        label: labelOf(ev),
        category: kind === 'signup' ? 'signup' : 'event',
        detail: detailOf(ev),
      })
    }
  }
  closeVisit()

  for (const v of summarised.values()) {
    v.steps.sort((a, b) => a.at - b.at)
    // A page without a "left" time lasted until the next step, when there is one.
    v.steps.forEach((s, i) => {
      if (s.kind === 'page' && s.durationMs == null && i < v.steps.length - 1) {
        s.durationMs = v.steps[i + 1].at - s.at
      }
    })
    const seen = new Set<string>()
    for (const s of v.steps) {
      if (s.kind === 'event' && !seen.has(s.label)) {
        seen.add(s.label)
        v.highlights.push({ label: s.label, category: s.category })
      }
    }
    v.highlights.sort((a, b) => Number(b.category === 'signup') - Number(a.category === 'signup'))
    v.paths = [...new Set(v.steps.flatMap(s => (s.kind === 'page' ? [s.path] : [])))]
    const span = v.endAt - v.at
    v.durationMs = span >= 1000 ? span : null
    const { endAt: _endAt, ...visitItem } = v
    void _endAt
    items.push(visitItem)
  }

  // Days, newest first; newest first within a day.
  const byDay = new Map<string, ActivityDay>()
  for (const item of items) {
    const d = new Date(item.at)
    const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
    const day = byDay.get(key) ?? { key, at: item.at, items: [] }
    day.items.push(item)
    day.at = Math.max(day.at, item.at)
    byDay.set(key, day)
  }
  const days = [...byDay.values()].sort((a, b) => b.at - a.at)
  for (const day of days) day.items.sort((a, b) => b.at - a.at)

  return {
    days,
    summary: summarize(
      items,
      sorted.map(e => e.ev),
    ),
  }
}

function summarize(items: ActivityItem[], events: PersonEvent[]): PersonActivitySummary {
  const totals = new Map<string, number>()
  let paymentCount = 0
  let failedCount = 0
  let customerSince: number | null = null
  let hasBilling = false
  for (const ev of events) {
    const kind = kindOf(ev)
    if (!isBilling(kind)) continue
    hasBilling = true
    const at = Date.parse(ev.occurredAt)
    if (kind === 'customer') {
      customerSince = customerSince == null ? at : Math.min(customerSince, at)
    } else if (kind === 'payment_failed') {
      failedCount++
    } else {
      paymentCount++
      const { amount, currency } = ev.properties ?? {}
      if (typeof amount === 'number' && typeof currency === 'string') {
        const c = currency.toLowerCase()
        totals.set(c, (totals.get(c) ?? 0) + amount)
      }
    }
  }
  const paidTotals = [...totals.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([currency, amount]) => formatAmount({ amount, currency }) ?? '')
    .filter(Boolean)

  return {
    paidTotals,
    paymentCount,
    failedCount,
    customerSince,
    hasBilling,
    visitCount: items.filter(i => i.type === 'visit').length,
  }
}

// ── Formatting (matches the People table: "16 Jun", 24-hour time) ──

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export function formatDayLabel(t: number, now = Date.now()): string {
  const d = new Date(t)
  const n = new Date(now)
  const start = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const diff = Math.round((start(n) - start(d)) / 86_400_000)
  if (diff === 0) return 'Today'
  if (diff === 1) return 'Yesterday'
  const base = `${WEEKDAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`
  return d.getFullYear() === n.getFullYear() ? base : `${base} ${d.getFullYear()}`
}

export function formatDate(t: number, now = Date.now()): string {
  const d = new Date(t)
  const base = `${d.getDate()} ${MONTHS[d.getMonth()]}`
  return d.getFullYear() === new Date(now).getFullYear() ? base : `${base} ${d.getFullYear()}`
}

export function formatClock(t: number): string {
  const d = new Date(t)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

/** "12m", "1h 5m", "40s" — rounded for reading, not for billing. */
export function formatStay(ms: number): string {
  const sec = Math.round(ms / 1000)
  if (sec < 60) return `${Math.max(sec, 1)}s`
  const min = Math.round(sec / 60)
  if (min < 60) return `${min}m`
  const h = Math.floor(min / 60)
  const m = min % 60
  return m ? `${h}h ${m}m` : `${h}h`
}
