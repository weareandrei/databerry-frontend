'use client'

/**
 * Drag-and-drop wrapper for one view tile + the plumbing that lets the
 * tile's own header become the drag handle.
 *
 * Why a wrapper + context (not props passed through every card):
 *   `useSortable` returns listeners that have to be attached to an
 *   actual DOM element to be picked up. The "natural" element is each
 *   view card's header — but the header lives several components deep
 *   (`LiveValueWidget → WidgetHeader`, or `OverviewChartWidget`'s bespoke
 *   selector row). Threading `dragListeners` as a prop through every
 *   intermediate card just to land in the header would touch ~10 files
 *   and add boilerplate to every renderer.
 *
 *   Instead the wrapper exposes `listeners`/`attributes`/`isDragging`
 *   via `DragHandleContext`. Any header (or in-header grip) consumes
 *   the context with `useDragHandle()` and attaches the listeners
 *   itself. Cards that don't read the context render normally — no
 *   prop drilling, no breakage for tiles outside a sortable surface
 *   (mobile body, pinned views, demo cards).
 *
 * The composite project_overview pair is rendered OUTSIDE the parent
 * `<SortableContext>`, so it never instantiates one of these wrappers
 * — it's the immovable anchor by construction.
 */

import { createContext, useCallback, useContext, useMemo } from 'react'
import type { CSSProperties } from 'react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { cn } from '@/lib/utils'

// ── Context shape ─────────────────────────────────────────────────────────
//
// Listeners/attributes are spread onto whatever DOM node should act as
// the drag handle (header text cluster, in-header grip, etc.). Typed
// off `useSortable`'s return so callers can spread them directly with
// no `any` casts.
type SortableReturn = ReturnType<typeof useSortable>
type Listeners = SortableReturn['listeners']
type Attributes = SortableReturn['attributes']

interface DragHandleContextValue {
  /** Inside a `<SortableTile>`, so the header should act as the handle. */
  sortable: boolean
  /** When undefined, the tile isn't inside a sortable context — header
   *  renders normally (no grip, no grab cursor). When defined, spread
   *  onto the handle element along with `attributes`. */
  listeners: Listeners | undefined
  attributes: Attributes | undefined
  isDragging: boolean
}

const DragHandleContext = createContext<DragHandleContextValue>({
  sortable: false,
  listeners: undefined,
  attributes: undefined,
  isDragging: false,
})

/**
 * Consume the drag-handle plumbing from the nearest `<SortableTile>`.
 * Returns `{ listeners: undefined }` outside any sortable context, so
 * headers / grips can branch cleanly on `if (drag.listeners) …`.
 */
export function useDragHandle(): DragHandleContextValue {
  return useContext(DragHandleContext)
}

/**
 * Spread onto a widget's header to make it the part you drag by: the hand
 * cursor, plus the marker `FilteredPointerSensor` looks for. Empty when the
 * widget can't be moved (home).
 */
export function useDragHandleProps(): { className?: string; 'data-drag-handle'?: 'true' } {
  const { sortable, isDragging } = useDragHandle()
  if (!sortable) return {}
  return {
    'data-drag-handle': 'true',
    // No text selection or iOS callout while a finger holds the header.
    className: cn(
      'select-none [-webkit-touch-callout:none]',
      isDragging ? 'cursor-grabbing' : 'cursor-grab',
    ),
  }
}

// ── Wrapper ───────────────────────────────────────────────────────────────

interface SortableTileProps {
  /** The view id — must match the id in the parent `<SortableContext>`'s
   *  items array. */
  id: string
  /** Grid-cell classes (`col-span-*` / `row-span-*`) for this tile. */
  className?: string
  children: React.ReactNode
}

export function SortableTile({ id, className, children }: SortableTileProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id })

  // The tile is also its own activator: without this, Enter or Space on a
  // button inside it (the ⋮ menu) would pick the tile up instead.
  const tileRef = useCallback(
    (node: HTMLDivElement | null) => {
      setNodeRef(node)
      setActivatorNodeRef(node)
    },
    [setNodeRef, setActivatorNodeRef],
  )

  // `CSS.Translate.toString(transform)` produces the GPU-friendly
  // `translate3d(...)` string dnd-kit's docs recommend. `transition`
  // is the spring config dnd-kit derives for smooth settle-into-place
  // animations on neighbours after a drop.
  //
  // While dragged the tile is lifted above its neighbours: solid, with a
  // shadow. See-through, it would be unreadable over other widgets.
  const style: CSSProperties = {
    transform: CSS.Translate.toString(transform),
    transition,
    zIndex: isDragging ? 10 : undefined,
  }

  // The listeners sit on the whole tile, but `FilteredPointerSensor` only
  // starts a drag from the header (`useDragHandleProps`), and only the header
  // shows the open hand. The closed hand covers the tile while it's dragged.
  //
  // `listeners` stays undefined in the context, so `<DragGrip>` renders
  // nothing: the header itself is the handle.
  const dragHandleValue = useMemo(
    () => ({ sortable: true, listeners: undefined, attributes: undefined, isDragging }),
    [isDragging],
  )

  return (
    <div
      ref={tileRef}
      style={style}
      className={cn(
        className,
        isDragging && 'cursor-grabbing rounded-lg shadow-[0_12px_32px_-8px_rgba(27,27,27,0.22)]',
      )}
      {...listeners}
      {...attributes}
    >
      <DragHandleContext.Provider value={dragHandleValue}>
        {children}
      </DragHandleContext.Provider>
    </div>
  )
}
