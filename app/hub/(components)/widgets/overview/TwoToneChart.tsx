'use client'

/**
 * The overview graph, kept to two colours: solid brand-coloured bars for the
 * first metric, a dashed line in the second brand colour for the other with a
 * soft shadow under it. Where visitors came
 * from isn't drawn here; the comparison card beside it answers that.
 *
 * The graph itself carries no numbers. Pointing anywhere in a column opens a
 * card with the day's numbers, beside the bar so the bar stays in sight, and
 * it follows the cursor. That column also gets a "+" on top of its bar, to
 * mark a decision. Decisions already made are flags on the bars: they are
 * pointed at separately, and open into a label with what was decided.
 */

import { useMemo, useRef, useState } from 'react'
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'framer-motion'
import { FlagBanner, Plus } from '@phosphor-icons/react'
import { cn } from '@/lib/utils'
import { Pressable } from '@/components/ui/Pressable'
import type { OverviewBucket, OverviewChartResponse } from '@/lib/api'
import type { OverviewPrimaryMetric, OverviewSecondaryMetric } from '@/types/widget'
import {
  formatBarValue,
  formatDollars,
  formatLineValue,
  primaryLabel,
  secondaryLabel,
} from './overviewChartFormat'

/** The decisions on one column, drawn as a flag on its bar. */
export interface ChartMarker {
  key: string
  /** The column it's on. */
  index: number
  titles: string[]
}

type Display = { label: string; isCurrency: boolean } | null
/** A `rate` is a fraction (0.4 is 40%), a `percent` already counts to 100. */
type Unit = 'count' | 'money' | 'rate' | 'percent' | 'seconds'

// The plot's margins. Fixed, so the columns can be laid out in plain CSS.
const LEFT_PX = 48
const RIGHT_PX = 52
const BOTTOM_PX = 38
/** Room above the tallest bar for its "+". */
const TOP_PX = 36
/** The same, where the "+" goes on top of a flag. */
const FLAGGED_TOP_PX = 56
const BARE_TOP_PX = 12

/** Between a bar and the flag on top of it. */
const GAP_PX = 4
const FLAG_PX = 24
const CARD_WIDTH_PX = 196
/** On a phone, so that it still fits beside a bar in the middle. */
const NARROW_PX = 640
const CARD_NARROW_PX = 168
/** Between a bar and the card beside it, before the pull of the cursor. */
const CARD_GAP_PX = 18
const CARD_SPRING = { type: 'spring', stiffness: 420, damping: 36 } as const
/** How far the card follows the cursor sideways (1 = all the way). */
const PULL = 0.22
/**
 * The line's shadow: thin layers that all start at the line and reach further
 * and further down, so it is strongest right under the line everywhere.
 */
const SHADOW_LAYERS = 28
/** Gone at this height of the graph, in %. */
const SHADOW_END = 35
/** Where the line itself runs that low, it still gets this much of a fade. */
const SHADOW_MIN = 25
/** The line's own hue, pale: much more colour looks purple, none looks like dirt. */
const SHADOW_COLOR = 'oklch(from var(--brand-secondary) 0.92 0.02 h)'
const MAX_TITLES = 4

/** Colour keys, shared with the metric buttons, which double as the legend. */
export function BarMark() {
  return <span aria-hidden className="size-2.5 shrink-0 rounded-[3px] bg-primary" />
}
export function LineMark() {
  return (
    <span aria-hidden className="flex w-3.5 shrink-0 justify-between">
      <span className="h-[3px] w-1.5 rounded-full bg-brand-secondary" />
      <span className="h-[3px] w-1.5 rounded-full bg-brand-secondary" />
    </span>
  )
}

// ── Axes ────────────────────────────────────────────────────────────

const SECOND_STEPS = [1, 5, 15, 30, 60, 120, 180, 300, 600, 1200, 1800, 3600, 7200, 14400]

