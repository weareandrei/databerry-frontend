'use client'

/**
 * Everything that can go in Overview's top row for a project, per connected
 * tool, with its values for the picked dates. Only what `wanted` names is
 * loaded: the row asks for its own tiles, the picker for all of them.
 */

import { useMemo } from 'react'
import { useQueries, useQuery } from '@tanstack/react-query'
import { useSelector } from 'react-redux'
import { SourceIcon } from '@/app/hub/(components)/widgets/(components)/SourceIcon'
import { useOverviewSources } from '@/app/hub/(components)/widgets/data/useTrafficBreakdown'
import type { KeyTileData, KeyTileGroup } from '@/app/hub/(components)/widgets/overview/KeyTile'
import { changeOf } from '@/app/hub/(components)/widgets/overview/keyChange'
import { SOURCE_STYLE } from '@/constants/trafficSources'
import { useProjectConnections } from '@/hooks/useProjectConnections'
import { ALGORITHM, PROJECT_OVERVIEW, withSignal, type OverviewNumberMetric } from '@/lib/api'
import {
  useOverviewBestDays,
  useOverviewNumbers,
  usePeriodOf,
  useOverviewSubscriptions,
  type OverviewRange,
} from '@/lib/queries/overview'
import { viewDataKeys } from '@/lib/queries/viewData'
import type { RootState } from '@/store'
import type { BucketSize } from '@/types/dates'
import { withHints } from '@/app/hub/(components)/widgets/overview/metricHints'
import { addDays, comparisonRange, daysBetween, todayIn } from '@/utils/dateHelpers'

const EVENT_PREFIX = 'event:'
export const eventTileId = (eventName: string) => EVENT_PREFIX + eventName

/** What a project shows until someone picks. */
const DEFAULT_TILES = ['pageviews', 'top-source', 'conversion', 'mrr', 'top-customer', 'best-day']

const DASH = '–'
const count = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })
const money = (value: number, currency: string | null | undefined) =>
  value.toLocaleString('en-US', {
    style: 'currency',
    currency: currency ?? 'usd',
    maximumFractionDigits: 0,
  })
const show = <T,>(n: T | null | undefined, as: (n: T) => string) => (n == null ? DASH : as(n))

const dayFormat = new Intl.DateTimeFormat('en-US', {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
})

