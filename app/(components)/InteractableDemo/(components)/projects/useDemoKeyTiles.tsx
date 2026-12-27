'use client'

/**
 * Everything that can go in Overview's top row, per tool, with the demo's
 * values for the picked dates. Only small values belong here; lists and
 * people have their own widgets.
 */

import { useMemo } from 'react'
import type { KeyTileData, KeyTileGroup } from '@/app/hub/(components)/widgets/overview/KeyTile'
import { withHints } from '@/app/hub/(components)/widgets/overview/metricHints'
import { changeOf } from '@/app/hub/(components)/widgets/overview/keyChange'
import { SourceIcon } from '@/app/hub/(components)/widgets/(components)/SourceIcon'
import { SOURCE_STYLE } from '@/constants/trafficSources'
import type { OverviewPrimaryMetric } from '@/types/widget'
import { useDemoContext } from '../context/DemoContext'
import { demoCampaigns } from '../context/demoMarketing'
import {
  coveredRows,
  DEMO_POSTHOG_EVENTS,
  demoAverage,
  demoMrr,
  demoOnlineNow,
  demoSources,
  demoSubscriptions,
  demoTotal,
  eventCountForDay,
} from '../context/demoOverviewChart'
import { groupRowsByGranularity, rowsInRange } from '../context/demoTimeSeries'
import {
  MOCK_CALENDLY_MEETINGS,
  MOCK_SENTRY_ISSUES_ACME,
  MOCK_SENTRY_ISSUES_SIDE,
  MOCK_STRIPE_TOP_CUSTOMERS,
} from '../demoMocks'
import { useConnected } from './DemoMainBlocks'
import { previousRange } from '@/utils/dateHelpers'

const count = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })
const usd = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})
const day = new Intl.DateTimeFormat('en-US', {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
})
const time = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' })

const show = (n: number | null, as: (n: number) => string) => (n === null ? '–' : as(n))

