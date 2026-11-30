'use client'

/** Overview chart metric pill: predefined options plus per-connection cascade submenus. */
import { useMemo } from 'react'
import Image from 'next/image'
import { CaretDown, Check } from '@phosphor-icons/react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { useDashboardOptional } from '@/contexts/DashboardContext'
import { ConnectionIcon } from '@/app/hub/(components)/connections/(components)/ConnectionIcon'
import type { ConnectionMetricRef } from '@/types/widget'
import {
  CONNECTION_METRIC_GROUPS,
  connectionDisplay,
  type ConnectionMetricOption,
} from './overviewChartMetrics'

/**
 * Metric picker rendered as a single pill: a chart-type icon (bar vs line,
 * SVG from `/public/icons/`) on the left, the current metric label in the
 * middle, a caret on the right. The old textual "Primary" / "Overlay"
 * labels were dropped — the icon now indicates whether the metric is
 * plotted as bars or as the overlay line.
 */
/**
 * Metric dropdown — handles both predefined options (top group) and
 * connection-sourced metrics (cascade submenus). The component is
 * stateless: it displays the CURRENT selection (either a predefined
 * `value` or a `connectionMetric` ref) and fires callbacks on pick.
 *
 * When the user picks a predefined option, `onChange` fires with
 * the new value AND the connection ref is cleared (caller's job).
 * When the user picks a connection option, `onPickConnection`
 * fires with the resolved ref — the caller is expected to update
 * the parent config so the connection ref takes priority over
 * `value` in the chart's data path.
 *
 * Scoping: the cascade only surfaces submenus for providers where
 * the project has at least one eligible connection (project-scoped
 * OR Common). Same scoping rule the backend's
 * `pickTrafficProvider` uses — picking from a section the project
 * can't actually fetch data for would just produce empty charts.
 */
