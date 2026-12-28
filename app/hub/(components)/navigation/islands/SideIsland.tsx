'use client'

/**
 * Floating left menu. Rests as a column of icons and widens to show the
 * labels on hover or keyboard focus. It lies over the page, so the page
 * never moves. Icons stay put while it grows.
 */

import { Fragment } from 'react'
import Image from 'next/image'
import { motion, useReducedMotion } from 'framer-motion'
import type { Icon } from '@phosphor-icons/react'
import { DATABERRY_LOGO_PATH } from '@/constants/brand'
import { cn } from '@/lib/utils'
import { Pressable } from '@/components/ui/Pressable'
import { ISLAND_SPRING, ISLAND_SURFACE_LIGHT, useGrow } from './Island'

export interface SideIslandItem {
  id: string
  label: string
  icon: Icon
}

const ROW_PX = 44
const GAP_PX = 4
const DIVIDER_PX = 9
const REST_WIDTH_PX = ROW_PX + 12
const GROWN_WIDTH_PX = 224

/** A round island as wide as the resting menu, for one thing in a corner. */
export function CircleIsland({
  label,
  onClick,
  children,
}: {
  label: string
  /** Without it there's nothing to press. */
  onClick?: () => void
  children: React.ReactNode
}) {
  const style = { width: REST_WIDTH_PX, height: REST_WIDTH_PX }
  const look = cn(ISLAND_SURFACE_LIGHT, 'flex items-center justify-center rounded-full')
  if (!onClick)
    return (
      <div role="img" aria-label={label} style={style} className={look}>
        {children}
      </div>
    )
  return (
    <Pressable
      onClick={onClick}
      aria-label={label}
      title={label}
      style={style}
      className={cn(look, 'text-foreground/65 hover:text-foreground')}
    >
      {children}
    </Pressable>
  )
}

/** Databerry's logo; goes home, or just shows on the home page itself. */
export function LogoIsland({ onHome }: { onHome?: () => void }) {
  return (
    <CircleIsland label={onHome ? 'All projects' : 'Databerry'} onClick={onHome}>
      <Image src={DATABERRY_LOGO_PATH} alt="" width={36} height={36} />
    </CircleIsland>
  )
}

export function SideIsland({
  items,
  footerItems = [],
  activeId,
  onSelect,
  className,
}: {
  items: readonly SideIslandItem[]
  /** Shown below a divider. */
  footerItems?: readonly SideIslandItem[]
  activeId: string | null
  onSelect: (id: string) => void
  className?: string
}) {
  const { grown, grow, shrink } = useGrow()
  const reduced = useReducedMotion()
  const spring = reduced ? { duration: 0 } : ISLAND_SPRING
  const all = [...items, ...footerItems]
  const activeIndex = all.findIndex(i => i.id === activeId)
  const activeY =
    activeIndex * (ROW_PX + GAP_PX) + (activeIndex >= items.length ? DIVIDER_PX + GAP_PX : 0)

  return (
    <motion.nav
      aria-label="Project"
      initial={false}
      animate={{ width: grown ? GROWN_WIDTH_PX : REST_WIDTH_PX }}
      transition={spring}
      onPointerEnter={e => e.pointerType === 'mouse' && grow()}
      onPointerLeave={() => shrink()}
      onFocus={e => e.target.matches(':focus-visible') && grow(true)}
      onBlur={e => !e.currentTarget.contains(e.relatedTarget) && shrink()}
      className={cn(ISLAND_SURFACE_LIGHT, 'overflow-hidden rounded-[28px] p-1.5', className)}
    >
      <div className="relative flex flex-col" style={{ gap: GAP_PX }}>
        {activeIndex >= 0 && (
          <motion.span
            aria-hidden
            initial={false}
            animate={{ y: activeY }}
            transition={spring}
            className="absolute inset-x-0 top-0 rounded-full bg-foreground"
            style={{ height: ROW_PX }}
          />
        )}
        {all.map(({ id, label, icon: ItemIcon }, index) => {
          const active = id === activeId
          return (
            <Fragment key={id}>
              {index > 0 && index === items.length && (
                <div
                  aria-hidden
                  className="flex shrink-0 items-center px-2.5"
                  style={{ height: DIVIDER_PX }}
                >
                  <span className="h-px w-full bg-stroke" />
                </div>
              )}
              {/* The active row's highlight slides on its own, so rows don't shrink when pressed. */}
              <Pressable
                press="none"
                aria-current={active ? 'page' : undefined}
                onClick={() => onSelect(id)}
                style={{ height: ROW_PX }}
                className={cn(
                  'relative flex w-full items-center rounded-full text-left',
                  active
                    ? 'text-white'
                    : 'text-foreground/65 hover:bg-hover-fill/70 hover:text-foreground',
                  'focus-visible:ring-inset',
                )}
              >
                <span
                  className="flex shrink-0 items-center justify-center"
                  style={{ width: ROW_PX }}
                >
                  <ItemIcon size={20} weight={active ? 'fill' : 'regular'} aria-hidden />
                </span>
                <motion.span
                  initial={false}
                  animate={{ opacity: grown ? 1 : 0, x: grown ? 0 : -6 }}
                  transition={reduced ? { duration: 0 } : { duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
                  className="pr-4 text-sm font-medium whitespace-nowrap"
                >
                  {label}
                </motion.span>
              </Pressable>
            </Fragment>
          )
        })}
      </div>
    </motion.nav>
  )
}
