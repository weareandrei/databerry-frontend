'use client'

/**
 * Google searches — what people typed into Google before landing on the
 * project's site, from Google Search Console (read through the project's
 * Google Analytics connection). Its own card on the project page.
 *
 * Every state other than "here are the searches" explains its fix, since
 * each one is a different thing to do (connect Google, reconnect it, add
 * the site to Search Console).
 */

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { MagnifyingGlass, Warning } from '@phosphor-icons/react'
import type { SearchQueryRow, TopSearchesResponse } from '@/lib/api'
import { useTopSearches } from '@/lib/queries/searchConsole'
import { reconnectConnection } from '@/app/hub/(components)/connections/reconnectConnection'
import { ViewWrapper } from '@/app/hub/(components)/views/ViewWrapper'
import { SkeletonRows } from '@/app/hub/(components)/widgets/(components)/WidgetSkeleton'
import {
  AnalyticsNotice,
  type AnalyticsNoticeContent,
} from '@/app/hub/(components)/widgets/overview/AnalyticsNotice'

const COLLAPSED_ROWS = 8

export function SearchesWidget({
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

  return (
    <ViewWrapper id="project-searches">
      <section className="rounded-2xl border border-stroke bg-white p-5 shadow-card">
        <header className="mb-4 flex items-baseline justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-foreground">Google searches</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              What people searched before landing on your site
            </p>
          </div>
          {data?.status === 'ok' && (
            <span className="shrink-0 text-[11px] text-subtle">Search Console</span>
          )}
        </header>

        {isPending ? (
          <SkeletonRows count={4} rowClassName="h-9" />
        ) : error ? (
          <AnalyticsNotice
            variant="plain"
            className="py-6"
            content={{
              tone: 'problem',
              icon: Warning,
              title: 'Couldn’t load searches',
              detail: error instanceof Error ? error.message : 'Try again in a moment.',
              action: null,
            }}
          />
        ) : notice ? (
          <AnalyticsNotice variant="plain" className="py-6" content={notice} />
        ) : (
          <SearchList rows={data?.rows ?? []} />
        )}
      </section>
    </ViewWrapper>
  )
}

function SearchList({ rows }: { rows: SearchQueryRow[] }) {
  const [expanded, setExpanded] = useState(false)

  if (rows.length === 0) {
    return (
      <p className="py-6 text-center text-xs text-subtle">
        No Google searches led here in this period.
      </p>
    )
  }

  const shown = expanded ? rows : rows.slice(0, COLLAPSED_ROWS)
  return (
    <div>
      <div className="flex items-center gap-3 px-3 pb-1.5 text-[11px] text-subtle">
        <span className="flex-1">Search</span>
        <span className="w-14 text-right">Clicks</span>
        <span className="w-16 text-right">Shown</span>
      </div>
      <ul className="space-y-1">
        {shown.map(row => (
          <li
            key={row.query}
            title={`${Math.round(row.ctr * 100)}% clicked · average position ${row.position.toFixed(1)}`}
            className="flex items-center gap-3 rounded-lg bg-surface px-3 py-2"
          >
            <MagnifyingGlass size={13} weight="bold" className="shrink-0 text-subtle" />
            <span className="min-w-0 flex-1 truncate text-sm text-foreground">{row.query}</span>
            <span className="w-14 shrink-0 text-right text-sm font-medium tabular-nums text-foreground">
              {row.clicks.toLocaleString()}
            </span>
            <span className="w-16 shrink-0 text-right text-xs tabular-nums text-subtle">
              {row.impressions.toLocaleString()}
            </span>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex items-center justify-between gap-3">
        <p className="text-[11px] text-subtle">The last 2–3 days are still filling in.</p>
        {rows.length > COLLAPSED_ROWS && (
          <button
            type="button"
            onClick={() => setExpanded(v => !v)}
            className="shrink-0 cursor-pointer text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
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
        title: 'Connect Google Analytics',
        detail: 'Search terms come from Search Console, through your Google connection.',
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
        detail: 'Analytics keeps working. Google just needs you to approve reading search terms too.',
        action: { label: busy ? 'Opening Google…' : 'Allow access', busy, run: reconnect },
      }
    case 'needs_reauth':
      return {
        tone: 'problem',
        title: 'Google needs reconnecting',
        detail: 'Google stopped accepting Databerry’s access.',
        action: { label: busy ? 'Opening…' : 'Reconnect Google', busy, run: reconnect },
      }
    case 'no_site':
      return {
        tone: 'setup',
        icon: MagnifyingGlass,
        title: `${data.websiteHost ?? 'This site'} isn’t in Search Console`,
        detail: data.websiteHost
          ? 'Add and verify it with the same Google account.'
          : 'Add this project’s website in its settings first.',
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
        detail: 'Databerry’s Google app needs the Search Console API enabled.',
        action: null,
      }
  }
}
