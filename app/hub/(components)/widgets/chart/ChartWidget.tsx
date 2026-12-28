'use client'

import { useState } from 'react'
import { SimpleChart } from '@/components/charts'
import {
  FALLBACK_INTEGRATION_BAR,
  INTEGRATION_BAR_COLORS,
} from '@/components/charts/integrationColors'
import type { ChartPoint } from '@/components/charts/types'
import { SkeletonBlock } from '../(components)/WidgetSkeleton'
import { BaseWidget } from '../(components)/BaseWidget'
import { WidgetBody } from '../(components)/WidgetBody'
import { WidgetTileHeader } from '../(components)/WidgetTileHeader'
import { FetchErrorBadge } from '../(components)/FetchErrorBadge'
import { ReassignConnectionDialog } from '../(components)/ReassignConnectionDialog'
import { ReattachConnectionButton } from '../(components)/ReattachConnectionButton'
import type { Widget } from '@/types/widget'
import { formatChartValue, formatChartAxisTick, isMoneyViewType } from '@/utils/formatters'
import { CONNECTION_DISPLAY_NAMES } from '@/constants/connectionLabels'
import { ConnectionMissingError } from '@/lib/api'
import type { ViewResourceError } from '@/lib/hooks/useViewResource'

export type { ChartPoint }

/**
 * The top of the y axis, snug above the tallest bar, so its four steps are
 * round numbers. Counts step by whole numbers, so no tick label repeats.
 */
function axisMax(dataMax: number, money: boolean): number {
  if (!dataMax || dataMax <= 0) return money ? 400 : 4
  const rawStep = (dataMax * 1.05) / 4
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep)))
  const factors =
    money || magnitude >= 10 ? [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10] : [1, 2, 3, 4, 5, 6, 8, 10]
  const factor = factors.find(f => f * magnitude >= rawStep) ?? 10
  const step = money ? factor * magnitude : Math.max(1, Math.round(factor * magnitude))
  return step * 4
}

const VIEW_TITLES: Record<string, string> = {
  stripe_gross_today: "Today's Gross Volume",
  stripe_gross_week: 'This Week Gross Volume',
}

interface ChartWidgetProps {
  view: Widget
  onUntrack?: (id: string) => void
  points: ChartPoint[]
  loading: boolean
  error: ViewResourceError | null
  total: number | null
  historical?: boolean
  projectName?: string
  onRefresh?: () => void
  refreshing?: boolean
  onPin?: () => void
  isPinned?: boolean
  onConnectionAssigned?: (updated: Widget) => void
  chromeless?: boolean
  dense?: boolean
}

export function ChartWidget({
  view,
  onUntrack,
  points,
  loading,
  error,
  total,
  projectName,
  onRefresh,
  refreshing,
  onPin,
  isPinned,
  onConnectionAssigned,
  chromeless = false,
  dense = false,
}: ChartWidgetProps) {
  const [reassignOpen, setReassignOpen] = useState(false)
  const isDisconnected = !view.connectionId
  const isConnectionMissing = error instanceof ConnectionMissingError
  const needsReattach = isDisconnected || isConnectionMissing
  const title = VIEW_TITLES[view.type] ?? view.name
  const barColor = INTEGRATION_BAR_COLORS[view.connectionType] ?? FALLBACK_INTEGRATION_BAR
  const connectionLabel =
    CONNECTION_DISPLAY_NAMES[view.connectionType] ?? view.connectionType

  const categories = points.map(p => p.label)
  const values = points.map(p => p.value)

  return (
    <>
      <BaseWidget
        className={`col-span-2 ${dense ? 'row-span-3' : 'row-span-2'}`}
        variant={chromeless ? 'borderless' : 'default'}
        header={
          <WidgetTileHeader
            name={title}
            connectionType={view.connectionType}
            connectionLabel={connectionLabel}
            isDisconnected={isDisconnected}
            isConnectionMissing={isConnectionMissing}
            onReconnect={() => setReassignOpen(true)}
            onUntrack={onUntrack}
            viewId={view.id}
            projectName={projectName}
            onRefresh={onRefresh}
            refreshing={refreshing}
            onPin={onPin}
            isPinned={isPinned}
            dense={dense}
            view={view}
            onUpdated={onConnectionAssigned}
          />
        }
        body={
          <WidgetBody className="mt-2 justify-start pb-0">
            <div className="shrink-0">
              {loading ? (
                <SkeletonBlock className="h-7 w-24" />
              ) : needsReattach ? (
                <ReattachConnectionButton onClick={() => setReassignOpen(true)} />
              ) : error ? (
                <FetchErrorBadge message="Couldn't load value" />
              ) : (
                <p className="text-2xl font-semibold tabular-nums leading-none">
                  {total != null ? formatChartValue(total, view.type) : '—'}
                </p>
              )}
            </div>

            <div className="mt-2 min-h-0 flex-1 pb-4">
              {loading && <SkeletonBlock className="h-full w-full" />}
              {!loading && error && (
                <div className="h-full flex items-center justify-center text-xs text-muted-foreground">
                  Could not load chart data
                </div>
              )}
              {!loading && !error && points.length === 0 && (
                <div className="h-full flex items-center justify-center">
                  <p className="text-xs text-muted-foreground">
                    No data in this date range.
                  </p>
                </div>
              )}
              {!loading && !error && points.length > 0 && (
                <SimpleChart
                  type="bar"
                  categories={categories}
                  data={values}
                  color={barColor.base}
                  yAxisTickFormatter={v => formatChartAxisTick(v, view.type)}
                  yAxisMax={dataMax => axisMax(dataMax, isMoneyViewType(view.type))}
                />
              )}
            </div>
          </WidgetBody>
        }
      />

      <ReassignConnectionDialog
        view={view}
        open={reassignOpen}
        onOpenChange={setReassignOpen}
        onAssigned={onConnectionAssigned}
      />
    </>
  )
}
