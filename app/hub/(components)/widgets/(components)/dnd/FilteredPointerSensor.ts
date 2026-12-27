'use client'

/**
 * `PointerSensor` variant that only starts a drag from a widget's header,
 * i.e. from inside a `[data-drag-handle]` element (`useDragHandleProps`).
 *
 * Why: the drag listeners are attached to the OUTER `<SortableTile>`
 * wrapper, but dragging across the data (chart, list, value) should hover
 * or select it, not move the tile. Menus and dialogs opened from a tile are
 * covered too: their React events bubble to the tile, but they aren't
 * inside its header.
 *
 * Header buttons (dropdowns / refresh) don't need any marker: the
 * 5 px activation constraint on the underlying sensor means a click
 * (no movement) never starts a drag.
 *
 * The activator is a re-implementation of `PointerSensor`'s default
 * with one extra check up front. Keeping the rest identical
 * (`isPrimary`, `button === 0`) means activation semantics are
 * unchanged apart from the handle check. Fingers are left to
 * `FilteredTouchSensor`, so that scrolling never picks a tile up.
 */

import {
  PointerSensor,
  TouchSensor,
  type PointerSensorOptions,
  type TouchSensorOptions,
} from '@dnd-kit/core'
import type { PointerEvent as ReactPointerEvent, TouchEvent as ReactTouchEvent } from 'react'

const inHandle = (target: EventTarget | null) =>
  target instanceof Element && target.closest('[data-drag-handle]') !== null

export class FilteredPointerSensor extends PointerSensor {
  // Activator signature mirrors dnd-kit's own `PointerSensor.activators`
  // (see `node_modules/@dnd-kit/core/dist/sensors/pointer/PointerSensor.d.ts`).
  // The runtime passes the full sensor options as the second arg, which
  // is where `onActivation` comes from.
  static activators = [
    {
      eventName: 'onPointerDown' as const,
      handler: (
        { nativeEvent: event }: ReactPointerEvent,
        { onActivation }: PointerSensorOptions,
      ): boolean => {
        if (!event.isPrimary || event.button !== 0 || event.pointerType === 'touch') return false
        if (!inHandle(event.target)) return false
        onActivation?.({ event })
        return true
      },
    },
  ]
}

/** The same rule for fingers. Give it a `delay`, so it takes a press and hold. */
export class FilteredTouchSensor extends TouchSensor {
  static activators = [
    {
      eventName: 'onTouchStart' as const,
      handler: (
        { nativeEvent: event }: ReactTouchEvent,
        { onActivation }: TouchSensorOptions,
      ): boolean => {
        if (event.touches.length > 1 || !inHandle(event.target)) return false
        onActivation?.({ event })
        return true
      },
    },
  ]
}

// Re-export the upstream options type so call sites that previously
// passed `{ activationConstraint: ... }` to `useSensor(PointerSensor)`
// can switch to this sensor with no type changes.
export type { PointerSensorOptions }