/** The smallest round step that fits `max` in `count` steps, with a little air on top. */
function roundStep(max: number, count: number, unit: Unit): number {
  const raw = (Math.max(max, 0) * 1.04) / count
  if (unit === 'seconds') return SECOND_STEPS.find(s => s >= raw) ?? Math.ceil(raw / 3600) * 3600
  const smallest = unit === 'rate' ? 0.01 : 1
  if (raw <= smallest) return smallest
  const power = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map(m => m * power).find(s => s >= raw - 1e-9) ?? raw
  // Counts don't come in halves, and "2.5%" would be rounded on the axis.
  const uneven = unit === 'rate' ? Math.abs(step * 100 - Math.round(step * 100)) > 1e-6 : step % 1 !== 0
  return uneven ? 3 * power : step
}

/** Both axes share the same number of steps, so one set of lines serves both. */
function axes(leftMax: number, leftUnit: Unit, rightMax: number | null, rightUnit: Unit) {
  const options = [3, 4, 5].map(count => {
    const left = roundStep(leftMax, count, leftUnit)
    const right = rightMax === null ? null : roundStep(rightMax, count, rightUnit)
    const unused =
      (left * count) / Math.max(leftMax, 1e-9) +
      (right === null ? 0 : (right * count) / Math.max(rightMax!, 1e-9))
    return { count, left, right, unused }
  })
  return options.reduce((best, o) => (o.unused < best.unused - 0.05 ? o : best))
}

const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 })

function tick(value: number, unit: Unit): string {
  if (unit === 'money') return `$${compact.format(value)}`
  if (unit === 'rate') return `${Math.round(value * 100)}%`
  if (unit === 'percent') return `${value}%`
  if (unit === 'seconds') {
    if (value < 60) return `${value}s`
    const seconds = value % 60
    return seconds ? `${Math.floor(value / 60)}m ${seconds}s` : `${value / 60}m`
  }
  return compact.format(value)
}

function primaryUnit(metric: OverviewPrimaryMetric, display: Display): Unit {
  if (display) return display.isCurrency ? 'money' : 'count'
  return metric === 'revenue' ? 'money' : 'count'
}

function secondaryUnit(metric: OverviewSecondaryMetric, display: Display): Unit {
  if (display) return display.isCurrency ? 'money' : 'count'
  if (metric === 'revenue') return 'money'
  if (metric === 'avg_session_sec') return 'seconds'
  if (metric === 'conversion_rate') return 'percent'
  return metric === null ? 'count' : 'rate'
}

// ── Line ────────────────────────────────────────────────────────────

/** A smooth line through the points that never swings above or below them. */
function smoothPath(points: readonly { x: number; y: number }[]): string {
  if (points.length === 0) return ''
  const n = points.length
  const slope = points.slice(1).map((p, i) => (p.y - points[i]!.y) / (p.x - points[i]!.x))
  const tangent = points.map((_, i) => {
    if (i === 0) return slope[0] ?? 0
    if (i === n - 1) return slope[n - 2] ?? 0
    const a = slope[i - 1]!
    const b = slope[i]!
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b)
  })
  return points.reduce((path, p, i) => {
    if (i === 0) return `M${p.x},${p.y}`
    const from = points[i - 1]!
    const third = (p.x - from.x) / 3
    return `${path}C${from.x + third},${from.y + tangent[i - 1]! * third} ${p.x - third},${p.y - tangent[i]! * third} ${p.x},${p.y}`
  }, '')
}

// ── Dates ───────────────────────────────────────────────────────────

const DAY_MS = 86_400_000
const dayFormat = new Intl.DateTimeFormat('en-US', {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
})

const monthFormat = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })

/** Days between a column's start and its neighbour's; `null` without dates (hours). */
function columnDays(index: number, buckets: readonly OverviewBucket[]): number | null {
  const start = buckets[index]?.start
  const neighbour = (buckets[index + 1] ?? buckets[index - 1])?.start
  if (!start) return null
  if (!neighbour) return 1
  return Math.abs(Date.parse(neighbour) - Date.parse(start)) / DAY_MS
}

