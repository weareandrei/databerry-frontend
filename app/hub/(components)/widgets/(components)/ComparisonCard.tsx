'use client'

/**
 * "Who brings the most?" card: sources, countries, pages, searches.
 * A grey card with one white block per item. The icon at the top left
 * switches the blocks between rows (easy to read) and columns (easy to
 * compare); the same blocks move from one shape to the other.
 */

import { useMemo, useState, type ReactNode } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { TextAlignLeft } from '@phosphor-icons/react'
import { cn } from '@/lib/utils'
import { Pressable } from '@/components/ui/Pressable'

export interface ComparisonItem {
  id: string
  label: string
  value: number
  /** Without one, columns show the label instead. */
  icon?: ReactNode
  /** A second, quieter number next to the label, e.g. "412 clicks". */
  detail?: string
  /** Not a real answer ("direct", "other"): drawn hatched. */
  vague?: boolean
  /** Replaces the share of the total. */
  badge?: { text: string; tone: 'good' | 'bad'; title?: string }
}

type View = 'rows' | 'columns'

const MORPH = { type: 'spring', duration: 0.5, bounce: 0.12 } as const
/** Columns get unreadable past this; the rest becomes one "Other" column. */
const MAX_COLUMNS = 6
/** Room under the columns for their numbers. */
const COLUMN_FOOT_PX = 24

const HATCH =
  'repeating-linear-gradient(-55deg, #fff 0 5px, color-mix(in srgb, #fff 35%, transparent) 5px 9px)'

function percent(value: number, total: number): string {
  if (total <= 0) return '0%'
  const p = (value / total) * 100
  return p > 0 && p < 1 ? '<1%' : `${Math.round(p)}%`
}

export function ComparisonCard({
  header,
  aside,
  items,
  total,
  currency,
  emptyText = 'Nothing in this period.',
  loading = false,
  notice,
  actions,
  className,
}: {
  /** Title or tabs, next to the switch. */
  header: ReactNode
  /** Quiet summary across from it. */
  aside?: ReactNode
  /** Biggest first. */
  items: readonly ComparisonItem[]
  /** What the percentages are of. */
  total: number
  /** Set when the values are money. */
  currency?: string
  emptyText?: string
  loading?: boolean
  /** Shown instead of the items: what's wrong and how to fix it. */
  notice?: ReactNode
  /** A ⋮ menu, last in the header. */
  actions?: ReactNode
  className?: string
}) {
  const [view, setView] = useState<View>('rows')
  const [pointedId, setPointedId] = useState<string | null>(null)
  const reduced = useReducedMotion()
  const columns = view === 'columns'
  const write = (value: number, compact: boolean) =>
    value.toLocaleString('en-US', {
      ...(currency && { style: 'currency', currency }),
      ...(compact
        ? { notation: 'compact', maximumFractionDigits: 1 }
        : { maximumFractionDigits: 0 }),
    })

  const shown = useMemo(() => {
    if (!columns || items.length <= MAX_COLUMNS) return items
    const rest = items.slice(MAX_COLUMNS - 1)
    return [
      ...items.slice(0, MAX_COLUMNS - 1),
      {
        id: '__other',
        label: `${rest.length} others`,
        value: rest.reduce((n, i) => n + i.value, 0),
        vague: true,
      },
    ]
  }, [columns, items])

  const max = Math.max(1, ...shown.map(i => i.value))
  const pointed = shown.find(i => i.id === pointedId) ?? shown[0]
  const switchLabel = columns ? 'Show as rows' : 'Show as columns'

  return (
    <div
      className={cn('@container flex h-full min-h-0 flex-col gap-3 rounded-[20px] bg-surface p-3', className)}
    >
      <div className="flex min-h-9 shrink-0 items-center gap-3">
        <Pressable
          onClick={() => setView(columns ? 'rows' : 'columns')}
          aria-label={switchLabel}
          title={switchLabel}
          className="flex size-9 shrink-0 items-center justify-center rounded-xl text-foreground hover:bg-white"
        >
          {/* Lying lines are rows; stood up, they're columns. */}
          <TextAlignLeft
            size={20}
            aria-hidden
            className={cn(
              'transition-transform duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none',
              columns && '-rotate-90',
            )}
          />
        </Pressable>
        <div className="min-w-0 flex-1">{header}</div>
        {aside && (
          <div className="hidden shrink-0 pr-1 text-xs text-muted-foreground tabular-nums @md:block">
            {aside}
          </div>
        )}
        {actions && <div className="shrink-0 pr-1">{actions}</div>}
      </div>

      {loading ? (
        <div aria-hidden className="flex min-h-0 flex-1 animate-pulse flex-col gap-1.5 overflow-hidden">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="max-h-[76px] min-h-11 flex-1 rounded-[14px] bg-white/70" />
          ))}
        </div>
      ) : notice ? (
        <div className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto">{notice}</div>
      ) : shown.length === 0 ? (
        <p className="px-2 text-sm text-muted-foreground">{emptyText}</p>
      ) : (
        <ul
          onPointerLeave={() => setPointedId(null)}
          className={cn(
            'flex min-h-0 flex-1 gap-1.5',
            columns ? 'flex-row' : 'flex-col overflow-y-auto rounded-[14px]',
          )}
        >
          {shown.map(item => {
            const height = `${(item.value / max) * 100}%`
            return (
              <li
                key={item.id}
                onPointerEnter={() => setPointedId(item.id)}
                className={cn(
                  'relative min-w-0 flex-1',
                  !columns && 'max-h-[76px] min-h-11 shrink-0',
                )}
              >
                <div
                  className="absolute inset-x-0 top-0"
                  style={{ bottom: columns ? COLUMN_FOOT_PX : 0 }}
                >
                  <motion.span
                    aria-hidden
                    layout
                    // Only these may move the block; scrolling the page must not.
                    layoutDependency={`${view}:${columns ? height : ''}`}
                    transition={reduced ? { duration: 0 } : MORPH}
                    className={cn(
                      'absolute inset-x-0 bottom-0',
                      !item.vague && 'bg-white',
                    )}
                    style={{
                      borderRadius: 14,
                      height: columns ? height : '100%',
                      ...(item.vague && { backgroundImage: HATCH }),
                    }}
                  />
                </div>
                <motion.div
                  key={view}
                  initial={reduced ? false : { opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.2, delay: 0.12, ease: 'easeOut' }}
                  className="absolute inset-0"
                >
                  {columns ? (
                    <ColumnContent
                      item={item}
                      value={write(item.value, true)}
                      height={height}
                      dimmed={pointedId !== null && item.id !== pointedId}
                    />
                  ) : (
                    <RowContent
                      item={item}
                      value={write(item.value, false)}
                      share={percent(item.value, total)}
                    />
                  )}
                </motion.div>
              </li>
            )
          })}
        </ul>
      )}

      {/* Columns are too narrow for names: spell out the one pointed at. */}
      {columns && pointed && !loading && !notice && (
        <p className="flex shrink-0 items-baseline gap-2 px-1 text-sm" aria-hidden>
          <span className="min-w-0 truncate font-semibold text-foreground">{pointed.label}</span>
          <span className="shrink-0 text-muted-foreground tabular-nums">
            {write(pointed.value, false)} ·{' '}
            {pointed.badge?.text ?? percent(pointed.value, total)}
            {pointed.detail && ` · ${pointed.detail}`}
          </span>
        </p>
      )}
    </div>
  )
}