/** "trial_started" reads as "Trial started". */
export function eventLabel(name: string): string {
  const words = name.replace(/^\$/, '').replaceAll('_', ' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}

const Initial = ({ name }: { name: string }) => (
  <span
    aria-hidden
    className="flex size-5 shrink-0 items-center justify-center rounded-full bg-hover-fill text-[10px] font-semibold text-foreground"
  >
    {name.charAt(0).toUpperCase()}
  </span>
)

export interface KeyTiles {
  groups: KeyTileGroup[]
  /** The wanted tiles, in the wanted order, without those whose tool is gone. */
  tiles: KeyTileData[]
}

export function useKeyTiles(
  range: OverviewRange & { bucketSize: BucketSize },
  wanted: 'all' | readonly string[] | null,
): KeyTiles {
  const { projectId, dateFrom, dateTo, bucketSize } = range
  const dates = useMemo(() => ({ projectId, dateFrom, dateTo }), [projectId, dateFrom, dateTo])
  const period = usePeriodOf(dateFrom, dateTo)
  const tz = useSelector((s: RootState) => s.ui.globalTimeZone)
  const { find } = useProjectConnections(projectId)

  const hasTraffic = !!find('google_analytics') || !!find('posthog')
  const stripe = find('stripe_manual')
  const posthog = find('posthog')
  const google = find('google_analytics')
  const calendly = find('calendly')
  const sentry = find('sentry')

  const ids: 'all' | readonly string[] = wanted ?? DEFAULT_TILES
  const wants = (...tileIds: string[]) => ids === 'all' || tileIds.some(id => ids.includes(id))

  const metrics: OverviewNumberMetric[] = []
  if (hasTraffic && wants('pageviews')) metrics.push('pageviews')
  if (hasTraffic && stripe && wants('conversion')) metrics.push('conversion_rate')
  if (hasTraffic && wants('session')) metrics.push('avg_session_sec')
  const { data: numbers } = useOverviewNumbers(dates, metrics)

  const { data: pageviewChart } = useQuery({
    queryKey: viewDataKeys.overviewChart({
      ...dates,
      bucketSize,
      primaryMetric: 'pageviews',
      secondaryMetric: null,
    }),
    queryFn: ({ signal }) =>
      withSignal(signal, () =>
        PROJECT_OVERVIEW.getChart(projectId, dateFrom, dateTo, bucketSize, 'pageviews', null),
      ),
    enabled: hasTraffic && wants('pageviews'),
  })
  const { data: sources } = useOverviewSources(dates, {
    enabled: hasTraffic && wants('top-source'),
  })
  const { data: subscriptions } = useOverviewSubscriptions(dates, {
    enabled: !!stripe && wants('top-customer', 'mrr', 'subscribers', 'cancelled'),
  })
  const { data: bestDays } = useOverviewBestDays(dates, { enabled: !!stripe && wants('best-day') })
  const { data: campaigns } = useQuery({
    queryKey: viewDataKeys.campaigns(dates),
    queryFn: ({ signal }) =>
      withSignal(signal, () => PROJECT_OVERVIEW.getCampaigns(projectId, dateFrom, dateTo)),
    enabled: !!google && wants('best-ad', 'ad-spend'),
  })

  const today = todayIn(tz)
  const { data: meetings } = useQuery({
    queryKey: viewDataKeys.resource('next-calls', [calendly?.id, today, tz]),
    queryFn: ({ signal }) =>
      withSignal(signal, () =>
        ALGORITHM.getCalendlyMeetingsList(calendly!.id, today, addDays(today, 13), tz),
      ),
    enabled: !!calendly && wants('next-call'),
  })
  const daysShown = daysBetween(dateFrom, dateTo) + 1
  const errorPeriod = daysShown <= 7 ? '7d' : daysShown <= 35 ? '30d' : '90d'
  const { data: errors } = useQuery({
    queryKey: viewDataKeys.resource('error-count', [sentry?.id, errorPeriod]),
    queryFn: ({ signal }) =>
      withSignal(signal, () => ALGORITHM.getSentryIssuesList(sentry!.id, errorPeriod, 'frequent')),
    enabled: !!sentry && wants('errors'),
  })

  // Events are picked by name in the picker, so they only load for the row.
  const eventNames =
    posthog && ids !== 'all'
      ? ids.filter(id => id.startsWith(EVENT_PREFIX)).map(id => id.slice(EVENT_PREFIX.length))
      : []
  // The same days the numbers above are compared with.
  const before = comparisonRange({ from: dateFrom, to: dateTo }, period)
  const eventCounts = useQueries({
    queries: eventNames.map(name => ({
      queryKey: viewDataKeys.resource('event-count', [posthog!.id, name, dateFrom, dateTo, tz, before.from]),
      queryFn: async ({ signal }: { signal: AbortSignal }) => {
        const total = (from: string, to: string) =>
          withSignal(signal, () =>
            ALGORITHM.getPosthogEventChartData(posthog!.id, name, from, to, tz),
          ).then(res => res.points.reduce((n, p) => n + p.value, 0))
        const [value, previous] = await Promise.all([
          total(dateFrom, dateTo),
          // Without it the count still shows, just not how it changed.
          total(before.from, before.to).catch(() => null),
        ])
        return { value, previous }
      },
    })),
  })

  const groups: KeyTileGroup[] = []
  const number = (metric: OverviewNumberMetric) => numbers?.numbers[metric] ?? null

  if (hasTraffic) {
    const pageviews = number('pageviews')
    const session = number('avg_session_sec')
    groups.push({
      tool: null,
      tiles: [
        {
          id: 'pageviews',
          label: 'Page views',
          look: 'trend',
          value: show(pageviews?.value, count.format),
          change: changeOf(pageviews?.value, pageviews?.previous),
          points: pageviewChart?.buckets.map(b => b.total) ?? [],
        },
        {
          id: 'top-source',
          label: 'Top source',
          look: 'card',
          items: (sources?.rows ?? []).slice(0, 5).map(s => ({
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
          value: show(session?.value, n => {
            const seconds = Math.round(n)
            return `${Math.floor(seconds / 60)}m ${seconds % 60}s`
          }),
          change: changeOf(session?.value, session?.previous),
        },
      ],
    })
  }

  if (stripe) {
    const conversion = number('conversion_rate')
    const currency = subscriptions?.currency
    groups.push({
      tool: 'stripe_manual',
      tiles: [
        {
          id: 'top-customer',
          label: 'Top customer',
          look: 'card',
          items: (subscriptions?.topCustomers ?? []).map(c => ({
            value: money(c.paid, currency),
            name: c.name,
            icon: <Initial name={c.name} />,
          })),
        },
        {
          id: 'best-day',
          label: 'Best day',
          look: 'card',
          dark: true,
          items: (bestDays?.days ?? []).map(d => ({
            value: money(d.revenue, bestDays?.currency),
            name: dayFormat.format(Date.parse(d.date)),
          })),
        },
        {
          id: 'mrr',
          label: 'Monthly subscriptions',
          look: 'number',
          value: show(subscriptions?.mrr, n => money(n, currency)),
          change: changeOf(subscriptions?.mrr, subscriptions?.previousMrr),
        },
        ...(hasTraffic
          ? [
              {
                id: 'conversion',
                label: 'Conversion',
                look: 'stat' as const,
                value: show(conversion?.value, n => `${n.toFixed(1)}%`),
                change: changeOf(conversion?.value, conversion?.previous),
              },
            ]
          : []),
        {
          id: 'subscribers',
          label: 'Subscribers',
          look: 'stat',
          value: show(subscriptions?.subscribers, count.format),
          change: null,
        },
        {
          id: 'cancelled',
          label: 'Cancelled',
          look: 'stat',
          value: show(subscriptions?.cancelled, count.format),
          change: null,
        },
      ],
    })
  }

  if (posthog) {
    groups.push({
      tool: 'posthog',
      tiles: eventNames.map((name, i) => {
        const result = eventCounts[i]?.data
        return {
          id: eventTileId(name),
          label: eventLabel(name),
          look: 'stat' as const,
          value: show(result?.value, count.format),
          change: changeOf(result?.value, result?.previous),
        }
      }),
    })
  }

  if (google) {
    const adReturn = (c: { spend: number | null; revenue: number | null }) =>
      c.spend ? (c.revenue ?? 0) / c.spend : 0
    groups.push({
      tool: 'google_analytics',
      tiles: [
        {
          id: 'best-ad',
          label: 'Best ad',
          look: 'card',
          items: (campaigns?.campaigns ?? [])
            .filter(c => c.spend && c.revenue !== null)
            .sort((a, b) => adReturn(b) - adReturn(a))
            .slice(0, 5)
            .map(c => ({ value: `${adReturn(c).toFixed(1)}x back`, name: c.name })),
        },
        {
          id: 'ad-spend',
          label: 'Spent on ads',
          look: 'number',
          value: show(campaigns?.totals.spend, n => money(n, campaigns?.spendCurrency)),
          change: null,
        },
      ],
    })
  }

  if (calendly) {
    const time = new Intl.DateTimeFormat('en-US', {
      weekday: 'short',
      hour: 'numeric',
      minute: '2-digit',
      timeZone: tz ?? undefined,
    })
    groups.push({
      tool: 'calendly',
      tiles: [
        {
          id: 'next-call',
          label: 'Next call',
          look: 'card',
          items: (meetings?.meetings ?? [])
            .filter(m => Date.parse(m.endTime) > Date.now())
            .slice(0, 5)
            .map(m => {
              const name = m.invitees[0]?.name ?? m.name
              return {
                value: time.format(Date.parse(m.startTime)),
                name,
                icon: <Initial name={name} />,
              }
            }),
        },
      ],
    })
  }

  if (sentry) {
    const total = errors?.issues.length
    groups.push({
      tool: 'sentry',
      tiles: [
        {
          id: 'errors',
          label: 'Errors',
          look: 'stat',
          // Sentry is asked for its first 25.
          value: show(total, n => (n >= 25 ? '25+' : count.format(n))),
          change: null,
        },
      ],
    })
  }

  const explained = withHints(groups)
  const byId = new Map(explained.flatMap(g => g.tiles.map(t => [t.id, t] as const)))
  return {
    groups: explained,
    tiles: ids === 'all' ? [...byId.values()] : ids.flatMap(id => byId.get(id) ?? []),
  }
}

/** The ids to show: the project's own pick, or a good start. */
export const keyTileIds = (picked: readonly string[] | null | undefined): readonly string[] =>
  picked ?? DEFAULT_TILES
