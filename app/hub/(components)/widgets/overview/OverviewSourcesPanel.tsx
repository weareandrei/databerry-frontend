'use client'

import { useEffect, useMemo, useState } from 'react'
import { Funnel, FunnelX, Question } from '@phosphor-icons/react'
import type { OverviewSource } from '@/lib/api'
import { assignChartColors, sourceStyle } from '@/constants/trafficSources'
import { cn } from '@/lib/utils'
import { BAR_MIN, BarListPager, computeBarCounts, MiniBars, useElementWidth } from '../(components)/BarList'
import { SourceIcon } from '../(components)/SourceIcon'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'

// Sentinel key for the "Other" bucket — set by `source-normalization.ts` on
// "(not set)" / "Not set" / "not_set" referrer values. Centralised here so
// the panel can detect the row and attach the help tooltip without
// hardcoding the magic string in two places.
const OTHER_SOURCE_KEY = 'unset'

const OTHER_TOOLTIP =
  "Visits where we couldn't tell where the visitor came from — usually " +
  "because the link was clicked from a private browser, an app, or another " +
  "place that doesn't share that information."

interface OverviewSourcesPanelProps {
  sources: OverviewSource[]
  loading?: boolean
  unavailable?: boolean
  /**
   * Number of source rows per page. Defaults to 10. Backend always sends a
   * generous batch (up to 100); pagination here is purely client-side so
   * flipping pages is instant. When `sources.length <= pageSize`, no pager
   * is rendered.
   */
  pageSize?: number
  /**
   * Fires when the user hovers (or un-hovers) a source row — receives
   * the source key, or `null` on leave. Used by the composite parent
   * (project_overview pair) to drive the cross-component chart
   * highlight: the chart's `externalHoveredSourceKey` prop reads from
   * the same state this writes to. Optional — when omitted, hover is
   * just a local visual state on the row.
   */
  onSourceHover?: (sourceKey: string | null) => void
  /**
   * Source keys the user has toggled off in the chart. Rows render
   * dimmed; click toggles membership via `onSourceToggle`.
   */
  hiddenSourceKeys?: ReadonlySet<string>
  /** Click a source row to show/hide its bar segment in the chart. */
  onSourceToggle?: (sourceKey: string) => void
}

// ---- Row ----------------------------------------------------------------------
interface SourceRowProps {
  source: OverviewSource
  barCount: number
  color: string
  outlined?: boolean
  logo?: string
  label: string
  /**
   * Optional explanatory tooltip — rendered as a `?` icon after the label
   * with on-hover content. Used today for the "Other" row to explain that
   * those are visits whose source couldn't be identified.
   */
  tooltip?: string
  /**
   * Fires when the row enters/leaves hover. Used by the parent
   * composite to drive the cross-component chart highlight (passing
   * the active source key into `<OverviewChart>`'s
   * `externalHoveredSourceKey` prop). Null on leave.
   */
  onHoverChange?: (sourceKey: string | null) => void
  isHidden?: boolean
  onToggle?: (sourceKey: string) => void
}

