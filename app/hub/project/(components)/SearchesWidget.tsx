'use client'

/**
 * Google searches — the searches the project's site SHOWED UP for in
 * Google, clicked or not, from Google Search Console (read through the
 * project's Google Analytics connection). Looks like the overview's Sources
 * list and sits beside the People table, about as wide as Sources.
 *
 * Meant to be checkable: it shows Google's own totals and links to the same
 * report. The site, the dates and what's missing from the list sit behind the
 * "i", for whoever wonders why the rows don't add up.
 *
 * Every state other than "here are the searches" explains its fix, since
 * each one is a different thing to do (connect Google, reconnect it, add
 * the site to Search Console).
 */

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowUpRight, MagnifyingGlass, Warning } from '@phosphor-icons/react'
import { formatIsoDateRange } from '@/utils/dateHelpers'
import type { SearchQueryRow, TopSearchesResponse } from '@/lib/api'
import { useTopSearches } from '@/lib/queries/searchConsole'
import { reconnectConnection } from '@/app/hub/(components)/connections/reconnectConnection'
import { ViewWrapper } from '@/app/hub/(components)/views/ViewWrapper'
import {
  BAR_MIN,
  BarListPager,
  computeBarCounts,
  MiniBars,
  useElementWidth,
} from '@/app/hub/(components)/widgets/(components)/BarList'
import { PALETTE as PAGE_PALETTE } from '@/app/hub/(components)/widgets/overview/OverviewPagesPanel'
import { InfoHint } from '@/components/ui/info-hint'
import { SkeletonRows } from '@/app/hub/(components)/widgets/(components)/WidgetSkeleton'
import {
  AnalyticsNotice,
  type AnalyticsNoticeContent,
} from '@/app/hub/(components)/widgets/overview/AnalyticsNotice'

export function SearchesWidget({
  projectId,
  dateFrom,
  dateTo,
}: {
  projectId: string
  dateFrom: string
  dateTo: string
}) {
  const { data, isPending, error, refetch } = useTopSearches(projectId, dateFrom, dateTo)
  const notice = useSearchesNotice(projectId, data)
  const { from, to } = coveredRange(dateFrom, dateTo)
  const siteUrl = data?.status === 'ok' ? data.siteUrl : null

  return (
    <ViewWrapper id="project-searches" className="min-w-0">
      <section className="h-full rounded-2xl border border-stroke bg-white p-5 shadow-card">
        <header className="mb-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              <h2 className="text-sm font-semibold text-foreground">Google searches</h2>
              <InfoHint label="About these numbers">
                <p>
                  Searches where{' '}
                  {siteUrl ? siteLabel(siteUrl, data?.websiteHost ?? null) : 'your site'} showed up
                  in Google, {formatIsoDateRange(from, to)}.
                </p>
                {data?.status === 'ok' && <SearchesFootnotes data={data} />}
              </InfoHint>
            </div>
            {siteUrl && (
              <a
                href={searchConsoleUrl(siteUrl, from, to)}
                target="_blank"
                title="Open the same report in Google Search Console"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                Check in Google
                <ArrowUpRight size={12} weight="bold" aria-hidden />
              </a>
            )}
          </div>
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
              action: { label: 'Retry', busy: false, run: () => void refetch() },
            }}
          />
        ) : notice ? (
          <AnalyticsNotice variant="plain" className="py-6" content={notice} />
        ) : (
          <SearchResults data={data} />
        )}
      </section>
    </ViewWrapper>
  )
}

function SearchResults({ data }: { data: TopSearchesResponse }) {
  const { rows, totals } = data
  const [listRef, listWidth] = useElementWidth<HTMLUListElement>()
  const barCounts = useMemo(
    () =>
      computeBarCounts(
        rows,
        Math.max(0, listWidth - RESERVED_FOR_LABEL_AND_COUNT),
        r => r.query,
        r => r.impressions,
      ),
    [rows, listWidth],
  )
  const [page, setPage] = useState(1)
  useEffect(() => setPage(1), [rows])

  if (rows.length === 0 && !totals?.impressions) {
    return (
      <p className="py-6 text-center text-xs text-muted-foreground">
        Your site didn’t show up in Google searches in this period.
      </p>
    )
  }

  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const start = (currentPage - 1) * PAGE_SIZE

  return (
    <div className="flex flex-col gap-2">
      {totals && (
        <p className="pb-1 text-sm text-muted-foreground">
          <Num>{totals.impressions.toLocaleString()}</Num> times shown ·{' '}
          <Num>{totals.clicks.toLocaleString()}</Num> {totals.clicks === 1 ? 'click' : 'clicks'}
        </p>
      )}

      {rows.length === 0 && (
        <p className="text-xs text-muted-foreground text-pretty">
          Each search was too rare for Google to name.
        </p>
      )}

      {rows.length > 0 && (
        <>
          <div className="flex justify-between px-3 text-xs text-muted-foreground" aria-hidden>
            <span>Search</span>
            <span>Times shown</span>
          </div>
          <ul ref={listRef} className="flex flex-col gap-1.5">
            {rows.slice(start, start + PAGE_SIZE).map((row, i) => (
              <SearchRow
                key={row.query}
                row={row}
                barCount={barCounts.get(row.query) ?? BAR_MIN}
                color={PAGE_PALETTE[(start + i) % PAGE_PALETTE.length]}
              />
            ))}
          </ul>
        </>
      )}

      {totalPages > 1 && (
        <BarListPager
          page={currentPage}
          totalPages={totalPages}
          onPrev={() => setPage(Math.max(1, currentPage - 1))}
          onNext={() => setPage(Math.min(totalPages, currentPage + 1))}
        />
      )}
    </div>
  )
}

