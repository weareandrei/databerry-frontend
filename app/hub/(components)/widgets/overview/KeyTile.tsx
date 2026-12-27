'use client'

/**
 * One small value in the row at the top of Overview. Every tile is the same
 * height; `look` picks how it shows its value.
 */

import { useState } from 'react'
import { CaretDoubleDown, CaretDoubleUp, CaretRight, Star } from '@phosphor-icons/react'
import { InfoHint } from '@/components/ui/info-hint'
import { cn } from '@/lib/utils'
import { Pressable } from '@/components/ui/Pressable'
import type { KeyChange } from './keyChange'

interface KeyTileCard {
  value: string
  name: string
  icon?: React.ReactNode
}

export type KeyTileData = {
  id: string
  label: string
  /** What the number means, behind an "i" beside the label. */
  hint?: string
} & (
  | { look: 'number'; value: string; change: KeyChange | null }
  | { look: 'stat'; value: string; change: KeyChange | null; live?: boolean }
  | { look: 'trend'; value: string; change: KeyChange | null; points: readonly number[] }
  /** A short ranking, one at a time; the first one leads. */
  | {
      look: 'card'
      dark?: boolean
      items: readonly KeyTileCard[]
    }
)

/** The tiles one tool can fill. */
export interface KeyTileGroup {
  /** Connection type; `null` is the website itself. */
  tool: string | null
  tiles: KeyTileData[]
}

const KEY_TILE_HEIGHT = 'h-[104px]'

const TILE = cn(KEY_TILE_HEIGHT, 'relative flex rounded-2xl border border-stroke bg-white text-left text-foreground')
const LABEL = 'text-[13px] leading-5 font-medium whitespace-nowrap text-muted-foreground'

/** `preview`: only a picture of the tile, with nothing in it to click. */
export function KeyTile({ tile, preview = false }: { tile: KeyTileData; preview?: boolean }) {
  switch (tile.look) {
    case 'number':
      return (
        <div className={cn(TILE, 'w-max flex-col justify-between px-4 py-3')}>
          <p className={cn(LABEL, 'flex items-center gap-1')}>
            {tile.label}
            <Hint tile={tile} preview={preview} />
          </p>
          <p className="text-[26px] leading-8 font-semibold tracking-[-0.03em] tabular-nums">{tile.value}</p>
          <ChangeText change={tile.change} />
        </div>
      )

    case 'stat':
      return (
        <div
          className={cn(
            TILE,
            'w-max min-w-[104px] flex-col items-center px-3.5 py-3',
            tile.live || tile.change ? 'justify-between' : 'justify-center gap-2.5',
          )}
        >
          <p className="flex items-center gap-1.5 text-[13px] leading-5 font-medium whitespace-nowrap">
            {tile.label}
            {tile.live && <span aria-hidden className="size-1.5 rounded-full bg-emerald-500" />}
            <Hint tile={tile} preview={preview} />
          </p>
          <p className="flex h-7 items-center rounded-full bg-hover-fill px-3 text-sm font-semibold tabular-nums">
            {tile.value}
          </p>
          {tile.live ? (
            <p className="text-xs leading-4 text-muted-foreground">Right now</p>
          ) : (
            tile.change && <ChangeText change={tile.change} />
          )}
        </div>
      )

    case 'trend': {
      const max = Math.max(...tile.points, 1)
      return (
        <div className={cn(TILE, 'w-max gap-5 px-4 py-3')}>
          <div className="flex flex-col justify-between">
            <p className={cn(LABEL, 'flex items-center gap-1')}>
              {tile.label}
              <Hint tile={tile} preview={preview} />
            </p>
            <p className="text-xl leading-7 font-semibold tracking-[-0.02em] tabular-nums">{tile.value}</p>
            <ChangeText change={tile.change} />
          </div>
          <div aria-hidden className="flex w-[84px] items-end gap-[3px]">
            {tile.points.map((p, i) => (
              <span
                key={i}
                className="min-h-[3px] flex-1 rounded-[3px] bg-primary"
                style={{ height: `${(p / max) * 100}%` }}
              />
            ))}
          </div>
        </div>
      )
    }

    case 'card':
      return <CardTile tile={tile} preview={preview} />
  }
}

