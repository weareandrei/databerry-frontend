'use client'

/**
 * Funnel card — a PostHog `posthog_funnel` view.
 *
 * Display modes (`config.displayMode`, like every other multi-mode tile):
 *   - chart  → the steps, top to bottom (`<FunnelSteps>`). 3 columns × 2 rows.
 *   - value  → default 1×1 tile with the start → end conversion
 *              (`FunnelValueBody`).
 * Rendered inside the project's tile grid, so it owns its own span. In the
 * demo the parent isn't a grid and the span does nothing.
 */

import { useState } from 'react'
import { ArrowRight, Sliders } from '@phosphor-icons/react'
import { SkeletonRows, SkeletonBlock } from '../(components)/WidgetSkeleton'
import { BaseWidget } from '../(components)/BaseWidget'
import { WidgetTileHeader } from '../(components)/WidgetTileHeader'
import { FunnelSteps, formatShare } from './FunnelSteps'
import { FetchErrorBadge } from '../live-value/LiveValueWidget'
import { ReassignConnectionDialog } from '../(components)/ReassignConnectionDialog'
import { EditFunnelModal } from '../../modals/EditFunnelModal'
import { DropdownMenuItem } from '@/components/ui/dropdown-menu'
import { ConnectionMissingError, type PosthogFunnelStep } from '@/lib/api'
import type { ViewResourceError } from '@/lib/hooks/useViewResource'
import type { Widget } from '@/types/widget'
import { eventLabel } from '@/lib/eventLabel'
import { cn } from '@/lib/utils'

// Shared formatter so step counts and drop-off counts are consistent.
const fmt = new Intl.NumberFormat('en-US')
/** Same fallback as the backend and the funnel editor. */
const DEFAULT_WINDOW_SECONDS = 60 * 60 * 24 * 7

/**
 * Compact "single value" body for a funnel — used when the view's
 * `config.displayMode === 'value'`. Shows the overall start→end
 * conversion as one big number (the percentage) plus the user count
 * that made it all the way through, with a tiny "first step → last
 * step" subtitle so the reader knows which two events are being
 * compared.
 *
 * Different from the regular value tiles (`<LiveValueWidget>`) on purpose —
 * a funnel's single value is meaningless without context (62% of
 * what?). The from/to row supplies that context.
 */
function FunnelValueBody({ steps }: { steps: PosthogFunnelStep[] }) {
  const first = steps[0]
  const last = steps[steps.length - 1]
  // Overall conversion = last step's conversion-from-start. PostHog's
  // funnel response already includes this on every step, so we just
  // read it off the final step rather than recomputing.
  const overallPct = last.conversionFromStart
  return (
    <div className="px-4 pb-5 pt-3">
      <div className="flex items-baseline gap-2">
        <p className="text-3xl font-semibold tabular-nums leading-none text-foreground">
          {first.count > 0 ? formatShare(overallPct) : '—'}
        </p>
        <p className="text-sm tabular-nums text-muted-foreground">
          ({fmt.format(last.count)} of {fmt.format(first.count)})
        </p>
      </div>
      {/* From → To subtitle. Truncates if either name is long; the
          arrow stays anchored in the middle so the row reads as one
          continuous "first event → last event" expression. */}
      <div className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
        <span className="truncate" title={first.name}>{eventLabel(first.name)}</span>
        <ArrowRight size={11} weight="bold" className="shrink-0" />
        <span className="truncate" title={last.name}>{eventLabel(last.name)}</span>
      </div>
    </div>
  )
}

interface FunnelWidgetProps {
  view: Widget
  onUntrack?: (id: string) => void
  steps: PosthogFunnelStep[] | null
  loading: boolean
  error: ViewResourceError | null
  /**
   * @deprecated Card always renders the funnel results now (the
   * PostHog backend serves any date range). Kept on the props for
   * backward compatibility with existing call sites; remove when
   * those have stopped passing it.
   */
  historical?: boolean
  projectName?: string
  onRefresh?: () => void
  refreshing?: boolean
  onPin?: () => void
  isPinned?: boolean
  onConnectionAssigned?: (updated: Widget) => void
  /** See `LiveValueWidget.chromeless`. */
  chromeless?: boolean
  /** See `LiveValueWidget.dense`. Demo-only. */
  dense?: boolean
  /**
   * Extra classes merged onto the funnel's outer `<BaseWidget>` — lets a
   * caller size/position it without an extra wrapper (the wrapper is
   * already `h-full`, so a fixed-height *parent* is the most reliable way
   * to set its height; this is for spans, margins, etc.). Merged after the
   * grid-span classes.
   */
  className?: string
}