function RowContent({
  item,
  value,
  share,
}: {
  item: ComparisonItem
  value: string
  share: string
}) {
  return (
    <div className="flex h-full items-center gap-2.5 pr-2.5 pl-3.5">
      {item.icon && (
        <span className="flex size-5 shrink-0 items-center justify-center">{item.icon}</span>
      )}
      <span className="min-w-0 truncate text-sm text-foreground/65" title={item.label}>
        {item.label}
      </span>
      {item.detail && (
        <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{item.detail}</span>
      )}
      <span className="ml-auto shrink-0 text-sm font-semibold text-foreground tabular-nums">
        {value}
      </span>
      <span
        title={item.badge?.title}
        className={cn(
          'min-w-11 shrink-0 rounded-full px-2 py-1 text-center text-xs font-medium tabular-nums',
          !item.badge && 'bg-surface text-foreground',
          item.badge?.tone === 'good' && 'bg-emerald-50 text-emerald-700',
          item.badge?.tone === 'bad' && 'bg-red-50 text-red-700',
        )}
      >
        {item.badge?.text ?? share}
      </span>
    </div>
  )
}

function ColumnContent({
  item,
  value,
  height,
  dimmed,
}: {
  item: ComparisonItem
  value: string
  height: string
  dimmed: boolean
}) {
  return (
    <div
      className={cn(
        'flex h-full flex-col transition-opacity duration-150 ease-out',
        dimmed && 'opacity-45',
      )}
    >
      <div className="relative min-h-0 flex-1">
        {item.icon ? (
          // Near the top of the column, or standing on the floor if it's a short one.
          <span
            className="absolute inset-x-0 flex h-5 items-center justify-center"
            style={{ bottom: `max(6px, calc(${height} - 34px))` }}
          >
            {item.icon}
          </span>
        ) : (
          // Reads upwards from the floor; past a short column it runs onto the grey.
          <span className="absolute inset-x-0 top-2 bottom-3 flex items-end justify-center">
            <span className="max-h-full rotate-180 truncate text-[13px] font-medium text-foreground/75 [writing-mode:vertical-rl]">
              {item.label}
            </span>
          </span>
        )}
      </div>
      <span
        className="flex shrink-0 items-end justify-center text-xs font-semibold text-foreground tabular-nums"
        style={{ height: COLUMN_FOOT_PX }}
      >
        <span className="sr-only">{item.label}: </span>
        {value}
      </span>
    </div>
  )
}
