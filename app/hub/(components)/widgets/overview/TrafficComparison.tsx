'use client'

/** Where visitors come from: by source, by country, or by the pages they open. */

import { useState } from 'react'
import { useHubPanel } from '@/hooks/useHubPanel'
import { Warning } from '@phosphor-icons/react'
import { SOURCE_STYLE } from '@/constants/trafficSources'
import { CountryFlag } from '@/components/CountryFlag'
import type { OverviewRange } from '@/lib/queries/overview'
import type { Widget } from '@/types/widget'
import { TextTabs } from '../../layout/TextTabs'
import { ComparisonCard, type ComparisonItem } from '../(components)/ComparisonCard'
import { ProviderLinkItems } from '../(components)/ProviderLinkItems'
import { SourceIcon } from '../(components)/SourceIcon'
import { WidgetTileMenu } from '../(components)/WidgetTileMenu'
import { useTrafficBreakdown, type TrafficTab } from '../data/useTrafficBreakdown'
import { AnalyticsNotice, useIssueNotice, useNoAnalyticsNotice } from './AnalyticsNotice'
import { overviewProviderIssue } from './OverviewProviderIssue'

const TABS = [
  { id: 'sources', label: 'Sources' },
  { id: 'countries', label: 'Countries' },
  { id: 'pages', label: 'Pages' },
] as const

export function TrafficComparison({
  range,
  view,
  onPin,
  onUntrack,
}: {
  range: OverviewRange
  /** The saved view behind it, when it can be pinned or removed. */
  view?: Widget
  onPin?: (id: string) => void
  onUntrack?: (id: string) => void
}) {
  const [tab, setTab] = useState<TrafficTab>('sources')
  const panel = useHubPanel()
  const { sources, countries, pages } = useTrafficBreakdown(range, tab)
  const query = { sources, countries, pages }[tab]
  const { data } = query
  const refresh = () => void query.refetch()

  const items: ComparisonItem[] =
    tab === 'sources'
      ? (sources.data?.rows ?? []).map(s => ({
          id: s.source,
          label: s.label,
          value: s.visitors,
          icon: (
            <SourceIcon
              sourceKey={s.source}
              label={s.label}
              logo={SOURCE_STYLE[s.source]?.logo}
              size={20}
            />
          ),
          vague: s.source === 'direct',
        }))
      : tab === 'countries'
        ? (countries.data?.rows ?? []).map(c => ({
            id: c.countryCode,
            label: c.countryName || c.countryCode,
            value: c.visitors,
            icon: <CountryFlag code={c.countryCode} name={c.countryName} />,
          }))
        : (pages.data?.rows ?? []).map(p => ({ id: p.path, label: p.path, value: p.pageviews }))

  const noAnalytics = useNoAnalyticsNotice(() =>
    panel.open({ kind: 'traffic-source', projectId: range.projectId }),
  )
  const issue = useIssueNotice(overviewProviderIssue(data, data?.provider), refresh)
  const notice = query.isError
    ? {
        tone: 'problem' as const,
        icon: Warning,
        title: 'Couldn’t load this',
        detail: 'Try again in a moment.',
        action: { label: 'Retry', busy: query.isFetching, run: refresh },
      }
    : (issue ?? (data && data.provider === null && !data.providerConnectionId ? noAnalytics : null))

  return (
    <>
      <ComparisonCard
        items={items}
        total={items.reduce((n, i) => n + i.value, 0)}
        loading={query.isPending}
        notice={
          notice && <AnalyticsNotice variant="plain" compact className="py-4" content={notice} />
        }
        header={<TextTabs label="Compare by" tabs={TABS} active={tab} onSelect={setTab} />}
        actions={
          <WidgetTileMenu
            connectionType="traffic"
            viewId={view?.id ?? 'traffic-comparison'}
            onRefresh={refresh}
            refreshing={query.isFetching}
            onPin={view && onPin ? () => onPin(view.id) : undefined}
            isPinned={view?.isPinned}
            onUntrack={onUntrack}
            extraMenuItems={
              data?.providerConnectionId && (
                <ProviderLinkItems targets={[{ connectionId: data.providerConnectionId, type: 'traffic_sources' }]} />
              )
            }
          />
        }
      />
    </>
  )
}