export function FunnelWidget({
  view,
  onUntrack,
  steps,
  loading,
  error,
  projectName,
  onRefresh,
  refreshing,
  onPin,
  isPinned,
  onConnectionAssigned,
  chromeless = false,
  dense = false,
  className,
}: FunnelWidgetProps) {
  const [reassignOpen, setReassignOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const isDisconnected = !view.connectionId
  const isConnectionMissing = error instanceof ConnectionMissingError
  const needsReattach = isDisconnected || isConnectionMissing
  // Display mode — the same `displayMode` config field every other
  // polymorphic view-type uses (Stripe gross, GA users, PostHog
  // daily_counter). Default to `chart` for backwards compatibility:
  // existing funnel rows in the DB don't carry `displayMode`, and the
  // step-by-step bar layout was the only mode this card supported
  // before, so unset rows should keep that look.
  const config = view.config as {
    displayMode?: string
    conversionWindowSeconds?: number
    steps?: unknown[]
  } | null
  const isValueMode = config?.displayMode === 'value'
  const tooFewSteps = (
    <p className="px-4 py-2 text-xs text-muted-foreground text-pretty">
      A funnel needs at least 2 steps. Choose them in Edit funnel.
    </p>
  )

  const gridSpan = isValueMode
    ? ''
    : `col-span-3 ${dense ? 'row-span-3' : 'row-span-2'}`

  return (
    <>
      <BaseWidget
        className={cn(gridSpan, className)}
        variant={chromeless ? 'borderless' : 'default'}
        header={
          <WidgetTileHeader
            name={view.name}
            connectionType={view.connectionType}
            connectionLabel="PostHog"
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
            extraMenuItems={
              view.connectionId ? (
                <DropdownMenuItem
                  onClick={() => setEditOpen(true)}
                  className="text-sm gap-2"
                >
                  <Sliders size={13} weight="bold" />
                  Edit funnel…
                </DropdownMenuItem>
              ) : null
            }
          />
        }
        body={
          <div data-no-dnd="true" style={{ display: 'contents' }}>
            {isValueMode ? (
              loading ? (
                <div className="px-4 pb-4 pt-3">
                  <SkeletonBlock className="h-7 w-20" />
                </div>
              ) : needsReattach ? (
                <div className="px-4 pb-4 pt-2">
                  <button
                    type="button"
                    onClick={e => {
                      e.stopPropagation()
                      setReassignOpen(true)
                    }}
                    className="rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
                    aria-label="Attach a connection to this view"
                  >
                    <FetchErrorBadge message="Connection missing — click to reattach" />
                  </button>
                </div>
              ) : error ? (
                <div className="px-4 pb-4 pt-2">
                  <FetchErrorBadge message="Couldn't load funnel" />
                </div>
              ) : steps && steps.length < 2 ? (
                tooFewSteps
              ) : steps ? (
                <FunnelValueBody steps={steps} />
              ) : null
            ) : (
              <>
                {loading ? (
                  <div className="px-4 py-3">
                    <SkeletonRows count={config?.steps?.length || 3} rowClassName="h-8" />
                  </div>
                ) : needsReattach ? (
                  <div className="px-4 py-2">
                    <button
                      type="button"
                      onClick={e => {
                        e.stopPropagation()
                        setReassignOpen(true)
                      }}
                      className="self-start rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
                      aria-label="Attach a connection to this view"
                    >
                      <FetchErrorBadge message="Connection missing — click to reattach" />
                    </button>
                  </div>
                ) : error ? (
                  <div className="px-4 py-2">
                    <FetchErrorBadge message="Couldn't load funnel" />
                  </div>
                ) : steps && steps.length < 2 ? (
                  tooFewSteps
                ) : steps ? (
                  <div className="min-h-0 flex-1 px-4 pb-4 pt-2.5">
                    <FunnelSteps
                      steps={steps}
                      windowSeconds={config?.conversionWindowSeconds ?? DEFAULT_WINDOW_SECONDS}
                    />
                  </div>
                ) : null}
              </>
            )}
          </div>
        }
      />

      <ReassignConnectionDialog
        view={view}
        open={reassignOpen}
        onOpenChange={setReassignOpen}
        onAssigned={onConnectionAssigned}
      />

      {/* Edit-funnel modal — mounted unconditionally (cheap when
          closed), opened by the dropdown item above. On save we
          bubble the updated view via the existing
          `onConnectionAssigned` channel (parent patches its local
          state so the modal's next open reads the new config) AND
          fire `onRefresh` so the `usePosthogFunnel` hook re-fetches
          with the new steps — the hook keys on `view.id`, not on
          the config, so a config-only change wouldn't otherwise
          trigger a refetch. */}
      <EditFunnelModal
        view={view}
        open={editOpen}
        onOpenChange={setEditOpen}
        onSaved={updated => {
          onConnectionAssigned?.(updated)
          onRefresh?.()
        }}
      />
    </>
  )
}