/** "trial_started" reads as "Trial started". */
const eventLabel = (name: string) => {
  const words = name.replaceAll('_', ' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}

const Initial = ({ name }: { name: string }) => (
  <span
    aria-hidden
    className="flex size-5 shrink-0 items-center justify-center rounded-full bg-hover-fill text-[10px] font-semibold text-foreground"
  >
    {name.charAt(0)}
  </span>
)

export function useDemoKeyTiles(projectId: string): KeyTileGroup[] {
  const groups = useDemoKeyTileGroups(projectId)
  return useMemo(() => withHints(groups), [groups])
}

function useDemoKeyTileGroups(projectId: string): KeyTileGroup[] {
  const { globalDate, timeSeries: rows } = useDemoContext()

  return useMemo(() => {
    if (rows.length === 0) return []
    const range = globalDate
    const before = previousRange(range)

    const total = (metric: OverviewPrimaryMetric) => {
      const now = demoTotal(projectId, range, rows, metric)
      return { now, change: changeOf(now, demoTotal(projectId, before, rows, metric)) }
    }
    const average = (metric: 'conversion_rate' | 'avg_session_sec') => {
      const now = demoAverage(projectId, range, rows, metric)
      return { now, change: changeOf(now, demoAverage(projectId, before, rows, metric)) }
    }
    const events = (name: string, r: { from: string; to: string }) =>
      coveredRows(r, rows)?.reduce((n, d) => n + eventCountForDay(d, projectId, name), 0) ?? null

    const pageviews = total('pageviews')
    const conversion = average('conversion_rate')
    const session = average('avg_session_sec')
    const mrr = demoMrr(projectId, range, rows)
    const subs = demoSubscriptions(projectId, range, rows)
    const subsBefore = demoSubscriptions(projectId, before, rows)
    const perBucket = groupRowsByGranularity(rows, range.from, range.to).groups.map(g =>
      g.rows.reduce(
        (n, r) => n + (demoTotal(projectId, { from: r.date, to: r.date }, rows, 'pageviews') ?? 0),
        0,
      ),
    )
    const bestDays = rowsInRange(rows, range.from, range.to)
      .map(r => ({
        date: r.date,
        revenue: demoTotal(projectId, { from: r.date, to: r.date }, rows, 'revenue') ?? 0,
      }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 3)
    // The sample customers are Acme's size; the side project's pay less.
    const customerScale = projectId === 'proj-acme' ? 1 : 0.2
    const ads = demoCampaigns(range)
    const adReturn = (c: (typeof ads.campaigns)[number]) => (c.spend ? (c.revenue ?? 0) / c.spend : 0)
    const issues = projectId === 'proj-acme' ? MOCK_SENTRY_ISSUES_ACME : MOCK_SENTRY_ISSUES_SIDE

    return [
      {
        tool: null,
        tiles: [
          {
            id: 'pageviews',
            label: 'Page views',
            look: 'trend',
            value: show(pageviews.now, count.format),
            change: pageviews.change,
            points: perBucket,
          },
          {
            id: 'top-source',
            label: 'Top source',
            look: 'card',
            items: (demoSources(projectId, range, rows) ?? []).slice(0, 5).map(s => ({
              value: count.format(s.visitors),
              name: s.label,
              icon: (
                <SourceIcon
                  sourceKey={s.source}
                  label={s.label}
                  logo={SOURCE_STYLE[s.source]?.logo}
                  size={18}
                />
              ),
            })),
          },
          {
            id: 'session',
            label: 'Session time',
            look: 'stat',
            value: show(session.now, n => `${Math.floor(Math.round(n) / 60)}m ${Math.round(n) % 60}s`),
            change: session.change,
          },
          {
            id: 'online',
            label: 'Online',
            look: 'stat',
            value: show(demoOnlineNow(projectId, rows), count.format),
            change: null,
            live: true,
          },
        ],
      },
      {
        tool: 'stripe_manual',
        tiles: [
          {
            id: 'top-customer',
            label: 'Top customer',
            look: 'card',
            items: MOCK_STRIPE_TOP_CUSTOMERS.map(c => {
              const name = c.name ?? c.email ?? 'Unknown'
              return {
                value: usd.format((c.amountCents / 100) * customerScale),
                name,
                icon: <Initial name={name} />,
              }
            }),
          },
          {
            id: 'best-day',
            label: 'Best day',
            look: 'card',
            dark: true,
            items: bestDays.map(d => ({
              value: usd.format(d.revenue),
              name: day.format(new Date(`${d.date}T00:00:00Z`)),
            })),
          },
          {
            id: 'mrr',
            label: 'Monthly subscriptions',
            look: 'number',
            value: show(mrr, usd.format),
            change: changeOf(mrr, demoMrr(projectId, before, rows)),
          },
          {
            id: 'conversion',
            label: 'Conversion',
            look: 'stat',
            value: show(conversion.now, n => `${n.toFixed(1)}%`),
            change: conversion.change,
          },
          {
            id: 'subscribers',
            label: 'Subscribers',
            look: 'stat',
            value: show(subs?.subscribers ?? null, count.format),
            change: changeOf(subs?.subscribers ?? null, subsBefore?.subscribers ?? null),
          },
          {
            id: 'cancelled',
            label: 'Cancelled',
            look: 'stat',
            value: show(subs?.cancelled ?? null, count.format),
            change: null,
          },
        ],
      },
      {
        tool: 'posthog',
        tiles: DEMO_POSTHOG_EVENTS.map((e): KeyTileData => {
          const now = events(e.name, range)
          return {
            id: `event:${e.name}`,
            label: eventLabel(e.name),
            look: 'stat',
            value: show(now, count.format),
            change: changeOf(now, events(e.name, before)),
          }
        }),
      },
      {
        tool: 'google_analytics',
        tiles: [
          {
            id: 'best-ad',
            label: 'Best ad',
            look: 'card',
            items: [...ads.campaigns]
              .sort((a, b) => adReturn(b) - adReturn(a))
              .map(c => ({ value: `${adReturn(c).toFixed(1)}x back`, name: c.name })),
          },
          {
            id: 'ad-spend',
            label: 'Spent on ads',
            look: 'number',
            value: usd.format(ads.totals.spend ?? 0),
            change: null,
          },
        ],
      },
      {
        tool: 'calendly',
        tiles: [
          {
            id: 'next-call',
            label: 'Next call',
            look: 'card',
            items: MOCK_CALENDLY_MEETINGS.map(m => {
              const name = m.invitees[0]?.name ?? m.name
              return { value: time.format(new Date(m.startTime)), name, icon: <Initial name={name} /> }
            }),
          },
        ],
      },
      {
        tool: 'sentry',
        tiles: [
          { id: 'errors', label: 'Errors', look: 'stat', value: count.format(issues.length), change: null },
        ],
      },
    ]
  }, [projectId, globalDate, rows])
}

/** The picked tiles, in the order they were picked, without those whose tool is gone. */
export function useDemoPickedTiles(projectId: string): KeyTileData[] {
  const { keyNumbers } = useDemoContext()
  const groups = useDemoKeyTiles(projectId)
  const connected = useConnected(projectId)
  const picked = keyNumbers(projectId)
  return useMemo(() => {
    const byId = new Map(
      groups
        .filter(g => g.tool === null || connected.has(g.tool))
        .flatMap(g => g.tiles.map(t => [t.id, t] as const)),
    )
    return picked.flatMap(id => byId.get(id) ?? [])
  }, [groups, connected, picked])
}
