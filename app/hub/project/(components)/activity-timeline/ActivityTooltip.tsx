'use client'

import type { PersonRow } from '@/lib/api'
import { cn } from '@/lib/utils'
import type { PointCluster, VisitSpan } from './activityLayout'
import {
  CATEGORY_STYLE,
  formatAmount,
  formatSpan,
  formatTime,
  personLabel,
  type DrawnCategory,
} from './activityStyle'

/** What's hovered: a dot / group of dots, or a run of page visits. */
export type HoverSubject =
  | { kind: 'points'; cluster: PointCluster }
  | { kind: 'visits'; span: VisitSpan }

export type HoverTarget = {
  /** Marker centre-x / top, relative to the grid wrapper; `w` = wrapper width. */
  rect: { x: number; y: number; w: number }
} & HoverSubject

const TOOLTIP_W = 260

/** Follows the hovered marker; never takes the pointer. */
export function ActivityTooltip({
  target,
  peopleById,
}: {
  target: HoverTarget
  peopleById: Map<string, PersonRow>
}) {
  const left = Math.min(
    Math.max(8, target.rect.x - TOOLTIP_W / 2),
    Math.max(8, target.rect.w - TOOLTIP_W - 8),
  )
  const below = target.rect.y < 120

  return (
    <div
      role="tooltip"
      className={cn(
        'pointer-events-none absolute z-40 rounded-xl border border-stroke bg-white p-3 text-left shadow-[0_12px_32px_-10px_rgba(27,27,27,0.25),0_2px_6px_-2px_rgba(27,27,27,0.08)]',
        'transition-opacity duration-150 ease-out starting:opacity-0',
      )}
      style={{
        width: TOOLTIP_W,
        left,
        top: below ? target.rect.y + 28 : undefined,
        bottom: below ? undefined : `calc(100% - ${target.rect.y - 10}px)`,
      }}
    >
      {target.kind === 'points' ? (
        <PointsBody cluster={target.cluster} peopleById={peopleById} />
      ) : (
        <VisitsBody span={target.span} peopleById={peopleById} />
      )}
    </div>
  )
}

function PointsBody({
  cluster,
  peopleById,
}: {
  cluster: PointCluster
  peopleById: Map<string, PersonRow>
}) {
  if (cluster.items.length === 1) {
    const { event, t } = cluster.items[0]
    const style = CATEGORY_STYLE[event.category as DrawnCategory]
    const amount = formatAmount(event)
    return (
      <>
        <div className="flex items-center gap-2">
          <span className={cn('size-2 shrink-0 rounded-full', style?.dot)} />
          <p className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
            {event.label}
          </p>
          <span className="text-[11px] tabular-nums text-subtle">{formatTime(t, true)}</span>
        </div>
        {(amount || event.path || event.detail) && (
          <p className="mt-1 truncate pl-4 text-xs text-muted-foreground">
            {[amount, event.path, event.detail].filter(Boolean).join(' · ')}
          </p>
        )}
        <PersonLine person={peopleById.get(event.personId)} source={event.source} />
      </>
    )
  }

  const counts = new Map<DrawnCategory, number>()
  for (const item of cluster.items) {
    const c = item.event.category as DrawnCategory
    counts.set(c, (counts.get(c) ?? 0) + 1)
  }
  const people = new Set(cluster.items.map(i => i.event.personId)).size
  return (
    <>
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-sm font-medium text-foreground">
          {cluster.items.length.toLocaleString()} events
        </p>
        <span className="text-[11px] tabular-nums text-subtle">
          {formatSpan(cluster.from, cluster.to)}
        </span>
      </div>
      <ul className="mt-1.5 space-y-0.5">
        {[...counts].map(([category, n]) => (
          <li key={category} className="flex items-center gap-2 text-xs text-muted-foreground">
            <span className={cn('size-2 rounded-full', CATEGORY_STYLE[category]?.dot)} />
            <span className="flex-1">{CATEGORY_STYLE[category]?.label ?? category}</span>
            <span className="tabular-nums text-foreground">{n}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 border-t border-stroke pt-2 text-[11px] text-subtle">
        {people === 1 ? '1 person' : `${people} people`} · click to zoom in
      </p>
    </>
  )
}

function VisitsBody({
  span,
  peopleById,
}: {
  span: VisitSpan
  peopleById: Map<string, PersonRow>
}) {
  const visits = span.items
  const people = new Set(visits.map(v => v.personId))
  const paths = [...new Set(visits.map(v => v.path).filter((p): p is string => !!p))]
  const single = visits.length === 1

  return (
    <>
      <div className="flex items-center gap-2">
        <span className="size-2 shrink-0 rounded-full bg-sky-500" />
        <p className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
          {single ? 'Visited a page' : `${visits.length.toLocaleString()} page views`}
        </p>
        <span className="text-[11px] tabular-nums text-subtle">
          {formatSpan(span.from, span.to)}
        </span>
      </div>
      {paths.length > 0 && (
        <ul className="mt-1 space-y-0.5 pl-4">
          {paths.slice(0, 4).map(p => (
            <li key={p} className="truncate font-mono text-[11px] text-muted-foreground">
              {p}
            </li>
          ))}
          {paths.length > 4 && (
            <li className="text-[11px] text-subtle">+{paths.length - 4} more pages</li>
          )}
        </ul>
      )}
      {people.size === 1 ? (
        <PersonLine person={peopleById.get(visits[0].personId)} source={visits[0].event.source} />
      ) : (
        <p className="mt-2 border-t border-stroke pt-2 text-[11px] text-subtle">
          {people.size} people · click to zoom in
        </p>
      )}
    </>
  )
}

function PersonLine({ person, source }: { person: PersonRow | undefined; source: string }) {
  return (
    <p className="mt-2 flex items-center gap-1.5 border-t border-stroke pt-2 text-[11px] text-muted-foreground">
      <span className="min-w-0 flex-1 truncate text-foreground">{personLabel(person)}</span>
      <span className="shrink-0 capitalize text-subtle">via {source}</span>
    </p>
  )
}
