/**
 * Project overview: visitors + revenue for the period, the trend, and
 * where visitors came from — the same data (and hooks) as the web
 * overview widget.
 */
import { useState } from 'react'
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { useSelector } from 'react-redux'
import type { RootState } from '@/store'
import { useOverviewChartData } from '@/app/hub/(components)/widgets/data/useOverviewChartData'
import { useOverviewSourcesData } from '@/app/hub/(components)/widgets/data/useOverviewSourcesData'
import { Card, Notice, PeriodBar, SectionTitle } from '@/ui/components'
import { BarChart } from '@/project/BarChart'
import { color, radius, space, type } from '@/ui/theme'

const money = (n: number) =>
  `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

export default function OverviewScreen() {
  const { projectId } = useLocalSearchParams<{ projectId: string }>()
  const dateFrom = useSelector((s: RootState) => s.ui.globalDateFrom)
  const dateTo = useSelector((s: RootState) => s.ui.globalDateTo)
  const mode = useSelector((s: RootState) => s.ui.globalDateMode)

  const chart = useOverviewChartData(projectId, {
    dateFrom,
    dateTo,
    mode,
    primaryMetric: 'visitors',
    secondaryMetric: 'revenue',
  })
  const sources = useOverviewSourcesData(projectId, { tab: 'sources', dateFrom, dateTo })

  const [refreshing, setRefreshing] = useState(false)
  const refresh = async () => {
    setRefreshing(true)
    chart.refresh()
    sources.refreshSources()
    setTimeout(() => setRefreshing(false), 600)
  }

  const data = chart.chart
  const noAnalytics = !!data?.primaryUnavailable && !data.providerConnectionId
  const sourceRows = sources.sources.data ?? []

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
    >
      <PeriodBar />

      <View style={styles.kpis}>
        <Kpi
          label="Visitors"
          value={data && !noAnalytics ? data.totalPrimary.toLocaleString() : '—'}
          loading={chart.loading && !data}
        />
        <Kpi
          label="Revenue"
          value={data?.totalSecondary != null && !data.secondaryUnavailable ? money(data.totalSecondary) : '—'}
          loading={chart.loading && !data}
        />
      </View>

      <Card>
        <SectionTitle>Visitors</SectionTitle>
        {chart.error ? (
          <Notice tone="problem" icon="exclamationmark.triangle" title="Couldn’t load the chart" detail={chart.error} />
        ) : noAnalytics ? (
          <Notice
            icon="chart.bar.xaxis"
            title="No analytics connected"
            detail="Connect PostHog or Google Analytics to this project on databerry.app to see visitors here."
          />
        ) : (
          <BarChart
            buckets={data?.buckets ?? []}
            loading={chart.loading && !data}
          />
        )}
      </Card>

      {!noAnalytics && (
        <Card>
          <SectionTitle>Top sources</SectionTitle>
          {sources.sources.loading && sourceRows.length === 0 ? (
            <SkeletonRows />
          ) : sourceRows.length === 0 ? (
            <Text style={styles.empty}>No visits in this period.</Text>
          ) : (
            <View style={{ gap: space.md }}>
              {sourceRows.slice(0, 8).map(s => (
                <View key={s.source} style={{ gap: 6 }}>
                  <View style={styles.sourceLine}>
                    <Text style={styles.sourceLabel} numberOfLines={1}>
                      {s.label}
                    </Text>
                    <Text style={styles.sourceValue}>{s.visitors.toLocaleString()}</Text>
                  </View>
                  <View style={styles.track}>
                    <View
                      style={[
                        styles.fill,
                        { width: `${Math.max(2, Math.round(s.share * 100))}%`, backgroundColor: s.color || color.primary },
                      ]}
                    />
                  </View>
                </View>
              ))}
            </View>
          )}
        </Card>
      )}
    </ScrollView>
  )
}

function Kpi({ label, value, loading }: { label: string; value: string; loading: boolean }) {
  return (
    <Card style={styles.kpi}>
      <Text style={styles.kpiLabel}>{label}</Text>
      {loading ? (
        <View style={styles.kpiSkeleton} />
      ) : (
        <Text style={styles.kpiValue} numberOfLines={1} adjustsFontSizeToFit>
          {value}
        </Text>
      )}
    </Card>
  )
}

function SkeletonRows() {
  return (
    <View style={{ gap: space.md }}>
      {[0.8, 0.55, 0.35].map(w => (
        <View key={w} style={[styles.skeletonLine, { width: `${w * 100}%` }]} />
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  content: { padding: space.lg, gap: space.md, paddingBottom: 120 },
  kpis: { flexDirection: 'row', gap: space.md },
  kpi: { flex: 1, gap: space.xs },
  kpiLabel: { ...type.caption, color: color.muted },
  kpiValue: { ...type.largeNumber, fontSize: 28, color: color.foreground },
  kpiSkeleton: { height: 30, width: '60%', borderRadius: 6, backgroundColor: color.surface },
  empty: { ...type.caption, color: color.muted },
  sourceLine: { flexDirection: 'row', justifyContent: 'space-between', gap: space.md },
  sourceLabel: { ...type.body, flex: 1, color: color.foreground },
  sourceValue: { ...type.body, color: color.foreground, fontVariant: ['tabular-nums'] },
  track: { height: 6, borderRadius: radius.pill, backgroundColor: color.surface, overflow: 'hidden' },
  fill: { height: 6, borderRadius: radius.pill },
  skeletonLine: { height: 12, borderRadius: 6, backgroundColor: color.surface },
})
