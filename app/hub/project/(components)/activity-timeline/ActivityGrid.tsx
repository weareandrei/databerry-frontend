'use client'

/**
 * The activity grid: one row per day, time of day across the top. Page
 * visits are a strip along the bottom of a row, each slice of the day
 * shaded by how many visits it had; everything else — payments, sign-ups,
 * custom events — is a dot. Markers that would overlap at the current
 * zoom group into a count bubble; clicking one zooms in on it.
 *
 * Zoom: Ctrl/⌘ + scroll (or a trackpad pinch) around the cursor, or the
 * +/− control. Only markers inside the visible window are rendered, so a
 * zoomed-in month stays light.
 */

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ArrowsInLineHorizontal, Minus, Plus } from '@phosphor-icons/react'
import type { PersonRow } from '@/lib/api'
import { cn } from '@/lib/utils'
import {
  clusterPoints,
  dayKeyOf,
  HOUR_MS,
  bucketVisits,
  tickStepMs,
  type DayMarks,
  type DayRow,
  type PointCluster,
  type VisitSpan,
} from './activityLayout'
import { ActivityTooltip, type HoverSubject, type HoverTarget } from './ActivityTooltip'
import { CATEGORY_STYLE, type DrawnCategory } from './activityStyle'
import { Button } from '@/components/ui/button'
import { Pressable } from '@/components/ui/Pressable'

const LABEL_W = 112
const HEADER_H = 32
const MIN_ZOOM = 1
const MAX_ZOOM = 96
/** Extra px rendered on each side of the visible window. */
const OVERSCAN_PX = 120

const clampZoom = (z: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z))

/** Rows fill the height for short ranges; long ranges scroll at 40px a day. */
function rowHeight(dayCount: number, viewportH: number) {
  const fill = viewportH > 0 ? Math.floor((viewportH - HEADER_H) / Math.max(1, dayCount)) : 0
  return Math.min(140, Math.max(40, fill))
}

const weekdayFmt = new Intl.DateTimeFormat(undefined, { weekday: 'short' })
const dateFmt = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' })
const tickFmt = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' })
const hourFmt = new Intl.DateTimeFormat(undefined, { hour: 'numeric' })

