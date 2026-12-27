'use client'

import { Pressable } from '@/components/ui/Pressable'
import { FetchErrorBadge } from './FetchErrorBadge'

/**
 * The "Connection missing — click to reattach" badge a widget shows when its
 * connection was deleted. Pressing it opens the reassign dialog; the click
 * doesn't reach the tile, so it doesn't also open the widget.
 */
export function ReattachConnectionButton({ onClick }: { onClick: () => void }) {
  return (
    <Pressable
      press="subtle"
      onClick={e => {
        e.stopPropagation()
        onClick()
      }}
      className="self-start rounded-md"
      aria-label="Attach a connection to this view"
    >
      <FetchErrorBadge message="Connection missing — click to reattach" />
    </Pressable>
  )
}