function SourceRow({
  source,
  barCount,
  color,
  outlined,
  logo,
  label,
  tooltip,
  onHoverChange,
  isHidden = false,
  onToggle,
}: SourceRowProps) {
  const [isHovered, setIsHovered] = useState(false)
  const showFilterIcon = isHovered && onToggle != null
  const FilterIcon = isHidden ? FunnelX : Funnel

  return (
    <li
      className={cn(
        'group flex cursor-pointer items-center gap-3 rounded-md bg-surface px-3 py-2 overflow-hidden transition-opacity',
        isHidden && 'opacity-40',
      )}
      onMouseEnter={() => {
        setIsHovered(true)
        onHoverChange?.(source.source)
      }}
      onMouseLeave={() => {
        setIsHovered(false)
        onHoverChange?.(null)
      }}
      onClick={() => onToggle?.(source.source)}
      role="button"
      tabIndex={0}
      aria-pressed={isHidden}
      onKeyDown={e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onToggle?.(source.source)
        }
      }}
    >
      {/* Left: icon + label — can shrink so long labels truncate gracefully.
          The optional `?` help icon sits flush next to the label so the
          tooltip target is visually anchored to "Other" rather than
          floating elsewhere on the row. */}
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <span className="inline-flex size-5 shrink-0 items-center justify-center">
          {showFilterIcon ? (
            <FilterIcon
              size={20}
              weight="regular"
              className="text-foreground"
              aria-hidden
            />
          ) : (
            <SourceIcon sourceKey={source.source} label={label} logo={logo} />
          )}
        </span>
        <span
          className={cn(
            'truncate text-sm text-foreground min-w-0',
            isHidden && 'line-through decoration-muted-foreground/60',
          )}
        >
          {label}
        </span>
        {tooltip && (
          <TooltipProvider delay={150}>
            <Tooltip>
              <TooltipTrigger
                onClick={e => e.stopPropagation()}
                onKeyDown={e => e.stopPropagation()}
                // `cursor-default` so the cursor doesn't suggest the icon
                // is clickable — it's a passive hover affordance.
                className="shrink-0 cursor-default rounded-full p-0.5 text-subtle hover:text-muted-foreground transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-foreground/30"
                aria-label="What does this mean?"
              >
                <Question size={12} weight="bold" />
              </TooltipTrigger>
              <TooltipContent side="top" className="max-w-64">
                <p className="text-xs leading-snug">{tooltip}</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        )}
      </div>

      {/* Right group: bars + count, pushed to the right edge. `shrink-0` so
          bars and number never get clipped — the label truncates first.
          Bars are bottom-aligned so the scaleY-on-hover animation grows
          upward without visibly shifting the baseline. */}
      <div className="flex items-center gap-2 shrink-0">
        <MiniBars count={barCount} color={color} active={isHovered} dimmed={isHidden} />
        <span className="tabular-nums text-sm text-foreground font-medium shrink-0 min-w-[2ch] text-right">
          {source.visitors.toLocaleString()}
        </span>
      </div>
    </li>
  )
}