/** "Thu, Apr 2" for a day, "March 2026" for a month, "3pm" for an hour; a week keeps its own label. */
function columnTitle(index: number, buckets: readonly OverviewBucket[]): string {
  const { label, start, partial } = buckets[index]!
  const days = columnDays(index, buckets)
  if (!start || days === null) return `${label}${partial ? ' so far' : ''}`
  const first = Date.parse(start)
  if (days <= 1) return `${dayFormat.format(first)}${partial ? ' so far' : ''}`
  if (days >= 28) return `${monthFormat.format(first)}${partial ? ' so far' : ''}`
  return label
}

// ── Chart ───────────────────────────────────────────────────────────

export function TwoToneChart({
  data,
  primaryMetric,
  secondaryMetric,
  primaryDisplay = null,
  secondaryDisplay = null,
  markers = [],
  onMarkerClick,
  onAdd,
}: {
  data: OverviewChartResponse
  primaryMetric: OverviewPrimaryMetric
  secondaryMetric: OverviewSecondaryMetric
  primaryDisplay?: Display
  secondaryDisplay?: Display
  markers?: readonly ChartMarker[]
  onMarkerClick?: (key: string) => void
  /** Puts a "+" on the pointed bar, to mark a decision. Gets that column's first day. */
  onAdd?: (day: string | undefined) => void
}) {
  const [pointed, setPointed] = useState<number | null>(null)
  /** The column the card belongs to; outlives `pointed` while it shrinks back. */
  /** On a flag the column stays pointed at, but the flag's label replaces the card. */
  const [onFlag, setOnFlag] = useState(false)
  const [cardFor, setCardFor] = useState<number | null>(null)
  const barRefs = useRef<(HTMLSpanElement | null)[]>([])
  const [cardWidth, setCardWidth] = useState(CARD_WIDTH_PX)
  const cardX = useMotionValue(0)
  const cardBottom = useMotionValue(0)
  const cardTop = useTransform(() => -cardBottom.get())
  const reduced = useReducedMotion()
  const { buckets } = data
  const count = buckets.length
  // Other dates: a card left open by a tap would point at the wrong column.
  const range = `${count} ${buckets[0]?.start ?? buckets[0]?.label}`
  const [shownRange, setShownRange] = useState(range)
  if (shownRange !== range) {
    setShownRange(range)
    setPointed(null)
    setCardFor(null)
  }
  const hasLine =
    (secondaryMetric !== null || secondaryDisplay !== null) && !data.secondaryUnavailable

  const barUnit = primaryUnit(primaryMetric, primaryDisplay)
  const lineUnit = secondaryUnit(secondaryMetric, secondaryDisplay)

  const scale = useMemo(() => {
    const barMax = Math.max(0, ...buckets.map(b => b.total))
    const lineMax = hasLine ? Math.max(0, ...buckets.map(b => b.secondary ?? 0)) : null
    return axes(barMax, barUnit, lineMax, lineUnit)
  }, [barUnit, buckets, hasLine, lineUnit])
  const barTop = scale.left * scale.count
  const lineTop = (scale.right ?? 1) * scale.count

  // From edge to edge: level before the first column's centre and after the last one's.
  const { line, shadow } = useMemo(() => {
    const none = { line: '', shadow: [] as string[] }
    if (!hasLine) return none
    const points = buckets.flatMap((b, i) =>
      b.secondary == null
        ? []
        : [{ x: ((i + 0.5) / count) * 100, y: 100 - (b.secondary / lineTop) * 100 }],
    )
    const first = points[0]
    const last = points.at(-1)
    if (!first || !last) return none
    const half = 50 / count
    const all = [
      { x: first.x - half, y: first.y },
      ...points,
      { x: last.x + half, y: last.y },
    ]
    const path = smoothPath(all)
    const back = [...all].reverse()
    return {
      line: path,
      shadow: Array.from({ length: SHADOW_LAYERS }, (_, n) => {
        // Closer together near the line: it fades fast at first, then slowly.
        const part = ((n + 1) / SHADOW_LAYERS) ** 1.5
        const edge = back.map(pt => ({
          x: pt.x,
          y: pt.y + part * Math.max(SHADOW_MIN, 100 - SHADOW_END - pt.y),
        }))
        return `${path}L${smoothPath(edge).slice(1)}Z`
      }),
    }
  }, [buckets, count, hasLine, lineTop])
  const top = markers.length ? FLAGGED_TOP_PX : onAdd ? TOP_PX : BARE_TOP_PX
  const barHeight = (i: number) => (buckets[i]!.total / barTop) * 100
  const steps = Array.from({ length: scale.count + 1 }, (_, i) => i)
  // Past two weeks of columns only some dates fit under them.
  const labelEvery = count <= 14 ? 1 : Math.ceil(count / 10)
  const labelEveryNarrow = count <= 8 ? 1 : labelEvery * Math.ceil(count / labelEvery / 4)
  /** Like "Mar 26–Apr 1", or a week of "Dec 14": on a phone only every other one fits. */
  const longLabels = buckets.some(b => count > (b.label.length > 6 ? 3 : 5) && b.label.length > 4)
  // The range can shrink while a column is pointed at.
  const active = pointed !== null && pointed < count ? pointed : null
  const bucket = active === null ? null : buckets[active]!
  const centre = active === null ? 0 : ((active + 0.5) / count) * 100

  // Right on the bar, or on top of the flag that's already there (2px for its white ring).
  const plusLift = markers.some(m => m.index === active) ? GAP_PX + FLAG_PX + 2 + GAP_PX : GAP_PX
  const cardOpen = active !== null && !onFlag
  const card = cardFor !== null && cardFor < count ? cardFor : null
  // Every row of the card has a set height, so its size is known before it opens.
  const cardHeight = 24 + 24 + (hasLine ? 48 : 24)

  const barName = primaryDisplay?.label ?? primaryLabel(primaryMetric)
  const lineName = secondaryDisplay?.label ?? (secondaryMetric ? secondaryLabel(secondaryMetric) : '')
  const barText = (v: number) => formatBarValue(v, primaryMetric, primaryDisplay)
  const lineText = (v: number | null) => formatLineValue(v, secondaryMetric, secondaryDisplay)

  /** In the card the cents of a big amount only take up room. */
  const cardText = (v: number | null, text: string, unit: Unit) =>
    unit === 'money' && v !== null && v >= (cardWidth === CARD_NARROW_PX ? 1_000 : 10_000) ? `$${Math.round(v).toLocaleString('en-US')}` : text

  const point = (e: React.PointerEvent<HTMLDivElement>) => {
    const target = e.target as Element
    // A tap on a "+" is only that.
    if (e.pointerType !== 'mouse' && target.closest('[data-add]')) return
    const flag = target.closest<HTMLElement>('[data-flag]')
    if (flag) {
      setOnFlag(true)
      return setPointed(e.pointerType === 'mouse' ? Number(flag.dataset.flag) : null)
    }
    const box = e.currentTarget.getBoundingClientRect()
    const width = box.width
    const height = box.height - top - BOTTOM_PX
    const x = e.clientX - box.left
    const y = box.bottom - BOTTOM_PX - e.clientY
    // In narrow columns the "+" can reach over the next one, but belongs to its own.
    const plus = target.closest<HTMLElement>('[data-add]')
    const i = plus
      ? Number(plus.dataset.add)
      : Math.min(count - 1, Math.max(0, Math.floor((x / width) * count)))
    // Nothing to tell about a column that hasn't started.
    if (buckets[i]?.future) {
      setPointed(null)
      return
    }

    const right = width + (hasLine ? RIGHT_PX : 0)
    const card = width + LEFT_PX + RIGHT_PX <= NARROW_PX ? CARD_NARROW_PX : CARD_WIDTH_PX
    const centre = ((i + 0.5) / count) * width
    const fromCentre = (barRefs.current[i]?.offsetWidth ?? 0) / 2 + CARD_GAP_PX
    const onRight = centre + fromCentre + card <= right
    const onLeft = centre - fromCentre - card >= -LEFT_PX
    // Where neither side has room for all of it, the wider side, up to the edge.
    const beside =
      onRight || (!onLeft && centre < width / 2 + 1) ? centre + fromCentre : centre - fromCentre - card
    const left = Math.max(-LEFT_PX, Math.min(right - card, beside + (x - centre) * PULL))
    const bottom = Math.max(0, Math.min(height + top - cardHeight, y - cardHeight / 2))

    for (const [value, to] of [[cardX, left], [cardBottom, bottom]] as const) {
      // It opens where the cursor is, and follows from there.
      if (cardFor === null || reduced) value.jump(to)
      else animate(value, to, CARD_SPRING)
    }
    setOnFlag(false)
    setCardWidth(card)
    setPointed(i)
    setCardFor(i)
  }

  const leave = (e: React.PointerEvent<HTMLDivElement>) => {
    // A finger lifting isn't a change of mind: the card has to stay to be used.
    if (e.pointerType !== 'mouse') return
    setPointed(null)
  }

  if (count === 0) return null

  return (
    <div className="@container relative h-full w-full text-xs text-muted-foreground tabular-nums">
      {/* Lines and their numbers. */}
      <div aria-hidden className="absolute inset-x-0" style={{ top, bottom: BOTTOM_PX }}>
        {steps.map(i => (
          <div
            key={i}
            className="absolute inset-x-0 flex h-0 items-center"
            style={{ bottom: `${(i / scale.count) * 100}%` }}
          >
            <span className="shrink-0" style={{ width: LEFT_PX }}>
              {tick(scale.left * i, barUnit)}
            </span>
            <span className={cn('h-px flex-1 bg-stroke', i > 0 && 'opacity-70')} />
            {scale.right !== null && (
              <span
                // The line's colour, dark enough to read as small text.
                className="shrink-0 text-right font-medium text-[color-mix(in_oklab,var(--brand-secondary)_55%,var(--foreground))]"
                style={{ width: RIGHT_PX }}
              >
                {tick(scale.right * i, lineUnit)}
              </span>
            )}
          </div>
        ))}
      </div>

      {/* The columns, from the flags down to the dates. */}
      <div
        onPointerMove={point}
        onPointerDown={point}
        onPointerLeave={leave}
        className="absolute inset-y-0"
        style={{ left: LEFT_PX, right: hasLine ? RIGHT_PX : 0 }}
      >
        <div aria-hidden className="absolute inset-x-0" style={{ top, bottom: BOTTOM_PX }}>
          {active !== null && (
            <span
              className="absolute inset-y-0 rounded-t-xl bg-foreground/[0.035]"
              style={{ left: `${(active / count) * 100}%`, width: `${100 / count}%` }}
            />
          )}
          {line && (
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              // Fades out at both sides: cut off straight, it reads as a box.
              className="absolute inset-0 h-full w-full mix-blend-multiply [mask-image:linear-gradient(to_right,transparent,#000_8%,#000_92%,transparent)]"
            >
              {/* Deepest layer first, each a solid colour: see-through ones would add up to a wrong tint. */}
              {shadow
                .map((d, n) => (
                  <path
                    key={n}
                    d={d}
                    fill={`color-mix(in oklab, ${SHADOW_COLOR} ${(1 - n / SHADOW_LAYERS) ** 1.8 * 100}%, #fff)`}
                  />
                ))
                .reverse()}
            </svg>
          )}
          <div className="absolute inset-0 flex">
            {buckets.map((b, i) => (
              <span key={i} className="relative flex-1">
                <span
                  ref={el => {
                    barRefs.current[i] = el
                  }}
                  className={cn(
                    'absolute bottom-0 left-1/2 w-[46%] max-w-14 @max-[640px]:w-[64%] -translate-x-1/2 rounded-t-lg transition-opacity duration-150 ease-out',
                    // Paler while it's still filling up, or it reads as a drop.
                    b.partial ? 'bg-primary/35' : 'bg-primary',
                    active !== null && i !== active && 'opacity-40',
                  )}
                  style={{ height: `${barHeight(i)}%` }}
                />
              </span>
            ))}
          </div>
          {line && (
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="absolute inset-0 h-full w-full overflow-visible"
            >
              <path
                d={line}
                fill="none"
                stroke="var(--brand-secondary)"
                strokeWidth={3}
                strokeDasharray="7 7"
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
          )}
          {bucket && hasLine && bucket.secondary != null && (
            <span
              className="absolute size-3.5 -translate-x-1/2 translate-y-1/2 rounded-full border-[3px] border-white bg-brand-secondary"
              style={{ left: `${centre}%`, bottom: `${(bucket.secondary / lineTop) * 100}%` }}
            />
          )}
        </div>

        {/* Dates. */}
        <div aria-hidden className="absolute inset-x-0 bottom-0 flex">
          {buckets.map((b, i) => (
            <span key={i} className="relative h-6 flex-1">
              {(i % labelEvery === 0 || i === active) && (
                <span
                  className={cn(
                    'absolute top-0 left-1/2 flex h-6 -translate-x-1/2 items-center rounded-full px-2.5 whitespace-nowrap ring-1 ring-transparent transition-[color,box-shadow] duration-150 ease-out',
                    b.future && 'opacity-50',
                    i === active
                      ? 'z-10 bg-white font-semibold text-foreground ring-foreground/30'
                      : i % labelEveryNarrow !== 0
                        ? '@max-[640px]:hidden'
                        : longLabels && i % 2 === 1 && '@max-[440px]:hidden',
                  )}
                >
                  {b.label}
                  {/* Under a month only: under a day or an hour, the paler bar says it. */}
                  {b.partial && (columnDays(i, buckets) ?? 0) >= 28 && (
                    <span className="@max-[560px]:hidden">&nbsp;so far</span>
                  )}
                </span>
              )}
            </span>
          ))}
        </div>

        {/* Flags for decisions already made, standing on the bars, and the card. */}
        <div className="pointer-events-none absolute inset-x-0" style={{ top, bottom: BOTTOM_PX }}>
          {markers.map(m => {
            const at = (m.index + 0.5) / count
            // The flag stays put; its label slides out towards the side with room.
            const toLeft = at > 0.5
            const titles =
              m.titles.length > MAX_TITLES
                ? [...m.titles.slice(0, MAX_TITLES - 1), `${m.titles.length - MAX_TITLES + 1} more`]
                : m.titles
            return (
              <Pressable
                key={m.key}
                data-flag={m.index}
                onClick={e => {
                  e.stopPropagation()
                  onMarkerClick?.(m.key)
                }}
                aria-label={`Open ${m.titles.length > 1 ? `${m.titles.length} decisions` : `decision: ${m.titles[0]}`}`}
                className={cn(
                  'group/flag pointer-events-auto absolute flex items-end rounded-xl bg-foreground text-xs font-medium text-white ring-2 ring-white hover:z-30 hover:shadow-[0_12px_28px_-8px_rgba(27,27,27,0.4)] focus-visible:z-30 focus-visible:ring-primary',
                  toLeft && 'flex-row-reverse',
                )}
                style={{
                  ...(toLeft
                    ? { right: `calc(${(1 - at) * 100}% - ${FLAG_PX / 2}px)` }
                    : { left: `calc(${at * 100}% - ${FLAG_PX / 2}px)` }),
                  bottom: `calc(${barHeight(m.index)}% + ${GAP_PX}px)`,
                }}
              >
                <span className="flex size-6 shrink-0 items-center justify-center text-[11px] font-semibold">
                  {m.titles.length > 1 ? (
                    m.titles.length
                  ) : (
                    <FlagBanner size={12} weight="fill" aria-hidden />
                  )}
                </span>
                <span
                  aria-hidden
                  className="grid grid-cols-[0fr] grid-rows-[0fr] opacity-0 transition-[grid-template-columns,grid-template-rows,opacity] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover/flag:grid-cols-[1fr] group-hover/flag:grid-rows-[1fr] group-hover/flag:opacity-100 motion-reduce:transition-none"
                >
                  <span className="min-h-0 min-w-0 overflow-hidden">
                    <span
                      className={cn(
                        'block w-max max-w-[200px] text-left @max-[640px]:max-w-[120px]',
                        toLeft ? 'pl-3' : 'pr-3',
                      )}
                    >
                      {titles.map((t, n) => (
                        <span key={n} className="block h-6 truncate leading-6">
                          {t}
                        </span>
                      ))}
                    </span>
                  </span>
                </span>
              </Pressable>
            )
          })}

          {onAdd && active !== null && (
            <Pressable
              key={active}
              data-add={active}
              // Keyboards reach the same thing through the graph's menu.
              tabIndex={-1}
              onClick={() => onAdd(buckets[active]!.start)}
              aria-label={`Mark a decision, ${columnTitle(active, buckets)}`}
              title="Mark a decision"
              className="pointer-events-auto absolute z-10 flex size-5 -translate-x-1/2 items-center justify-center rounded-full bg-white text-foreground ring-1 ring-foreground/30 before:absolute before:-inset-1.5 hover:bg-foreground hover:text-white starting:scale-90 starting:opacity-0"
              style={{
                left: `${centre}%`,
                bottom: `calc(${barHeight(active)}% + ${plusLift}px)`,
              }}
            >
              <Plus size={10} weight="bold" aria-hidden />
            </Pressable>
          )}

          {card !== null && (
            <motion.div
              aria-hidden
              style={{ x: cardX, y: cardTop }}
              className="absolute bottom-0 left-0 z-20"
            >
              <div
                onTransitionEnd={e => {
                  if (e.target === e.currentTarget && !cardOpen) setCardFor(null)
                }}
                className={cn(
                  'flex flex-col rounded-[20px] bg-white p-3 text-[13px] @max-[640px]:px-2.5 @max-[640px]:text-xs text-foreground shadow-[0_2px_4px_rgba(27,27,27,0.04),0_16px_40px_-10px_rgba(27,27,27,0.25)] ring-1 ring-foreground/[0.07] transition-[opacity,scale] duration-150 ease-out starting:scale-95 starting:opacity-0',
                  !cardOpen && 'scale-[0.97] opacity-0',
                )}
                style={{ width: cardWidth, height: cardHeight }}
              >
                <p aria-hidden className="h-6 truncate text-xs leading-5 whitespace-nowrap text-muted-foreground">
                  {columnTitle(card, buckets)}
                </p>
                <p aria-hidden className="flex h-6 items-center gap-1.5">
                  <span className="flex w-3.5 shrink-0 justify-center">
                    <BarMark />
                  </span>
                  <span className="min-w-0 truncate">{barName}</span>
                  <span className="ml-auto shrink-0 font-semibold whitespace-nowrap">
                    {cardText(buckets[card]!.total, barText(buckets[card]!.total), barUnit)}
                  </span>
                </p>
                {hasLine && (
                  <p aria-hidden className="flex h-6 items-center gap-1.5">
                    <LineMark />
                    <span className="min-w-0 truncate">{lineName}</span>
                    <span className="ml-auto shrink-0 font-semibold whitespace-nowrap">
                      {cardText(
                        buckets[card]!.secondary ?? null,
                        lineText(buckets[card]!.secondary ?? null),
                        lineUnit,
                      )}
                    </span>
                  </p>
                )}
              </div>
            </motion.div>
          )}
        </div>
      </div>

      <table className="sr-only">
        <caption>{hasLine ? `${barName} and ${lineName}` : barName}</caption>
        <tbody>
          {buckets.map((b, i) => (
            <tr key={i}>
              <th scope="row">{columnTitle(i, buckets)}</th>
              <td>{barText(b.total)}</td>
              {hasLine && <td>{lineText(b.secondary ?? null)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
