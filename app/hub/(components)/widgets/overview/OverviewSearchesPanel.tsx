'use client'

/**
 * Searches tab — what people typed into Google before landing on the
 * project's site, from Google Search Console (read through the project's
 * Google Analytics connection). Fetches for itself: the tab is only
 * mounted while it's open, so nothing is requested until then.
 *
 * Every state other than "here are the searches" explains its fix, since
 * each one is a different thing the user has to do (connect Google,
 * reconnect it, add the site to Search Console).
 */

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { MagnifyingGlass, Warning } from '@phosphor-icons/react'
import type { SearchQueryRow, TopSearchesResponse } from '@/lib/api'
import { useTopSearches } from '@/lib/queries/searchConsole'
import { reconnectConnection } from '@/app/hub/(components)/connections/reconnectConnection'
import { SkeletonRows } from '../(components)/WidgetSkeleton'
import { AnalyticsNotice, GhostRows, type AnalyticsNoticeContent } from './AnalyticsNotice'

const COLLAPSED_ROWS = 10

export function OverviewSearchesPanel({
  projectId,
  dateFrom,
  dateTo,
}: {
  projectId: string
  dateFrom: string
  dateTo: string
}) {
  const { data, isPending, error } = useTopSearches(projectId, dateFrom, dateTo)
  const notice = useSearchesNotice(projectId, data)

  if (isPending) return <SkeletonRows count={5} rowClassName="h-9" />
  if (error) {
    return (
      <div className="flex flex-col items-center justify-center gap-1.5 py-6 text-center">
        <Warning size={18} weight="bold" className="text-amber-500" />
        <p className="text-xs text-subtle">
          {error instanceof Error ? error.message : 'Couldn’t load searches.'}
        </p>
      </div>
    )
  }
  if (notice) {
    return (
      <div className="relative pt-1">
        <GhostRows />
        <AnalyticsNotice content={notice} />
      </div>
    )
  }
  return <SearchList rows={data?.rows ?? []} />
}

function SearchList({ rows }: { rows: SearchQueryRow[] }) {
  const [expanded, setExpanded] = useState(false)

  if (rows.length === 0) {
    return (
      <p className="px-1 py-6 text-center text-xs text-subtle">
        No Google searches led here in this period.
      </p>
    )
  }

  const shown = expanded ? rows : rows.slice(0, COLLAPSED_ROWS)
  return (
    <div>
      <div className="flex items-center gap-3 px-3 pb-1.5 text-[10px] font-medium uppercase tracking-wide text-subtle">
        <span className="flex-1">Search</span>
        <span className="w-12 text-right">Clicks</span>
        <span className="w-14 text-right">Shown</span>
      </div>
      <ul className="space-y-1">
        {shown.map(row => (
          <li
            key={row.query}
            title={`${row.impressions.toLocaleString()} times in results · ${Math.round(row.ctr * 100)}% clicked · average position ${row.position.toFixed(1)}`}
            className="flex items-center gap-3 rounded-md bg-surface px-3 py-2"
          >
            <MagnifyingGlass size={13} weight="bold" className="shrink-0 text-subtle" />
            <span className="min-w-0 flex-1 truncate text-sm text-foreground">{row.query}</span>
            <span className="w-12 shrink-0 text-right text-sm font-medium tabular-nums text-foreground">
              {row.clicks.toLocaleString()}
            </span>
            <span className="w-14 shrink-0 text-right text-xs tabular-nums text-subtle">
              {row.impressions.toLocaleString()}
            </span>
          </li>
        ))}
      </ul>
      <div className="mt-2 flex items-center justify-between gap-3 px-1">
        <p className="text-[11px] text-subtle">From Google Search Console · last 2–3 days still filling in</p>
        {rows.length > COLLAPSED_ROWS && (
          <button
            type="button"
            onClick={() => setExpanded(v => !v)}
            className="shrink-0 cursor-pointer text-[11px] font-medium text-muted-foreground hover:text-foreground"
          >
            {expanded ? 'Show fewer' : `Show all ${rows.length}`}
          </button>
        )}
      </div>
    </div>
  )
}

/** The fix for every non-`ok` state; `null` when there's a list to show. */
function useSearchesNotice(
  projectId: string,
  data: TopSearchesResponse | undefined,
): AnalyticsNoticeContent | null {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  if (!data || data.status === 'ok') return null

  const reconnect = () => {
    if (!data.connectionId) return
    setBusy(true)
    void reconnectConnection({ id: data.connectionId, type: 'google_analytics' }).finally(() =>
      setBusy(false),
    )
  }

  switch (data.status) {
    case 'no_google':
      return {
        tone: 'setup',
        icon: MagnifyingGlass,
        title: 'Connect Google to see searches',
        detail: 'Search terms come from Google Search Console, through your Google Analytics connection.',
        action: {
          label: 'Open connections',
          busy: false,
          run: () => router.push(`/hub/project/${projectId}/connections`),
        },
      }
    case 'needs_permission':
      return {
        tone: 'setup',
        icon: MagnifyingGlass,
        title: 'Allow Search Console access',
        detail: 'Reconnect Google once so Databerry can read what people searched.',
        action: { label: busy ? 'Opening…' : 'Reconnect Google', busy, run: reconnect },
      }
    case 'needs_reauth':
      return {
        tone: 'problem',
        title: 'Google needs reconnecting',
        detail: 'Google stopped accepting Databerry’s access. Reconnect to keep searches and traffic coming in.',
        action: { label: busy ? 'Opening…' : 'Reconnect Google', busy, run: reconnect },
      }
    case 'no_site':
      return {
        tone: 'setup',
        icon: MagnifyingGlass,
        title: `${data.websiteHost ?? 'This site'} isn’t in Search Console`,
        detail: data.websiteHost
          ? 'Add and verify it in Google Search Console with the same Google account, then come back.'
          : 'Add this project’s website in its settings, and make sure it’s verified in Search Console.',
        action: {
          label: 'Open Search Console',
          busy: false,
          run: () => window.open('https://search.google.com/search-console', '_blank', 'noopener'),
        },
      }
    case 'api_disabled':
      return {
        tone: 'problem',
        title: 'Search Console isn’t switched on yet',
        detail: 'Databerry’s Google app needs the Search Console API enabled. Try again later.',
        action: null,
      }
  }
}