export function OverviewSourcesPanel({
  sources,
  loading,
  unavailable,
  pageSize = 10,
  onSourceHover,
  hiddenSourceKeys,
  onSourceToggle,
}: OverviewSourcesPanelProps) {
  // The ref lives on the <ul>; every row shares the same available bars width,
  // so one observer is enough. Rows are laid out as `[label] [bars] [count]`
  // with `[bars]` right-aligned — we subtract label + count widths by using the
  // list width (cheap approximation; good enough at these sizes).
  const [listRef, listWidth] = useElementWidth<HTMLUListElement>()

  // Conservative estimate of the space we keep for the label + count area on
  // each row. We measure the list, not the bars slot directly, to avoid a
  // feedback loop where bars width depends on bars count.
  const RESERVED_FOR_LABEL_AND_COUNT = 150 // px; approx. "google.com … 44"
  const barsSlotWidth = Math.max(0, listWidth - RESERVED_FOR_LABEL_AND_COUNT)

  // Bar counts are scaled relative to the *global* leader across every page —
  // not the page-local leader. Otherwise page 2's #1 row would visually match
  // page 1's #1 row, falsely suggesting equal traffic. Computing once over
  // `sources` and looking up by `source` key during render keeps the visual
  // hierarchy consistent as the user pages.
  const barCounts = useMemo(
    () => computeBarCounts(sources, barsSlotWidth, s => s.source, s => s.visitors),
    [sources, barsSlotWidth],
  )

  // Chart-palette colour assignment — same helper the overview bar
  // chart uses, fed the same per-source totals (`visitors` here, sum-
  // across-buckets there). Computing once over the full `sources` set
  // gives every row a stable colour that matches its segment in the
  // chart on the left: google.com is red in both, reddit is brand
  // orange in both, direct/other are grey in both. `mergedSet`
  // captures the long-tail sources that the chart folds into "other"
  // — the panel still lists them individually (rows are cheap), but
  // they render in the same grey as the merged "other" segment in
  // the chart so the user can see why those sources got absorbed.
  const palette = useMemo(
    () =>
      assignChartColors(
        sources.map(s => ({ key: s.source, totalValue: s.visitors })),
      ),
    [sources],
  )
  const mergedSet = useMemo(
    () => new Set(palette.mergedToOther),
    [palette.mergedToOther],
  )

  // Pagination state. Reset to page 1 whenever `sources` changes (date-range
  // refetch, refresh tick) so the user never lands on an empty page after
  // the dataset shrinks. Identity comparison via the array reference is fine
  // because `OverviewSourcesWidget` always replaces it on a new fetch.
  const [page, setPage] = useState(1)
  useEffect(() => {
    setPage(1)
  }, [sources])

  if (loading) {
    return (
      <div className="flex flex-col gap-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-9 rounded-lg bg-black/[0.04] animate-pulse" />
        ))}
      </div>
    )
  }

  if (unavailable) {
    return (
      <p className="text-xs text-subtle">
        Pick a traffic source in Settings to see sources.
      </p>
    )
  }

  if (!sources.length) {
    return <p className="text-xs text-subtle">No sources recorded for this range.</p>
  }

  const safePageSize = Math.max(1, Math.floor(pageSize))
  const totalPages = Math.max(1, Math.ceil(sources.length / safePageSize))
  // Clamp `page` defensively. State *should* track `sources` via the effect
  // above, but a parent that mutates the array in place (rather than
  // replacing the reference) could leave us with a stale page index — clamp
  // here so the slice never returns an empty array on a non-empty list.
  const currentPage = Math.min(Math.max(1, page), totalPages)
  const pageStart = (currentPage - 1) * safePageSize
  const pageRows = sources.slice(pageStart, pageStart + safePageSize)
  const showPager = sources.length > safePageSize

  return (
    <div className="flex flex-col gap-2">
      {/* `max-h-[360px] + overflow-y-auto` is a safety net: when paging is
          active each page is small (≤ pageSize rows), but if the parent
          opts for a large `pageSize` (e.g. 25) the list scrolls inside the
          card rather than expanding the card vertically. */}
      <ul
        ref={listRef}
        className="flex max-h-[360px] flex-col gap-1.5 overflow-y-auto pr-0.5"
      >
        {pageRows.map(s => {
          // Label / logo / outlined come from `sourceStyle` (the
          // SOURCE_STYLE table still owns those — we kept the brand
          // metadata even though we no longer use its colours). The
          // bar colour comes from the ranked chart palette computed
          // above so the row matches its segment in the chart.
          const style = sourceStyle(s.source, s.label, s.color)
          // Overflow sources (5+ non-reserved) didn't earn a slot in
          // the ranked palette — render them grey so the panel row
          // matches the chart's merged "other" segment that absorbs
          // their value. Fallback to `style.color` only for sources
          // outside the palette logic entirely (shouldn't happen in
          // practice; defensive).
          const color =
            palette.colorByKey[s.source] ??
            (mergedSet.has(s.source) ? '#C6C6C6' : style.color)
          const barCount = barCounts.get(s.source) ?? BAR_MIN
          // Only the "Other" bucket gets a help tooltip — other rows are
          // self-explanatory (a domain or a recognised brand). Detected
          // via the backend's `unset` key, set by the source-normalisation
          // rule that catches "(not set)" / "Not set" / "not_set" sources.
          const tooltip = s.source === OTHER_SOURCE_KEY ? OTHER_TOOLTIP : undefined
          return (
            <SourceRow
              key={s.source}
              source={s}
              barCount={barCount}
              color={color}
              outlined={style.outlined}
              logo={style.logo}
              label={style.label}
              tooltip={tooltip}
              onHoverChange={onSourceHover}
              isHidden={hiddenSourceKeys?.has(s.source) ?? false}
              onToggle={onSourceToggle}
            />
          )
        })}
      </ul>

      {showPager && (
        <BarListPager
          page={currentPage}
          totalPages={totalPages}
          onPrev={() => setPage(p => Math.max(1, p - 1))}
          onNext={() => setPage(p => Math.min(totalPages, p + 1))}
        />
      )}
    </div>
  )
}