/** Why the rows don't add up to the totals, and which days can still change. */
function SearchesFootnotes({ data }: { data: TopSearchesResponse }) {
  const { rows, totals, hidden, queryCount } = data
  return (
    <>
      {hidden && hidden.impressions > 0 && (
        <p>
          Not listed: {hidden.impressions.toLocaleString()} times shown
          {hidden.clicks > 0 &&
            ` and ${hidden.clicks.toLocaleString()} ${hidden.clicks === 1 ? 'click' : 'clicks'}`}
          , from searches too rare for Google to name.
        </p>
      )}
      {queryCount > rows.length && (
        <p>
          Top {rows.length} of {queryCount.toLocaleString()} searches.
        </p>
      )}
      {totals?.incompleteFrom && (
        <p>Google is still counting from {formatDay(totals.incompleteFrom)}.</p>
      )}
    </>
  )
}

/** Rows per page and label space — same as the overview's Sources list. */
const PAGE_SIZE = 10
const RESERVED_FOR_LABEL_AND_COUNT = 190

function SearchRow({
  row,
  barCount,
  color,
}: {
  row: SearchQueryRow
  barCount: number
  color: string
}) {
  const [isHovered, setIsHovered] = useState(false)
  const clicks = `${row.clicks.toLocaleString()} ${row.clicks === 1 ? 'click' : 'clicks'}`
  return (
    <li
      title={`${row.query}: shown ${row.impressions.toLocaleString()}×, ${clicks}, average position ${formatPosition(row.position)} (1 is the top)`}
      className="flex items-center gap-3 overflow-hidden rounded-md bg-surface px-3 py-2"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <span className="inline-flex size-5 shrink-0 items-center justify-center">
          <MagnifyingGlass size={16} className="text-foreground" aria-hidden />
        </span>
        <span className="min-w-0 truncate text-sm text-foreground">{row.query}</span>
        {row.clicks > 0 && (
          <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{clicks}</span>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <MiniBars count={barCount} color={color} active={isHovered} />
        <span className="min-w-[2ch] shrink-0 text-right text-sm font-medium tabular-nums text-foreground">
          {row.impressions.toLocaleString()}
        </span>
      </div>
    </li>
  )
}

function Num({ children }: { children: React.ReactNode }) {
  return <span className="font-semibold tabular-nums text-foreground">{children}</span>
}

/** Averages: one decimal near the top, where it matters, whole numbers after. */
function formatPosition(position: number): string {
  return position < 10 ? String(Math.round(position * 10) / 10) : String(Math.round(position))
}

function formatDay(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })
}

/** The period, cut at today: "Dec 1 – 31" on the 16th would promise too much. */
function coveredRange(dateFrom: string, dateTo: string): { from: string; to: string } {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
  const to = dateTo > today && dateFrom <= today ? today : dateTo
  return { from: dateFrom, to }
}

/**
 * Which site the numbers are for. A Search Console domain property covers
 * the whole domain, which matters when the project is only one subdomain.
 */
function siteLabel(siteUrl: string, websiteHost: string | null): string {
  if (!siteUrl.startsWith('sc-domain:'))
    return siteUrl.replace(/^https?:\/\//, '').replace(/\/$/, '')
  const domain = siteUrl.slice('sc-domain:'.length)
  const host = websiteHost?.replace(/^www\./, '')
  return host && host !== domain ? `${domain} and all its subdomains` : domain
}

/** The same report in Search Console, for anyone who wants to check. */
function searchConsoleUrl(siteUrl: string, from: string, to: string): string {
  const params = new URLSearchParams({
    resource_id: siteUrl,
    start_date: from.replaceAll('-', ''),
    end_date: to.replaceAll('-', ''),
  })
  return `https://search.google.com/search-console/performance/search-analytics?${params}`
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
        detail:
          'Analytics keeps working. Google just needs you to approve reading search terms too.',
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
