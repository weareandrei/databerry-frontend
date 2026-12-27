'use client'

import { Popover } from '@base-ui/react/popover'
import { Info, Warning } from '@phosphor-icons/react'

/**
 * An "i" that explains what's beside it. Opens on hover like a tooltip, and
 * also on tap or click: plain tooltips never open on a phone.
 */
export function InfoHint({
  label,
  warning = false,
  children,
}: {
  label: string
  /** Something is missing, not just worth knowing. */
  warning?: boolean
  children: React.ReactNode
}) {
  return (
    <Popover.Root>
      <Popover.Trigger
        openOnHover
        delay={150}
        aria-label={label}
        className="relative inline-flex size-4 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors after:absolute after:-inset-2.5 hover:text-foreground data-popup-open:text-foreground"
      >
        {warning ? (
          <Warning size={14} weight="fill" className="text-amber-500" aria-hidden />
        ) : (
          <Info size={14} aria-hidden />
        )}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="bottom" sideOffset={6} collisionPadding={12} className="z-50">
          <Popover.Popup
            initialFocus={false}
            className="w-64 origin-(--transform-origin) space-y-1.5 rounded-md bg-foreground px-3 py-2 text-xs leading-snug text-background outline-none transition-[opacity,scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] text-pretty motion-reduce:transition-none data-ending-style:scale-[0.97] data-ending-style:opacity-0 data-starting-style:scale-[0.97] data-starting-style:opacity-0"
          >
            {children}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}
