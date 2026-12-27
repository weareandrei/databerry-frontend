'use client'

/**
 * Renderable cards displayed under the assistant's text bubble — the
 * visual companion to the prose reply. Three shapes:
 *
 *   1. `stat`     — single big number with a label + optional date
 *                   sublabel. For point-in-time metrics (MRR, today's
 *                   pageviews, total event count).
 *   2. `chart`    — mini line chart. For time-series (revenue trend,
 *                   daily event counts).
 *   3. `top_list` — ranked rows (label + value). For "top customers"
 *                   and similar leaderboards.
 *
 * The shapes are picked SERVER-SIDE by `backend/src/chat/renderables.ts`
 * based on the tool that ran. This file just takes what arrives and
 * paints it. Adding a new renderable type =
 *   (1) add a branch in `backend/.../renderables.ts`
 *   (2) extend `Renderable` in `types.ts`
 *   (3) add a card here.
 *
 * Sizing: numbers go two to a row, graphs and lists take the full width of
 * the same column the message bubbles use.
 */

import { BRAND_COLOR } from '@/constants/brand'
import type {
  ChartRenderable,
  Renderable,
  StatRenderable,
  TopListRenderable,
} from './types'
import { SimpleChart } from '@/components/charts'
import { cn } from '@/lib/utils'

export function Renderables({ items }: { items: Renderable[] }) {
  if (!items.length) return null
  // Numbers sit side by side like Overview's tiles; graphs and lists take the full width.
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {items.map((r, i) => (
        <div key={i} className={cn('min-w-0', !isSmall(r) && 'sm:col-span-2')}>
          <RenderableCard item={r} />
        </div>
      ))}
    </div>
  )
}

/** A single number (or a graph with one point, drawn as one). */
const isSmall = (r: Renderable) => r.kind === 'stat' || (r.kind === 'chart' && r.series.length < 2)

function RenderableCard({ item }: { item: Renderable }) {
  switch (item.kind) {
    case 'stat':
      return <StatCard r={item} />
    case 'chart':
      return <ChartCard r={item} />
    case 'top_list':
      return <TopListCard r={item} />
  }
}

const CARD = 'rounded-2xl border border-stroke bg-white'

/** "Revenue · Taplaunch": the metric, then the project it's from, quieter. */
function Title({ text, sublabel }: { text: string; sublabel?: string }) {
  const [name, source] = text.split(' · ')
  return (
    <div className="flex min-w-0 items-baseline justify-between gap-3">
      <p className="min-w-0 truncate text-[13px] leading-5 font-medium text-muted-foreground">
        {name}
        {source && <span className="font-normal text-subtle"> · {source}</span>}
      </p>
      {sublabel && <p className="shrink-0 text-xs text-subtle">{sublabel}</p>}
    </div>
  )
}

// ── Stat ──────────────────────────────────────────────────────────

function StatCard({ r }: { r: StatRenderable }) {
  return <NumberCard title={r.label} value={r.value} sublabel={r.sublabel} />
}

function NumberCard({ title, value, sublabel }: { title: string; value: string; sublabel?: string }) {
  return (
    <div className={cn(CARD, 'flex flex-col gap-1 px-4 py-3.5')}>
      <Title text={title} />
      <p className="text-[26px] leading-8 font-semibold tracking-[-0.03em] text-foreground tabular-nums">
        {value}
      </p>
      {sublabel && <p className="text-xs text-subtle">{sublabel}</p>}
    </div>
  )
}

// ── Chart ─────────────────────────────────────────────────────────

function ChartCard({ r }: { r: ChartRenderable }) {
  // One point is a number, not a graph: a line through one point looks broken.
  if (r.series.length < 2) {
    const only = r.series[0]
    return (
      <NumberCard title={r.title} value={only ? formatChartValue(only.value, r.unit) : '–'} sublabel={r.sublabel} />
    )
  }

  return (
    <div className={cn(CARD, 'flex flex-col gap-3 px-4 pt-3.5 pb-2')}>
      <Title text={r.title} sublabel={r.sublabel} />
      <div className="h-[160px] w-full">
        <SimpleChart
          type="line"
          categories={r.series.map(p => p.label)}
          data={r.series.map(p => p.value)}
          color={BRAND_COLOR}
          fillArea
          yAxisTickFormatter={v => formatAxisTick(Number(v), r.unit)}
        />
      </div>
    </div>
  )
}

// ── Top list ──────────────────────────────────────────────────────

function TopListCard({ r }: { r: TopListRenderable }) {
  return (
    <div className={cn(CARD, 'flex flex-col gap-2 px-4 pt-3.5 pb-2')}>
      <Title text={r.title} sublabel={r.sublabel} />
      <ol className="-mx-2 flex flex-col">
        {r.rows.map((row, i) => (
          <li key={i} className="flex items-center justify-between gap-3 rounded-xl px-2 py-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-surface text-xs font-semibold text-muted-foreground tabular-nums">
                {i + 1}
              </span>
              <span className="truncate text-sm text-foreground">{row.label}</span>
            </div>
            <span className="shrink-0 text-sm font-semibold text-foreground tabular-nums">{row.value}</span>
          </li>
        ))}
      </ol>
    </div>
  )
}

// ── Formatting helpers ───────────────────────────────────────────
//
// Currency series arrive ALREADY in dollars (the backend's
// `renderables.ts` divides Stripe cents by 100 before sending) so we
// don't double-divide here. Count series are integers; rate series
// are 0-1 decimals.

function formatChartValue(
  value: number,
  unit: ChartRenderable['unit'],
): string {
  if (unit === 'currency') {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value)
  }
  if (unit === 'rate') return `${(value * 100).toFixed(1)}%`
  return value.toLocaleString('en-US')
}

function formatAxisTick(
  value: number,
  unit: ChartRenderable['unit'],
): string {
  // Compact axis labels — full prices ("$12,345.67") would push the
  // chart's left padding way out and squash the plot area. Keep them
  // short ($12.3K) and let the tooltip carry the precision.
  if (unit === 'currency') {
    if (Math.abs(value) >= 1000) {
      return `$${(value / 1000).toFixed(1)}K`
    }
    return `$${Math.round(value)}`
  }
  if (unit === 'rate') return `${Math.round(value * 100)}%`
  if (Math.abs(value) >= 1000) return `${(value / 1000).toFixed(1)}K`
  return String(Math.round(value))
}
