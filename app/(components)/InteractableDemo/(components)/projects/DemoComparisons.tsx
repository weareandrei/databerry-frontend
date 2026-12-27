'use client'

/** The demo's comparison cards: traffic (sources / countries / pages) and Google searches. */

import { useMemo, useState } from 'react'
import Image from 'next/image'
import {
  ComparisonCard,
  type ComparisonItem,
} from '@/app/hub/(components)/widgets/(components)/ComparisonCard'
import { SourceIcon } from '@/app/hub/(components)/widgets/(components)/SourceIcon'
import { CountryFlag } from '@/components/CountryFlag'
import { SOURCE_STYLE } from '@/constants/trafficSources'
import { demoPages, demoSearches } from '../context/demoMarketing'
import { demoSources, demoTotal, scaleToVisitors } from '../context/demoOverviewChart'
import { useDemoContext } from '../context/DemoContext'
import { MOCK_OVERVIEW_COUNTRIES, MOCK_OVERVIEW_SOURCES } from '../demoMocks'
import { TextTabs } from '@/app/hub/(components)/layout/TextTabs'

const TABS = [
  { id: 'sources', label: 'Sources' },
  { id: 'countries', label: 'Countries' },
  { id: 'pages', label: 'Pages' },
] as const
type Tab = (typeof TABS)[number]['id']

const sum = (items: readonly ComparisonItem[]) => items.reduce((n, i) => n + i.value, 0)

export function DemoTrafficComparison({ projectId }: { projectId: string }) {
  const { globalDate, timeSeries } = useDemoContext()
  const [tab, setTab] = useState<Tab>('sources')

  const items = useMemo((): ComparisonItem[] => {
    if (tab === 'sources') {
      const sources =
        demoSources(projectId, globalDate, timeSeries) ?? MOCK_OVERVIEW_SOURCES[projectId] ?? []
      return sources.map(s => ({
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
    }
    if (tab === 'countries') {
      const visitors = demoTotal(projectId, globalDate, timeSeries, 'visitors')
      return scaleToVisitors(MOCK_OVERVIEW_COUNTRIES[projectId] ?? [], visitors).map(c => ({
        id: c.countryCode,
        label: c.countryName,
        value: c.visitors,
        icon: <CountryFlag code={c.countryCode} name={c.countryName} />,
      }))
    }
    return demoPages(demoTotal(projectId, globalDate, timeSeries, 'pageviews') ?? 0).map(p => ({
      id: p.path,
      label: p.path,
      value: p.pageviews,
    }))
  }, [tab, projectId, globalDate, timeSeries])

  return (
    <ComparisonCard
      items={items}
      total={sum(items)}
      header={
        <TextTabs label="Compare by" tabs={TABS} active={tab} onSelect={setTab} />
      }
    />
  )
}

export function DemoSearchesComparison() {
  const { globalDate } = useDemoContext()
  const { rows, totals } = useMemo(() => demoSearches(globalDate), [globalDate])
  const items = rows.map(r => ({
    id: r.query,
    label: r.query,
    value: r.impressions,
    detail: `${r.clicks.toLocaleString('en-US')} clicks`,
  }))

  return (
    <ComparisonCard
      items={items}
      total={sum(items)}
      header={
        <h3 className="flex items-center gap-2 text-sm font-medium text-foreground">
          <Image src="/logos/google.svg" alt="" width={16} height={16} className="shrink-0" />
          <span className="truncate">Google searches</span>
        </h3>
      }
      aside={
        totals && (
          <>
            Shown {totals.impressions.toLocaleString('en-US')} times,{' '}
            {totals.clicks.toLocaleString('en-US')} clicks
          </>
        )
      }
    />
  )
}
