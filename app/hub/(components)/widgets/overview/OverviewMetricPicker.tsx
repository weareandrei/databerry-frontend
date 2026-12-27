'use client'

/** Picks what an overview graph draws as its bars (primary) or its line (secondary). */

import { useState } from 'react'
import type { PosthogEventDefinition } from '@/lib/api'
import type { ConnectionMetricRef, OverviewChartMetrics } from '@/types/widget'
import { PosthogEventPickerDialog } from '../(components)/PosthogEventPickerDialog'
import { MetricDropdown } from './MetricDropdown'
import { PRIMARY_OPTIONS, SECONDARY_OPTIONS } from './overviewChartMetrics'
import { BarMark, LineMark } from './TwoToneChart'

export function OverviewMetricPicker({
  axis,
  metrics,
  onChange,
  projectId,
  quiet,
  connectionsOverride,
  posthogEventsOverride,
}: {
  axis: 'primary' | 'secondary'
  metrics: OverviewChartMetrics
  onChange: (next: OverviewChartMetrics) => void
  projectId: string
  /** A plain label instead of a pill. */
  quiet?: boolean
  /** The demo has no account to read connections and events from. */
  connectionsOverride?: { id: string; type: string; projectId: string | null }[] | null
  posthogEventsOverride?: PosthogEventDefinition[]
}) {
  /** A PostHog metric needs an event first: the connection to pick it from. */
  const [eventsFrom, setEventsFrom] = useState<string | null>(null)

  const refKey = axis === 'primary' ? 'primaryConnectionMetric' : 'secondaryConnectionMetric'
  const connectionMetric = metrics[refKey]
  const pickConnection = (ref: ConnectionMetricRef) => onChange({ ...metrics, [refKey]: ref })

  const shared = {
    connectionMetric,
    onPickConnection: pickConnection,
    onRequestPosthogEvent: ({ connectionId }: { connectionId: string }) =>
      setEventsFrom(connectionId),
    projectId,
    connectionsOverride,
    quiet,
  }

  return (
    <>
      {/* A ready-made metric replaces the one picked from a connection. */}
      {axis === 'primary' ? (
        <MetricDropdown
          {...shared}
          mark={<BarMark />}
          value={metrics.primaryMetric}
          options={PRIMARY_OPTIONS}
          onChange={primaryMetric =>
            onChange({ ...metrics, primaryMetric, primaryConnectionMetric: undefined })
          }
        />
      ) : (
        <MetricDropdown
          {...shared}
          mark={<LineMark />}
          value={metrics.secondaryMetric}
          options={SECONDARY_OPTIONS}
          emptyLabel={quiet ? 'Add a line' : undefined}
          onChange={secondaryMetric =>
            onChange({ ...metrics, secondaryMetric, secondaryConnectionMetric: undefined })
          }
        />
      )}

      {eventsFrom && (
        <PosthogEventPickerDialog
          open
          onOpenChange={open => {
            if (!open) setEventsFrom(null)
          }}
          connectionId={eventsFrom}
          initialEventName={
            connectionMetric?.connectionType === 'posthog'
              ? (connectionMetric.eventName ?? null)
              : null
          }
          eventsOverride={posthogEventsOverride}
          onConfirm={eventName => {
            pickConnection({
              connectionId: eventsFrom,
              connectionType: 'posthog',
              viewType: 'daily_counter',
              eventName,
            })
            setEventsFrom(null)
          }}
        />
      )}
    </>
  )
}
