'use client'

import { useState } from 'react'
import { SkeletonRows } from '../(components)/WidgetSkeleton'
import { BaseWidget } from '../(components)/BaseWidget'
import { WidgetBody } from '../(components)/WidgetBody'
import { WidgetTileHeader } from '../(components)/WidgetTileHeader'
import { FetchErrorBadge } from '../(components)/FetchErrorBadge'
import { ReassignConnectionDialog } from '../(components)/ReassignConnectionDialog'
import { ReattachConnectionButton } from '../(components)/ReattachConnectionButton'
import { BRAND_RGB } from '@/constants/brand'
import { ConnectionMissingError, type PosthogRetentionRow } from '@/lib/api'
import type { ViewResourceError } from '@/lib/hooks/useViewResource'
import type { Widget } from '@/types/widget'

// Pure-CSS heatmap in the brand colour: the more people came back, the
// stronger the cell — same reading as the ranked bars elsewhere.
// A true zero (nobody came back) is a quiet grey cell; a period that
// hasn't happened yet is a dash (the caller passes `null`).
function cellStyle(pct: number): { className: string; style?: React.CSSProperties } {
  if (pct <= 0) return { className: 'bg-surface text-subtle' }
  // 12% → 100% opacity of the brand colour, so small values still show.
  const alpha = 0.12 + 0.88 * Math.min(1, pct)
  return {
    className: alpha >= 0.55 ? 'text-white font-medium' : 'text-foreground',
    style: { backgroundColor: `rgba(${BRAND_RGB}, ${alpha.toFixed(2)})` },
  }
}

// "0%" not "0.0%"; one decimal only for small non-zero shares.
const fmtPct = (v: number) => `${(v * 100).toFixed(v === 0 || v >= 0.1 ? 0 : 1)}%`

// "Apr 23" / "Apr 23 → Apr 29" depending on period; concise enough to fit
// the leftmost column without wrapping.
function formatCohortLabel(iso: string): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

interface RetentionWidgetProps {
  view: Widget
  onUntrack?: (id: string) => void
  cohorts: PosthogRetentionRow[] | null
  periodLabel: 'day' | 'week' | null
  loading: boolean
  error: ViewResourceError | null
  /**
   * @deprecated Card always renders retention now (PostHog backend
   * serves any date range). Kept on the props for backward
   * compatibility; remove once existing call sites stop passing it.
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
}

export function RetentionWidget({
  view,
  onUntrack,
  cohorts,
  periodLabel,
  loading,
  error,
  projectName,
  onRefresh,
  refreshing,
  onPin,
  isPinned,
  onConnectionAssigned,
  chromeless = false,
}: RetentionWidgetProps) {
  const [reassignOpen, setReassignOpen] = useState(false)
  const isDisconnected = !view.connectionId
  const isConnectionMissing = error instanceof ConnectionMissingError
  const needsReattach = isDisconnected || isConnectionMissing

  // Column count = max returns array length across cohorts (the matrix is
  // rectangular per the backend; this is just defensive).
  const colCount = cohorts?.reduce((max, c) => Math.max(max, c.returns.length), 0) ?? 0
  const colHeader = periodLabel === 'week' ? 'Week' : 'Day'

  return (
    <>
      <BaseWidget
        className="w-full"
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
            view={view}
          />
        }
        body={
          <WidgetBody className="mt-2 pb-4">
            {loading ? (
              <SkeletonRows count={4} rowClassName="h-9" />
            ) : needsReattach ? (
              <div className="py-2">
                <ReattachConnectionButton onClick={() => setReassignOpen(true)} />
              </div>
            ) : error ? (
              <FetchErrorBadge message="Couldn't load retention" />
            ) : !cohorts || cohorts.length === 0 ? (
              <p className="text-xs text-muted-foreground py-2">
                Not enough activity yet — retention needs at least one full cohort period.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-separate border-spacing-x-1 border-spacing-y-1 text-sm">
                  <thead>
                    <tr className="text-xs font-medium text-subtle [&>th]:pb-1 [&>th]:font-medium">
                      <th className="pr-3 text-left">Started</th>
                      <th className="pr-3 text-right">People</th>
                      {Array.from({ length: colCount }).map((_, i) => (
                        <th key={i} className="min-w-[48px] text-center tabular-nums">
                          {colHeader} {i}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {cohorts.map(row => (
                      <tr key={row.startDate}>
                        <td className="whitespace-nowrap pr-3 text-left text-foreground">
                          {formatCohortLabel(row.startDate)}
                        </td>
                        <td className="pr-3 text-right tabular-nums text-muted-foreground">{row.size}</td>
                        {row.returns.map((retained, k) => {
                          if (retained == null) {
                            return (
                              <td key={k} className="h-8 rounded-md text-center text-xs text-subtle/60">
                                —
                              </td>
                            )
                          }
                          const pct = row.size > 0 ? retained / row.size : 0
                          const cell = cellStyle(pct)
                          return (
                            <td
                              key={k}
                              className={`h-8 rounded-md text-center text-xs tabular-nums ${cell.className}`}
                              style={cell.style}
                              title={`${retained} of ${row.size} came back`}
                            >
                              {fmtPct(pct)}
                            </td>
                          )
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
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