/** The tile's explanation; a picture of the tile in the picker has none. */
function Hint({ tile, preview }: { tile: KeyTileData; preview: boolean }) {
  if (!tile.hint || preview) return null
  return (
    <InfoHint label={`About ${tile.label}`}>
      <p>{tile.hint}</p>
    </InfoHint>
  )
}

function CardTile({
  tile,
  preview,
}: {
  tile: Extract<KeyTileData, { look: 'card' }>
  preview: boolean
}) {
  const [at, setAt] = useState(0)
  const count = tile.items.length
  // Other dates can bring a shorter list.
  const index = at % Math.max(count, 1)
  // Nothing in this period: the tile stays, so the row doesn't jump.
  const item: KeyTileCard = tile.items[index] ?? { value: '–', name: 'Nothing yet' }
  const next = tile.items[(index + 1) % count] ?? item
  const quiet = tile.dark ? 'text-white/60' : 'text-muted-foreground'

  return (
    <div className={cn('relative w-[168px]', KEY_TILE_HEIGHT)}>
      {/* The rest of the pile. */}
      {count > 1 && (
        <span
          aria-hidden
          className={cn(
            'absolute inset-x-3 -inset-y-[5px] rounded-2xl',
            tile.dark ? 'bg-brand-secondary/35' : 'bg-brand-secondary/15',
          )}
        />
      )}
      <div
        className={cn(
          TILE,
          'flex-col justify-between px-3.5 py-3',
          tile.dark && 'bg-foreground text-white',
          // The picker is dark too: there it needs an edge.
          tile.dark && (preview ? 'border-white/25' : 'border-foreground'),
        )}
      >
        <p className={cn(LABEL, quiet, 'flex items-center justify-between')}>
          <span className="flex items-center gap-1">
            {tile.label}
            <Hint tile={tile} preview={preview} />
          </span>
          {tile.dark && <Star size={15} aria-hidden />}
        </p>
        <div key={index} className="contents" aria-live={preview ? undefined : 'polite'}>
          <p className="text-lg leading-6 font-semibold tracking-[-0.02em] tabular-nums transition-opacity duration-200 ease-out starting:opacity-0">
            {item.value}
          </p>
          <p className="flex h-6 items-center gap-1.5 pr-8 text-[13px] font-medium transition-opacity duration-200 ease-out starting:opacity-0">
            {item.icon}
            <span className="truncate">{item.name}</span>
          </p>
        </div>
        {count > 1 && !preview && (
          <Pressable
            onClick={() => setAt(index + 1)}
            aria-label={`Next: ${next.name}`}
            title={`${index + 1} of ${count}`}
            className={cn(
              'absolute right-3 bottom-3 flex size-6 items-center justify-center rounded-lg',
              // Bigger to hit than it looks.
              'before:absolute before:-inset-2',
              tile.dark ? 'bg-white text-foreground hover:bg-white/85' : 'bg-surface hover:bg-hover-fill',
            )}
          >
            <CaretRight size={11} weight="bold" aria-hidden />
          </Pressable>
        )}
      </div>
    </div>
  )
}

export function ChangeText({ change }: { change: KeyChange | null }) {
  if (!change) return <p className="h-4" />
  const Arrow = change.percent > 0 ? CaretDoubleUp : CaretDoubleDown
  return (
    <p
      className={cn(
        'flex h-4 items-center gap-1 text-xs font-semibold tabular-nums',
        change.percent === 0 ? 'text-muted-foreground' : change.good ? 'text-emerald-700' : 'text-red-700',
      )}
    >
      {change.percent !== 0 && (
        <Arrow size={11} weight="bold" aria-label={change.percent > 0 ? 'Up' : 'Down'} />
      )}
      {Math.abs(change.percent)}%
    </p>
  )
}