export function ActivityGrid({
  days,
  marksByDay,
  peopleById,
  onOpenPerson,
}: {
  days: DayRow[]
  marksByDay: Map<string, DayMarks>
  peopleById: Map<string, PersonRow>
  onOpenPerson: (person: PersonRow) => void
}) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const [viewportW, setViewportW] = useState(0)
  const [viewportH, setViewportH] = useState(0)
  const [zoom, setZoom] = useState(1)
  const [scrollLeft, setScrollLeft] = useState(0)
  const [hover, setHover] = useState<HoverTarget | null>(null)

  // Latest values for the native wheel listener and back-to-back zooms.
  const zoomRef = useRef(zoom)
  const viewportRef = useRef(viewportW)
  viewportRef.current = viewportW
  /** Keep time `t` (ms since midnight) at `offset` px into the track after the zoom lands. */
  const anchorRef = useRef<{ t: number; offset: number } | null>(null)

  const pxPerHour = viewportW > 0 ? (viewportW / 24) * zoom : 0
  const pxPerMs = pxPerHour / HOUR_MS
  const trackW = 24 * pxPerHour
  const rowH = rowHeight(days.length, viewportH)

  // Track width = scroller width minus the sticky day column.
  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const measure = () => {
      setViewportW(Math.max(0, el.clientWidth - LABEL_W))
      setViewportH(el.clientHeight)
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const zoomTo = useCallback((next: number, anchor?: { t: number; offset: number }) => {
    const el = scrollRef.current
    const vw = viewportRef.current
    if (!el || vw <= 0) return
    const target = clampZoom(next)
    if (target === zoomRef.current) return
    const offset = anchor?.offset ?? vw / 2
    const currentPxPerMs = ((vw / 24) * zoomRef.current) / HOUR_MS
    // Mid-gesture (previous zoom not painted yet) keep the pending anchor.
    const t = anchor?.t ?? anchorRef.current?.t ?? (el.scrollLeft + offset) / currentPxPerMs
    anchorRef.current = { t, offset }
    zoomRef.current = target
    setZoom(target)
  }, [])

  // After a zoom renders, scroll so the anchor time sits where it was.
  useLayoutEffect(() => {
    const el = scrollRef.current
    const anchor = anchorRef.current
    if (!el || !anchor) return
    anchorRef.current = null
    el.scrollLeft = Math.max(0, anchor.t * pxPerMs - anchor.offset)
    setScrollLeft(el.scrollLeft)
  }, [pxPerMs])

  // Ctrl/⌘ + wheel (and trackpad pinch, which arrives as ctrl+wheel) zooms
  // around the cursor. Needs a non-passive native listener to stop the
  // browser's own page zoom.
  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return
      e.preventDefault()
      const rect = el.getBoundingClientRect()
      const offset = Math.max(0, e.clientX - rect.left - LABEL_W)
      const delta = Math.max(-50, Math.min(50, e.deltaY))
      zoomTo(zoomRef.current * Math.exp(-delta * 0.0025), {
        t:
          anchorRef.current?.t ??
          (el.scrollLeft + offset) / (((viewportRef.current / 24) * zoomRef.current) / HOUR_MS),
        offset,
      })
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [zoomTo])

  // Scroll position drives what's rendered — throttled to one update a frame.
  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    let frame = 0
    const onScroll = () => {
      setHover(null)
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => setScrollLeft(el.scrollLeft))
    }
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      el.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(frame)
    }
  }, [])

  /** Zoom so `from`–`to` fills about half the view, centred. */
  const zoomToSpan = useCallback(
    (dayStart: number, from: number, to: number) => {
      const vw = viewportRef.current
      if (vw <= 0) return
      const span = Math.max(to - from, 10 * 60 * 1000)
      const fitPxPerMs = vw / 24 / HOUR_MS
      let next = (vw * 0.5) / span / fitPxPerMs
      if (next <= zoomRef.current * 1.05) next = zoomRef.current * 3
      zoomTo(next, { t: (from + to) / 2 - dayStart, offset: vw / 2 })
    },
    [zoomTo],
  )

  // Per-day grouping at this zoom.
  const layouts = useMemo(() => {
    const out = new Map<string, { clusters: PointCluster[]; spans: VisitSpan[] }>()
    if (pxPerMs <= 0) return { byDay: out, busiest: 1 }
    let busiest = 1
    for (const day of days) {
      const marks = marksByDay.get(day.key)
      if (!marks) continue
      out.set(day.key, {
        clusters: clusterPoints(marks.points, day.start, pxPerMs),
        spans: bucketVisits(marks.visits, day.start, pxPerMs),
      })
      for (const s of out.get(day.key)!.spans) busiest = Math.max(busiest, s.items.length)
    }
    return { byDay: out, busiest }
  }, [days, marksByDay, pxPerMs])

  const visFrom = scrollLeft - OVERSCAN_PX
  const visTo = scrollLeft + viewportW + OVERSCAN_PX
  const stepMs = pxPerHour > 0 ? tickStepMs(pxPerHour) : HOUR_MS
  const stepPx = stepMs * pxPerMs
  const ticks: number[] = []
  if (stepPx > 0) {
    const first = Math.max(0, Math.floor(visFrom / stepPx))
    const last = Math.min(Math.floor((24 * HOUR_MS) / stepMs), Math.ceil(visTo / stepPx))
    for (let i = first; i <= last; i++) ticks.push(i * stepMs)
  }

  const todayKey = dayKeyOf(new Date())
  const now = Date.now()

  const showHover = (target: HoverSubject, el: HTMLElement) => {
    const wrap = wrapRef.current?.getBoundingClientRect()
    const r = el.getBoundingClientRect()
    if (!wrap) return
    setHover({
      ...target,
      rect: { x: r.left - wrap.left + r.width / 2, y: r.top - wrap.top, w: wrap.width },
    })
  }

  const visibleHours = 24 / zoom
  const zoomLabel =
    visibleHours >= 1 ? `${Math.round(visibleHours)}h` : `${Math.max(1, Math.round(visibleHours * 60))}m`

  return (
    <div ref={wrapRef} className="relative flex min-h-0 flex-1 flex-col">
      <div
        ref={scrollRef}
        className="relative min-h-0 flex-1 overflow-auto overscroll-contain rounded-xl border border-stroke bg-white"
      >
        <div style={{ width: LABEL_W + trackW, minWidth: '100%' }}>
          {/* Time-of-day header */}
          <div
            className="sticky top-0 z-20 flex border-b border-stroke bg-white"
            style={{ height: HEADER_H }}
          >
            <div
              className="sticky left-0 z-10 shrink-0 border-r border-stroke bg-white"
              style={{ width: LABEL_W }}
            />
            <div className="relative" style={{ width: trackW }}>
              {ticks.map(t => (
                <span
                  key={t}
                  className="absolute top-1/2 -translate-y-1/2 pl-1.5 text-[11px] tabular-nums text-subtle"
                  style={{ left: t * pxPerMs }}
                >
                  {(stepMs >= HOUR_MS ? hourFmt : tickFmt).format(
                    new Date(2000, 0, 1).getTime() + t,
                  )}
                </span>
              ))}
            </div>
          </div>

          {days.map(day => {
            const layout = layouts.byDay.get(day.key)
            const marks = marksByDay.get(day.key)
            const total = (marks?.visits.length ?? 0) + (marks?.points.length ?? 0)
            const isToday = day.key === todayKey
            const weekend = day.date.getDay() === 0 || day.date.getDay() === 6
            return (
              <div
                key={day.key}
                className="flex border-b border-stroke/70 last:border-b-0"
                style={{ height: rowH }}
              >
                <div
                  className={cn(
                    'sticky left-0 z-10 flex shrink-0 flex-col justify-center border-r border-stroke px-3',
                    weekend ? 'bg-surface' : 'bg-white',
                  )}
                  style={{ width: LABEL_W }}
                >
                  <p
                    className={cn(
                      'text-xs font-medium leading-tight',
                      isToday ? 'text-primary' : 'text-foreground',
                    )}
                  >
                    {isToday ? 'Today' : weekdayFmt.format(day.date)}{' '}
                    <span className="font-normal text-muted-foreground">
                      {dateFmt.format(day.date)}
                    </span>
                  </p>
                  {rowH >= 56 && (
                    <p className="mt-0.5 text-[11px] tabular-nums text-subtle">
                      {total === 0 ? 'No activity' : `${total.toLocaleString()} events`}
                    </p>
                  )}
                </div>

                <div
                  className={cn('relative', weekend && 'bg-surface/50')}
                  style={{
                    width: trackW,
                    backgroundImage:
                      'linear-gradient(to right, var(--color-stroke) 1px, transparent 1px)',
                    backgroundSize: `${stepPx}px 100%`,
                  }}
                >
                  {/* Visits: one strip per day, pale where it's quiet, solid where it's busy. */}
                  {(layout?.spans.length ?? 0) > 0 && (
                    <div className="absolute inset-x-0 bottom-2 h-1.5 rounded-full bg-sky-500/[0.07]" />
                  )}
                  {layout?.spans
                    .filter(s => s.x + s.w >= visFrom && s.x <= visTo)
                    .map(span => (
                      <Pressable
                        key={span.key}
                        press="none"
                        aria-label={`${span.items.length} page ${span.items.length === 1 ? 'view' : 'views'}`}
                        onMouseEnter={e => showHover({ kind: 'visits', span }, e.currentTarget)}
                        onFocus={e => showHover({ kind: 'visits', span }, e.currentTarget)}
                        onMouseLeave={() => setHover(null)}
                        onBlur={() => setHover(null)}
                        onClick={() => {
                          const person =
                            span.items.length === 1
                              ? peopleById.get(span.items[0].personId)
                              : undefined
                          if (person) onOpenPerson(person)
                          else zoomToSpan(day.start, span.from, span.to)
                        }}
                        className={cn(
                          'absolute bottom-2 h-1.5 bg-sky-500 hover:!opacity-100',
                          MARK_FOCUS,
                          'focus-visible:ring-0 focus-visible:outline-sky-600',
                        )}
                        style={{
                          left: span.x,
                          width: span.w,
                          opacity: 0.18 + 0.82 * (span.items.length / layouts.busiest),
                        }}
                      />
                    ))}

                  {layout?.clusters
                    .filter(c => c.x >= visFrom && c.x <= visTo)
                    .map(cluster => (
                      <ClusterMarker
                        key={cluster.key}
                        cluster={cluster}
                        top={Math.round(rowH * 0.42)}
                        onHover={el => showHover({ kind: 'points', cluster }, el)}
                        onLeave={() => setHover(null)}
                        onClick={() => {
                          if (cluster.items.length === 1) {
                            const person = peopleById.get(cluster.items[0].event.personId)
                            if (person) onOpenPerson(person)
                          } else {
                            zoomToSpan(day.start, cluster.from, cluster.to)
                          }
                        }}
                      />
                    ))}

                  {isToday && now >= day.start && (
                    <div
                      aria-hidden
                      className="pointer-events-none absolute inset-y-0 w-px bg-primary/60"
                      style={{ left: (now - day.start) * pxPerMs }}
                    />
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Zoom control */}
      <div className="absolute bottom-3 right-3 z-30 flex items-center gap-0.5 rounded-full border border-stroke bg-white p-1 shadow-[0_6px_20px_-8px_rgba(27,27,27,0.25)]">
        <ZoomButton label="Zoom out" disabled={zoom <= MIN_ZOOM} onClick={() => zoomTo(zoom / 2)}>
          <Minus size={13} weight="bold" className="size-[13px]" />
        </ZoomButton>
        <span
          className="min-w-10 text-center text-[11px] font-medium tabular-nums text-muted-foreground"
          title="Time visible across the screen"
        >
          {zoomLabel}
        </span>
        <ZoomButton label="Zoom in" disabled={zoom >= MAX_ZOOM} onClick={() => zoomTo(zoom * 2)}>
          <Plus size={13} weight="bold" className="size-[13px]" />
        </ZoomButton>
        {zoom > MIN_ZOOM && (
          <ZoomButton label="Show the whole day" onClick={() => zoomTo(MIN_ZOOM)}>
            <ArrowsInLineHorizontal size={13} weight="bold" className="size-[13px]" />
          </ZoomButton>
        )}
      </div>

      {hover && <ActivityTooltip target={hover} peopleById={peopleById} />}
    </div>
  )
}

function ZoomButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string
  disabled?: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      pill
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="text-foreground"
    >
      {children}
    </Button>
  )
}

/** The browser's focus outline, for marks too small for a ring. */
const MARK_FOCUS = 'focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2'

/** A dot on the timeline; the white ring keeps it apart from its neighbours. */
const MARKER = cn(
  'absolute -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-white shadow-[0_1px_3px_rgba(27,27,27,0.25)]',
  'focus-visible:ring-white focus-visible:outline-foreground',
  MARK_FOCUS,
)

function ClusterMarker({
  cluster,
  top,
  onHover,
  onLeave,
  onClick,
}: {
  cluster: PointCluster
  top: number
  onHover: (el: HTMLElement) => void
  onLeave: () => void
  onClick: () => void
}) {
  const categories = new Set(cluster.items.map(i => i.event.category as DrawnCategory))
  const single = cluster.items.length === 1
  const only = categories.size === 1 ? [...categories][0] : null
  const common = {
    press: 'none' as const,
    onMouseEnter: (e: React.MouseEvent<HTMLButtonElement>) => onHover(e.currentTarget),
    onFocus: (e: React.FocusEvent<HTMLButtonElement>) => onHover(e.currentTarget),
    onMouseLeave: onLeave,
    onBlur: onLeave,
    onClick,
    style: { left: cluster.x, top },
  }

  if (single) {
    const event = cluster.items[0].event
    const isPayment = event.category === 'payment'
    return (
      <Pressable
        {...common}
        aria-label={event.label}
        className={cn(
          MARKER,
          'hover:scale-125',
          isPayment ? 'size-3' : 'size-2.5',
          CATEGORY_STYLE[event.category as DrawnCategory]?.dot ?? 'bg-zinc-400',
        )}
      />
    )
  }

  return (
    <Pressable
      {...common}
      aria-label={`${cluster.items.length} events — zoom in`}
      className={cn(
        MARKER,
        'flex h-5 min-w-5 cursor-zoom-in items-center justify-center px-1.5 text-[10px] font-semibold tabular-nums text-white hover:scale-110',
        only
          ? CATEGORY_STYLE[only].dot
          : 'bg-white text-foreground ring-1 ring-stroke shadow-[0_1px_3px_rgba(27,27,27,0.15)]',
      )}
    >
      {cluster.items.length > 99 ? '99+' : cluster.items.length}
    </Pressable>
  )
}
