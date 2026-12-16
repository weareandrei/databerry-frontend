'use client'

/**
 * The parts of a ranked list row with mini-bars — `label … ▮▮▮ 12` — shared
 * by the overview's Sources list and the Google searches card, so the two
 * always look the same.
 */

import { motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { CaretLeft, CaretRight } from '@phosphor-icons/react'

const BAR_WIDTH = 7
const BAR_GAP = 2
const BAR_HEIGHT = 18
const BAR_STEP = BAR_WIDTH + BAR_GAP
/** Share of the slot left empty beside the biggest row. */
const LEFT_BREATHING_RATIO = 0.15
/** Never zero bars — a listed row always has something. */
export const BAR_MIN = 1

export function useElementWidth<T extends HTMLElement>(): [React.RefObject<T | null>, number] {
  const ref = useRef<T | null>(null)
  const [width, setWidth] = useState(0)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    // Seed with the current width (ResizeObserver may skip the first paint).
    setWidth(el.clientWidth)
    const ro = new ResizeObserver(entries => {
      for (const entry of entries) setWidth(Math.round(entry.contentRect.width))
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  return [ref, width]
}

/** Bars per row: as many as fit for the biggest value, the rest to scale. */
export function computeBarCounts<T>(
  items: T[],
  slotWidth: number,
  keyOf: (item: T) => string,
  valueOf: (item: T) => number,
): Map<string, number> {
  const out = new Map<string, number>()
  const max = items.reduce((m, item) => Math.max(m, valueOf(item)), 0)
  if (slotWidth <= 0 || max <= 0) return out

  const usable = slotWidth * (1 - LEFT_BREATHING_RATIO)
  const leaderBars = Math.max(BAR_MIN, Math.floor((usable + BAR_GAP) / BAR_STEP))
  for (const item of items) {
    out.set(keyOf(item), Math.max(BAR_MIN, Math.round((valueOf(item) / max) * leaderBars)))
  }
  return out
}

export function MiniBars({
  count,
  color,
  active = false,
  dimmed = false,
}: {
  count: number
  color: string
  /** The row is hovered. */
  active?: boolean
  dimmed?: boolean
}) {
  return (
    <div
      className="flex shrink-0 items-end justify-end"
      style={{ gap: `${BAR_GAP}px` }}
      aria-hidden
    >
      {Array.from({ length: count }).map((_, i) => (
        <motion.span
          key={i}
          animate={{
            scaleY: active && !dimmed ? 1.1 : 1,
            filter: active && !dimmed ? 'brightness(0.9)' : 'brightness(1)',
            opacity: dimmed ? 0.35 : 1,
          }}
          transition={{ duration: 0.15, ease: 'easeOut' }}
          className="block rounded-[2px]"
          style={{
            width: BAR_WIDTH,
            height: BAR_HEIGHT,
            backgroundColor: color,
            transformOrigin: 'bottom',
          }}
        />
      ))}
    </div>
  )
}

interface BarListPagerProps {
  page: number
  totalPages: number
  onPrev: () => void
  onNext: () => void
}

export function BarListPager({ page, totalPages, onPrev, onNext }: BarListPagerProps) {
  const atStart = page <= 1
  const atEnd = page >= totalPages
  return (
    <div className="flex items-center justify-end gap-2 pt-1 text-xs text-foreground">
      <button
        type="button"
        onClick={onPrev}
        disabled={atStart}
        aria-label="Previous page"
        className="inline-flex size-6 cursor-pointer items-center justify-center rounded-md border border-stroke bg-white text-foreground transition-colors hover:bg-hover-fill disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-white"
      >
        <CaretLeft size={11} weight="bold" />
      </button>
      <span className="tabular-nums select-none text-muted-foreground">
        Page {page} of {totalPages}
      </span>
      <button
        type="button"
        onClick={onNext}
        disabled={atEnd}
        aria-label="Next page"
        className="inline-flex size-6 cursor-pointer items-center justify-center rounded-md border border-stroke bg-white text-foreground transition-colors hover:bg-hover-fill disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-white"
      >
        <CaretRight size={11} weight="bold" />
      </button>
    </div>
  )
}
