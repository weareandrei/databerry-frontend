'use client'

/**
 * Overview's top row: the fixed numbers (`lead`), then the tiles people
 * picked. All of it scrolls sideways together when there's more than fits;
 * only the plus at the end stays put.
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import { CaretLeft, CaretRight, Plus } from '@phosphor-icons/react'
import { cn } from '@/lib/utils'
import { Pressable } from '@/components/ui/Pressable'
import { KeyTile, type KeyTileData } from './KeyTile'

const stillness = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function KeyTilesRow({
  lead,
  tiles,
  editing,
  onEdit,
}: {
  lead: React.ReactNode
  tiles: readonly KeyTileData[]
  /** Tiles are being picked right now, so more of them means one was just added. */
  editing: boolean
  onEdit: () => void
}) {
  const list = useRef<HTMLDivElement>(null)
  const [more, setMore] = useState({ left: false, right: false })

  const look = useCallback(() => {
    const el = list.current
    if (!el) return
    const left = el.scrollLeft > 2
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 2
    setMore(m => (m.left === left && m.right === right ? m : { left, right }))
  }, [])

  useEffect(() => {
    look()
    if (!list.current) return
    const observer = new ResizeObserver(look)
    observer.observe(list.current)
    return () => observer.disconnect()
  }, [look, lead, tiles])

  // A new tile lands at the end: show it.
  const shown = useRef(tiles.length)
  useEffect(() => {
    const el = list.current
    if (el && editing && tiles.length > shown.current)
      el.scrollTo({ left: el.scrollWidth, behavior: stillness() ? 'auto' : 'smooth' })
    shown.current = tiles.length
  }, [tiles.length, editing])

  const turn = (direction: 1 | -1) => {
    const el = list.current
    el?.scrollBy({
      left: direction * Math.max(180, el.clientWidth * 0.75),
      behavior: stillness() ? 'auto' : 'smooth',
    })
  }

  return (
    <div className="flex items-center gap-3">
      <div className={cn('relative min-w-0', tiles.length === 0 && 'mr-1 @4xl:mr-5')}>
        <div
          ref={list}
          onScroll={look}
          // Room for the piles, which stick out a little; the margin takes it back.
          className="-my-2 flex items-center gap-4 overflow-x-auto overscroll-x-contain py-2 [scrollbar-width:none] @4xl:gap-8"
        >
          <div className="shrink-0">{lead}</div>
          {tiles.length > 0 && (
            <ul aria-label="Your numbers" className="flex shrink-0 gap-3">
              {tiles.map(t => (
                <li key={t.id} className="shrink-0">
                  <KeyTile tile={t} />
                </li>
              ))}
            </ul>
          )}
        </div>
        <Turn side="left" on={more.left} onClick={() => turn(-1)} />
        <Turn side="right" on={more.right} onClick={() => turn(1)} />
      </div>
      <Pressable
        press="subtle"
        onClick={onEdit}
        aria-label="Edit numbers"
        title="Edit numbers"
        // Always a square: as tall as the tiles, smaller on phones to leave them room.
        className="flex size-16 shrink-0 @md:size-[104px] items-center justify-center rounded-2xl bg-surface text-muted-foreground hover:bg-hover-fill hover:text-foreground"
      >
        <Plus size={20} weight="bold" aria-hidden />
      </Pressable>
    </div>
  )
}

function Turn({ side, on, onClick }: { side: 'left' | 'right'; on: boolean; onClick: () => void }) {
  const Icon = side === 'left' ? CaretLeft : CaretRight
  return (
    <div
      inert={!on}
      className={cn(
        'pointer-events-none absolute inset-y-0 flex w-20 items-center from-white via-white/80 to-transparent',
        'transition-opacity duration-150 ease-out',
        side === 'left' ? 'left-0 justify-start bg-linear-to-r' : 'right-0 justify-end bg-linear-to-l',
        !on && 'opacity-0',
      )}
    >
      <Pressable
        onClick={onClick}
        aria-label={side === 'left' ? 'Show earlier numbers' : 'Show more numbers'}
        className={cn(
          'relative flex size-8 items-center justify-center rounded-full border border-stroke bg-white text-foreground',
          'shadow-[0_2px_8px_-2px_rgba(27,27,27,0.16)] before:absolute before:-inset-1.5 hover:bg-surface',
          on && 'pointer-events-auto',
        )}
      >
        <Icon size={13} weight="bold" aria-hidden />
      </Pressable>
    </div>
  )
}