export function MetricDropdown<T extends string | null>({
  iconSrc,
  iconAlt,
  value,
  options,
  onChange,
  connectionMetric,
  onPickConnection,
  onRequestPosthogEvent,
  projectId,
  connectionsOverride,
  fullWidth = false,
}: {
  iconSrc: string
  iconAlt: string
  value: T
  options: { value: T; label: string }[]
  onChange: (next: T) => void
  /** When set, the dropdown displays this connection metric's label
   *  in its trigger (in place of the predefined `value`'s label). */
  connectionMetric: ConnectionMetricRef | null | undefined
  /** Fired when the user picks a connection metric from the cascade.
   *  Caller resolves into the proper `ConnectionMetricRef` and
   *  updates the parent config. */
  onPickConnection: (ref: ConnectionMetricRef) => void
  /** Fired when the user picks a PostHog metric from the cascade —
   *  the cascade can't commit a PostHog ref until the parent has
   *  opened the event picker and the user has chosen an event.
   *  Receives `{ connectionId }` so the parent can prefill the
   *  picker with the right connection. */
  onRequestPosthogEvent: (info: { connectionId: string }) => void
  /** Project that owns this chart — used to filter connections
   *  for the cascade (project-scoped OR Common). */
  projectId: string
  /** Demo escape hatch: when set, drives the connection cascade in
   *  place of `useDashboardOptional()` (which is null on the landing-
   *  page demo, where there's no `DashboardProvider`). Real callers
   *  omit it and the cascade reads from dashboard context as before. */
  connectionsOverride?: { id: string; type: string; projectId: string | null }[] | null
  /** Phone overview footer — full-width stacked triggers with taller py. */
  fullWidth?: boolean
}) {
  // `useDashboardOptional` returns null on the landing-page demo (no
  // `DashboardProvider` in that tree). Without the optional variant,
  // every render of this dropdown — which `<OverviewChartWidget>`
  // mounts in the demo via `<InteractableDemo>` — would throw,
  // `DemoErrorBoundary` would catch + reset, the re-render would
  // throw again, and the page would loop on errors forever.
  // When no provider exists we treat the connection list as empty:
  // the cascade's `visibleGroups` ends up empty and the cascade
  // section is silently skipped, which is the right behaviour for
  // a static mock-data demo anyway.
  const dashboard = useDashboardOptional()
  const allConnections = connectionsOverride ?? dashboard?.connections.connections ?? null

  // Filter the user's connections to those eligible for THIS chart:
  // project-scoped to its project, OR Common. Matches the
  // server-side `pickTrafficProvider` scoping rule.
  const eligibleConnections = useMemo(
    () => (allConnections ?? []).filter(c => c.projectId === projectId || c.projectId === null),
    [allConnections, projectId],
  )
  const userHasType = (type: ConnectionMetricOption['type']) =>
    eligibleConnections.some(c =>
      type === 'stripe' ? c.type === 'stripe' || c.type === 'stripe_manual' : c.type === type,
    )
  const visibleGroups = CONNECTION_METRIC_GROUPS.filter(g => userHasType(g.type))

  // Resolve the connection metric's display label for the trigger,
  // falling back to the predefined value's label when no connection
  // ref is set. `connectionDisplay()` is the single source of truth
  // — same helper the chart tooltips use, so the label the user sees
  // in the pill is identical to the one in the tooltip (e.g. PostHog
  // events show their `eventName` like "Project submitted" in both
  // places, not "Event count" in one and the name in the other).
  const connectionDerived = connectionDisplay(connectionMetric)
  const current = options.find(o => o.value === value) ?? options[0]
  const triggerLabel = connectionDerived?.label ?? current.label

  // Resolve a picked cascade option into a concrete connection
  // ref. We grab the FIRST eligible connection of the matching type
  // — same convention as the rest of the dashboard when multiple
  // connections of one type exist (see CreateViewModal's
  // `connList[0]` selection). Future iteration: push a connection
  // picker sub-page when count > 1.
  const handlePickConnectionMetric = (opt: ConnectionMetricOption) => {
    const conn = eligibleConnections.find(c =>
      opt.type === 'stripe'
        ? c.type === 'stripe' || c.type === 'stripe_manual'
        : c.type === opt.type,
    )
    if (!conn) {
      toast.error(
        `No ${opt.type} connection eligible for this project. Connect one in Connections first.`,
      )
      return
    }
    if (opt.needsEventPicker) {
      // PostHog needs a 2-step pick: connection (resolved here) +
      // event name (collected by the parent's picker dialog).
      // Defer to the parent — it owns the dialog state, and once
      // the user confirms an event the parent calls
      // `onPickConnection` with the fully-populated ref.
      onRequestPosthogEvent({ connectionId: conn.id })
      return
    }
    onPickConnection({
      connectionId: conn.id,
      connectionType: conn.type as ConnectionMetricRef['connectionType'],
      viewType: opt.viewType,
    })
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          'inline-flex items-center gap-2 rounded-lg border border-stroke bg-white pl-3 pr-2.5 text-sm font-medium text-foreground shadow-none transition-colors hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/10 cursor-pointer',
          fullWidth ? 'h-auto w-full max-w-none py-3' : 'h-9 max-w-[200px]',
        )}
      >
        <Image src={iconSrc} alt={iconAlt} width={16} height={16} className="shrink-0" />
        {connectionMetric && (
          <ConnectionIcon type={connectionMetric.connectionType} size={14} className="shrink-0" />
        )}
        <span className="min-w-0 truncate">{triggerLabel}</span>
        <CaretDown
          size={12}
          weight="bold"
          className={cn('shrink-0 text-subtle', fullWidth && 'ml-auto')}
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" sideOffset={6} className="min-w-[200px]">
        {/* Predefined options — the existing top group. Selecting one
            clears any active connection-metric ref so the predefined
            value takes effect. */}
        {options.map(o => (
          <DropdownMenuItem
            key={String(o.value)}
            onClick={() => onChange(o.value)}
            className="gap-2 text-sm"
          >
            <span className="w-4 shrink-0">
              {!connectionMetric && o.value === value && <Check size={12} weight="bold" />}
            </span>
            <span>{o.label}</span>
          </DropdownMenuItem>
        ))}

        {/* Cascade — only renders when the user has at least one
            eligible connection. The separator + section header help
            the dropdown read as "predefined / per-connection" rather
            than a flat soup of options. */}
        {visibleGroups.length > 0 && (
          <>
            <DropdownMenuSeparator />
            <div className="px-2 pt-1 pb-1 text-[10px] uppercase tracking-wide text-muted-foreground">
              From your connections
            </div>
            {visibleGroups.map(group => (
              <DropdownMenuSub key={group.type}>
                <DropdownMenuSubTrigger className="gap-2 text-sm">
                  <span className="w-4 shrink-0">
                    {/* Check mark on the GROUP when any of its
                        viewTypes matches the active connection ref —
                        so the user sees at a glance which provider
                        the current overlay is from without having to
                        expand the submenu. */}
                    {connectionMetric &&
                      group.options.some(o => o.viewType === connectionMetric.viewType) && (
                        <Check size={12} weight="bold" />
                      )}
                  </span>
                  {/* Provider logo — same icon shown in the trigger
                      pill when this provider's metric is selected.
                      Helps the dropdown scan visually (logo +
                      provider name) instead of the user having to
                      read each row's text to identify the source. */}
                  <ConnectionIcon type={group.type} size={14} />
                  <span>{group.label}</span>
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent className="min-w-[160px]">
                  {group.options.map(opt => (
                    <DropdownMenuItem
                      key={opt.viewType}
                      onClick={() => handlePickConnectionMetric(opt)}
                      className="gap-2 text-sm"
                    >
                      <span className="w-4 shrink-0">
                        {/* Selection tick — only for options that
                            commit a metric directly on click.
                            `needsEventPicker` options (PostHog event
                            count) open a further picker step instead,
                            so they get a right-caret "drill in"
                            affordance on the RIGHT rather than a tick
                            here — mirroring the group submenu
                            triggers above. */}
                        {!opt.needsEventPicker && connectionMetric?.viewType === opt.viewType && (
                          <Check size={12} weight="bold" />
                        )}
                      </span>
                      <span>{opt.label}</span>
                      {opt.needsEventPicker && (
                        // "select" badge — signals that clicking
                        // opens a further picker step (the event
                        // chooser) rather than committing the metric
                        // immediately. Replaces the earlier
                        // "configure" wording / right-caret, both of
                        // which read as ambiguous.
                        <span className="ml-auto inline-flex items-center rounded-full border border-stroke px-1.5 py-[1px] text-[10px] font-medium text-muted-foreground">
                          select
                        </span>
                      )}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuSubContent>
              </DropdownMenuSub>
            ))}
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
