'use client'

/** A main block's ⋮ menu, at the end of its header. */

import type { ReactNode } from 'react'
import { ArrowsClockwise, DotsThreeVertical } from '@phosphor-icons/react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

export function BlockMenu({
  label,
  children,
  onRefresh,
}: {
  /** What the menu is for, for screen readers: "Sign-up journey options". */
  label: string
  /** The block's own items, above Refresh. */
  children?: ReactNode
  onRefresh?: () => void
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={label}
        className="-mr-1 flex size-6 cursor-pointer items-center justify-center rounded text-subtle transition-[color,background-color,scale] duration-150 ease-out hover:bg-black/[0.06] hover:text-muted-foreground active:scale-95 active:bg-black/[0.1]"
      >
        <DotsThreeVertical size={18} weight="bold" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-auto min-w-44">
        {children}
        {onRefresh && (
          <DropdownMenuItem onClick={onRefresh} className="gap-2 text-sm">
            <ArrowsClockwise size={13} weight="bold" />
            Refresh
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
