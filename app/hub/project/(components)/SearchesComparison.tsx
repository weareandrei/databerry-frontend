'use client'

/**
 * Google searches — the searches the project's site SHOWED UP for in
 * Google, clicked or not, from Google Search Console (read through the
 * project's Google Analytics connection).
 *
 * Meant to be checkable: it shows Google's own totals and links to the same
 * report. The site, the dates and what's missing from the list sit behind the
 * "i", for whoever wonders why the rows don't add up.
 *
 * Every state other than "here are the searches" explains its fix, since
 * each one is a different thing to do (connect Google, reconnect it, add
 * the site to Search Console).
 */

import { useState } from 'react'
import Image from 'next/image'
import { MagnifyingGlass, Warning } from '@phosphor-icons/react'
import { formatIsoDateRange } from '@/utils/dateHelpers'
import type { TopSearchesResponse } from '@/lib/api'
import type { OverviewRange } from '@/lib/queries/overview'
import { useTopSearches } from '@/lib/queries/searchConsole'
import { reconnectConnection } from '@/app/hub/(components)/connections/reconnectConnection'
import { ComparisonCard } from '@/app/hub/(components)/widgets/(components)/ComparisonCard'
import { WidgetTileMenu } from '@/app/hub/(components)/widgets/(components)/WidgetTileMenu'
import { ProviderLinkItem } from '@/app/hub/(components)/widgets/(components)/ProviderLinkItems'
import { InfoHint } from '@/components/ui/info-hint'
import { useDashboard } from '@/contexts/DashboardContext'
import { useHubPanel } from '@/hooks/useHubPanel'
import { EditProjectDialog } from './EditProjectDialog'
import {
  AnalyticsNotice,
  type AnalyticsNoticeContent,
} from '@/app/hub/(components)/widgets/overview/AnalyticsNotice'

export function SearchesComparison({ range }: { range: OverviewRange }) {
  const { projectId, dateFrom, dateTo } = range
  const query = useTopSearches(projectId, dateFrom, dateTo)
  const { data } = query
  const { projects } = useDashboard()
  const project = projects.projects.find(p => p.id === projectId) ?? null
  const [editing, setEditing] = useState(false)
  const notice = useSearchesNotice(projectId, data, () => setEditing(true))
  const { from, to } = coveredRange(dateFrom, dateTo)
  const siteUrl = data?.status === 'ok' ? data.siteUrl : null
  const { rows = [], totals = null } = data ?? {}
  const refresh = () => void query.refetch()

  const items = rows.map(r => ({
    id: r.query,
    label: r.query,
    value: r.impressions,
    detail: r.clicks > 0 ? `${count(r.clicks)} ${r.clicks === 1 ? 'click' : 'clicks'}` : undefined,
  }))

  const problem: AnalyticsNoticeContent | null = query.isError
    ? {
        tone: 'problem',
        icon: Warning,
        title: 'Couldn’t load searches',
        detail: 'Try again in a moment.',
        action: { label: 'Retry', busy: query.isFetching, run: refresh },
      }
    : notice

  return (
    <>
    {project && (
      // The searches are found by the project's website: add it right here.
      <EditProjectDialog
        project={project}
        open={editing}
        onOpenChange={setEditing}
        onSave={async patch => {
          await projects.editProject(project.id, patch)
          void query.refetch()
        }}
      />
    )}
    <ComparisonCard
      items={items}
      // Google's own total also counts searches it won't name.
      total={totals?.impressions ?? 0}
      loading={query.isPending}
      notice={problem && <AnalyticsNotice variant="plain" className="py-4" content={problem} />}
      emptyText={
        totals?.impressions
          ? 'Each search was too rare for Google to name.'
          : 'Your site didn’t show up in Google searches in this period.'
      }
      header={
        <h2 className="flex items-center gap-2 text-sm font-medium text-foreground">
          <Image src="/logos/google.svg" alt="" width={16} height={16} className="shrink-0" />
          <span className="truncate">Google searches</span>
        </h2>
      }
      aside={
        totals && (
          <>
            Shown {count(totals.impressions)} times, {count(totals.clicks)} clicks
          </>
        )
      }
      actions={
        <div className="flex items-center gap-1">
          <InfoHint label="About these numbers">
            <p>
              Searches where{' '}
              {siteUrl ? siteLabel(siteUrl, data?.websiteHost ?? null) : 'your site'} showed up in
              Google, {formatIsoDateRange(from, to)}.
            </p>
            {data?.status === 'ok' && <SearchesFootnotes data={data} />}
          </InfoHint>
          <WidgetTileMenu
            connectionType="google_analytics"
            viewId="searches-comparison"
            onRefresh={refresh}
            refreshing={query.isFetching}
            extraMenuItems={
              siteUrl && (
                <ProviderLinkItem label="Check in Google" url={searchConsoleUrl(siteUrl, from, to)} />
              )
            }
          />
        </div>
      }
    />
    </>
  )
}

const count = (n: number) => n.toLocaleString('en-US')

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
  editProject: () => void,
): AnalyticsNoticeContent | null {
  const panel = useHubPanel()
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
          run: () => panel.open({ kind: 'connections', projectId, connect: 'google_analytics' }),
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
      // Without a website there's nothing to look up: one of the account's
      // Search Console sites has to be picked by its address.
      if (!data.websiteHost) {
        return {
          tone: 'setup',
          icon: MagnifyingGlass,
          title: 'Add this project’s website',
          detail: 'Google searches are found by its address.',
          action: { label: 'Add website', busy: false, run: editProject },
        }
      }
      return {
        tone: 'setup',
        icon: MagnifyingGlass,
        title: `${data.websiteHost} isn’t in Search Console`,
        detail: 'Add and verify it with the same Google account.',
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
