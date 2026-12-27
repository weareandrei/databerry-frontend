'use client'

import { useId, useState } from 'react'
import {
  DndContext,
  KeyboardSensor,
  closestCenter,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  arrayMove,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
} from '@dnd-kit/sortable'
import { FilteredPointerSensor, FilteredTouchSensor } from './dnd/FilteredPointerSensor'
import { SortableTile } from './dnd/SortableTile'
import { cn } from '@/lib/utils'

/**
 * How a widget sits on the board:
 *   - `stat`: a single number. A quarter of the row, half of it on phones.
 *   - `half`: a chart or list. Two per row on wide screens.
 *   - `wide`: a table or funnel that needs the full width.
 */
export type BoardItemKind = 'stat' | 'half' | 'wide'

export interface BoardItem {
  id: string
  kind: BoardItemKind
  node: React.ReactNode
}

interface WidgetBoardProps {
  items: BoardItem[]
  /** Drag-to-reorder within each group, by a widget's header. */
  sortable?: boolean
  /** Receives the full new order (stats first, then the rest). */
  onReorder?: (ids: string[]) => void
}

/** Height of every chart / list card, so rows line up. */
const DETAIL_ROW_PX = 340

/** Only places in the tile's own group count: a number can't go among the charts. */
const closestInGroup: CollisionDetection = args => {
  const groupOf = (data: Record<string, unknown> | undefined) =>
    (data?.sortable as { containerId?: unknown } | undefined)?.containerId
  const group = groupOf(args.active.data.current)
  return closestCenter({
    ...args,
    droppableContainers: args.droppableContainers.filter(c => groupOf(c.data.current) === group),
  })
}

/**
 * Lays widgets out so the page reads as one designed board rather than
 * a scatter of cards: numbers on top, everything else below in two columns.
 * A widget keeps its size however few there are; it never grows to fill a row.
 */
export function WidgetBoard({ items, sortable = false, onReorder }: WidgetBoardProps) {
  const stats = items.filter(i => i.kind === 'stat')
  const details = items.filter(i => i.kind !== 'stat')

  // Without it dnd-kit counts up its own ids, which differ between server and browser.
  const id = useId()

  const sensors = useSensors(
    useSensor(FilteredPointerSensor, { activationConstraint: { distance: 5 } }),
    // Press and hold, so a swipe over a header still scrolls the page.
    useSensor(FilteredTouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  /** The tile in hand, and the one whose place it would take. */
  const [drag, setDrag] = useState<{ id: string; over: string } | null>(null)

  const handleDragEnd = (event: DragEndEvent) => {
    setDrag(null)
    const { active, over } = event
    if (!over || active.id === over.id || !onReorder) return
    const move = (group: BoardItem[]) => {
      const from = group.findIndex(i => i.id === active.id)
      const to = group.findIndex(i => i.id === over.id)
      return from === -1 || to === -1 ? null : arrayMove(group, from, to)
    }
    const nextStats = move(stats)
    const nextDetails = move(details)
    if (nextStats) onReorder([...nextStats, ...details].map(i => i.id))
    else if (nextDetails) onReorder([...stats, ...nextDetails].map(i => i.id))
  }

  const draggedKind = drag && items.find(i => i.id === drag.id)?.kind
  const draggingStats = draggedKind === 'stat'
  const draggingDetails = draggedKind != null && !draggingStats

  // The cell stays put while its tile moves, so it can show the place itself.
  const cell = (item: BoardItem, className: string, tileClassName?: string) => (
    <div key={item.id} className={cn('relative min-w-0', className)}>
      {sortable ? (
        <>
          <div
            aria-hidden
            data-slot-state={drag?.over === item.id ? 'target' : undefined}
            className={cn(
              'absolute -inset-1.5 -z-10 rounded-[14px] transition-[opacity,background-color] duration-150 ease-out',
              drag?.over === item.id ? 'bg-brand-secondary/20' : 'bg-brand-secondary/10',
              (item.kind === 'stat' ? draggingStats : draggingDetails) ? 'opacity-100' : 'opacity-0',
            )}
          />
          <SortableTile id={item.id} className={cn('h-full', tileClassName)}>
            {item.node}
          </SortableTile>
        </>
      ) : (
        <div className={cn('h-full', tileClassName)}>{item.node}</div>
      )}
    </div>
  )

  const statGrid = stats.length > 0 && (
    <div className={cn('@container relative isolate', draggingStats && 'z-10')}>
      <div className="grid grid-cols-2 gap-4 @3xl:grid-cols-4">
        {/* Cells are narrow, so the logo stands in for the source name. */}
        {stats.map(item => cell(item, '', '@container/stat [&_[data-widget-source]]:hidden'))}
      </div>
    </div>
  )

  const detailGrid = details.length > 0 && (
    <div className={cn('@container relative isolate', draggingDetails && 'z-10')}>
      <div
        className="grid grid-flow-row-dense grid-cols-1 gap-4 @3xl:grid-cols-2"
        style={{ gridAutoRows: `${DETAIL_ROW_PX}px` }}
      >
        {details.map(item =>
          cell(item, item.kind === 'wide' ? '@3xl:col-span-2' : ''),
        )}
      </div>
    </div>
  )

  const group = (ids: string[], content: React.ReactNode) =>
    sortable ? (
      <SortableContext items={ids} strategy={rectSortingStrategy}>
        {content}
      </SortableContext>
    ) : (
      content
    )

  const body = (
    <div className="flex flex-col gap-4">
      {group(stats.map(i => i.id), statGrid)}
      {group(details.map(i => i.id), detailGrid)}
    </div>
  )

  if (!sortable) return body

  // One drag context, one sortable list per group: a stat can't be
  // dropped among the charts and vice versa.
  return (
    <DndContext
      id={id}
      sensors={sensors}
      collisionDetection={closestInGroup}
      onDragStart={({ active }) => setDrag({ id: String(active.id), over: String(active.id) })}
      onDragOver={({ active, over }) =>
        setDrag({ id: String(active.id), over: String(over?.id ?? active.id) })
      }
      onDragCancel={() => setDrag(null)}
      onDragEnd={handleDragEnd}
      // Scroll the page only right at its edge, not while moving things about.
      autoScroll={{ threshold: { x: 0, y: 0.08 } }}
    >
      {body}
    </DndContext>
  )
}
