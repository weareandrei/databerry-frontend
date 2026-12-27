'use client'

/**
 * Building blocks for the floating navigation: a dark pill that hugs its
 * content and grows when there is more to show.
 *
 * Every part that grows shares `ISLAND_SPRING`, so the pill, its sections
 * and its labels move as one thing. Springs keep their speed when reversed,
 * so leaving halfway through never jumps.
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { cn } from '@/lib/utils'
import { Pressable, pressable, type PressableProps } from '@/components/ui/Pressable'

export const ISLAND_SPRING = { type: 'spring', duration: 0.45, bounce: 0.1 } as const

export const ISLAND_SURFACE =
  'bg-foreground/92 text-white backdrop-blur-xl ring-1 ring-inset ring-white/10 ' +
  'shadow-[0_14px_32px_-10px_rgba(27,27,27,0.4),0_2px_6px_rgba(27,27,27,0.12)]'

/** The light version: for an island beside the content rather than over it. */
export const ISLAND_SURFACE_LIGHT =
  'bg-white text-foreground ring-1 ring-inset ring-foreground/[0.06] ' +
  'shadow-[0_12px_28px_-12px_rgba(27,27,27,0.18),0_1px_3px_rgba(27,27,27,0.05)]'

/** A dropdown that opens from a dark island. The variables recolour the menu's own parts. */
export const ISLAND_MENU = cn(
  ISLAND_SURFACE,
  'rounded-[20px] p-1.5 [&_[data-slot=dropdown-menu-item]]:rounded-[14px] [&_[data-slot=dropdown-menu-item]]:px-2.5',
  '[--accent:rgb(255_255_255/0.1)] [--accent-foreground:#fff] [--border:rgb(255_255_255/0.12)] [--destructive:#ff9b8a]',
)

/** Focus ring for controls inside an island (inset, so clipping can't cut it). */
export const ISLAND_FOCUS =
  'outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/70'

/** How a round icon button inside an island looks, without the root's behaviour. */
const ISLAND_ICON_LOOK = cn(
  'flex size-10 shrink-0 items-center justify-center rounded-full text-white/70',
  'hover:bg-white/10 hover:text-white',
  'disabled:opacity-35 disabled:hover:bg-transparent',
  ISLAND_FOCUS,
)

/**
 * The classes of `IslandIconButton`, for an element that renders its own
 * button (a menu trigger). Anything else: use `IslandIconButton`.
 */
export const ISLAND_ICON_BUTTON = cn(pressable(), ISLAND_ICON_LOOK)

/** Round icon button inside an island. Give it an `aria-label`. */
export function IslandIconButton({ className, ...props }: PressableProps) {
  return <Pressable className={cn(ISLAND_ICON_LOOK, className)} {...props} />
}

/** Passing over an island shouldn't open it; leaving for a moment shouldn't close it. */
const OPEN_DELAY_MS = 70
const CLOSE_DELAY_MS = 240

/** Open / closed state with a little hover patience on both ends. */
export function useGrow() {
  const [grown, setGrown] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const set = useCallback((next: boolean, delay: number) => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => setGrown(next), delay)
  }, [])

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current)
    },
    [],
  )

  return {
    grown,
    grow: useCallback((now = false) => set(true, now ? 0 : OPEN_DELAY_MS), [set]),
    shrink: useCallback((now = false) => set(false, now ? 0 : CLOSE_DELAY_MS), [set]),
  }
}

/** A stretch of the island that slides open to its natural width. */
export function IslandReveal({
  open,
  children,
  className,
}: {
  open: boolean
  children: React.ReactNode
  className?: string
}) {
  const reduced = useReducedMotion()
  return (
    <motion.div
      initial={false}
      animate={{ width: open ? 'auto' : 0, opacity: open ? 1 : 0 }}
      transition={
        reduced ? { duration: 0 } : { ...ISLAND_SPRING, opacity: { duration: 0.2, ease: 'easeOut' } }
      }
      // Closed parts can't be clicked, tabbed to or read out.
      inert={!open}
      className="shrink-0 overflow-hidden"
    >
      <div className={cn('flex w-max items-center', className)}>{children}</div>
    </motion.div>
  )
}

export function IslandDivider() {
  return <span aria-hidden className="mx-1.5 h-5 w-px shrink-0 bg-white/15" />
}
