'use client'

/** One saved widget, drawn by the component its type needs. */

import { boardKind } from '@/constants/viewSizing'
import type { BucketSize } from '@/types/dates'
import type { Widget } from '@/types/widget'
import type { BoardItem } from '../(components)/WidgetBoard'
import { WidgetTileBoundary } from '../(components)/WidgetTileBoundary'
import { ProjectCampaignsWidget } from '../campaigns/ProjectCampaignsWidget'
import { OverviewChartWidgetConnected } from '../overview/OverviewChartWidgetConnected'
import { TrafficComparison } from '../overview/TrafficComparison'
import { ProjectUsersWidget } from '../users/ProjectUsersWidget'
import { WidePosthogWidgetRenderer, isWidePosthogView } from './WidePosthogWidgetRenderer'
import { WidgetRenderer } from './WidgetRenderer'

export interface WidgetTileProps {
  widget: Widget
  dateFrom: string
  dateTo: string
  bucketSize: BucketSize
  tz: string | null
  /** The dates aren't the current period. */
  isRange: boolean
  onUntrack?: (id: string) => void
  onPin?: (id: string) => void
  onConnectionAssigned?: (updated: Widget) => void
  /** No card around it: it sits straight on the page. */
  chromeless?: boolean
}

export function WidgetTile(props: WidgetTileProps) {
  const { widget, dateFrom, dateTo } = props
  return (
    <WidgetTileBoundary resetKeys={[widget.id, dateFrom, dateTo]}>
      <TileBody {...props} />
    </WidgetTileBoundary>
  )
}

function TileBody({
  widget,
  dateFrom,
  dateTo,
  bucketSize,
  tz,
  isRange,
  onUntrack,
  onPin,
  onConnectionAssigned,
  chromeless = false,
}: WidgetTileProps) {
  const dates = { dateFrom, dateTo }
  const actions = { onUntrack, onPin }

  switch (widget.type) {
    case 'project_overview':
    case 'custom_chart':
      return (
        <OverviewChartWidgetConnected
          view={widget}
          {...dates}
          {...actions}
          bucketSize={bucketSize}
          withChrome
          flat={chromeless}
          fillHeight
        />
      )
    case 'project_overview_sources':
      return (
        <TrafficComparison
          range={{ projectId: widget.projectId, ...dates }}
          view={widget}
          {...actions}
        />
      )
    case 'project_users':
      return <ProjectUsersWidget view={widget} {...actions} chromeless={chromeless} />
    case 'project_campaigns':
      return <ProjectCampaignsWidget view={widget} {...dates} {...actions} chromeless={chromeless} />
  }
  if (isWidePosthogView(widget)) {
    return (
      <WidePosthogWidgetRenderer
        view={widget}
        historical={isRange}
        {...dates}
        {...actions}
        onConnectionAssigned={onConnectionAssigned}
        chromeless={chromeless}
      />
    )
  }
  return (
    <WidgetRenderer
      view={widget}
      isRange={isRange}
      {...dates}
      {...actions}
      bucketSize={bucketSize}
      tz={tz}
      onConnectionAssigned={onConnectionAssigned}
      chromeless={chromeless}
    />
  )
}

/** A widget as an item of `WidgetBoard`. */
export function boardItem(props: WidgetTileProps): BoardItem {
  const { widget } = props
  const displayMode = (widget.config as { displayMode?: string } | null)?.displayMode
  return { id: widget.id, kind: boardKind(widget.type, displayMode), node: <WidgetTile {...props} /> }
}
