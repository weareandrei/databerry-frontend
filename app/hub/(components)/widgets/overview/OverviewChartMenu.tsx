'use client'

/** The overview chart's ⋯ menu: conversions, settings, pin, refresh, untrack. */
import {
  ArrowsClockwise,
  DotsThreeVertical,
  Gear,
  PushPin,
  PushPinSlash,
  Target,
} from '@phosphor-icons/react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import type { Widget } from '@/types/widget'

export function OverviewChartMenu({
  view,
  loading,
  onRefresh,
  onOpenConversions,
  onOpenSettings,
  onUntrack,
  onPin,
}: {
  view: Widget
  loading: boolean
  onRefresh: () => void
  onOpenConversions?: () => void
  onOpenSettings?: () => void
  onUntrack?: (id: string) => void
  onPin?: (id: string) => void
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex items-center justify-center w-6 h-6 rounded cursor-pointer text-subtle hover:text-muted-foreground hover:bg-black/[0.06] active:bg-black/[0.1] transition-colors -mr-1">
        <DotsThreeVertical size={18} weight="bold" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        {onOpenConversions && (
          <DropdownMenuItem onClick={onOpenConversions} className="text-sm gap-2">
            <Target size={13} weight="bold" />
            Configure conversions
          </DropdownMenuItem>
        )}
        {onOpenSettings && (
          <DropdownMenuItem onClick={onOpenSettings} className="text-sm gap-2">
            <Gear size={13} weight="bold" />
            Global settings
          </DropdownMenuItem>
        )}
        {onPin && (
          <DropdownMenuItem onClick={() => onPin(view.id)} className="text-sm gap-2">
            {view.isPinned ? (
              <>
                <PushPinSlash size={13} weight="bold" />
                Unpin
              </>
            ) : (
              <>
                <PushPin size={13} weight="bold" />
                Pin
              </>
            )}
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onClick={onRefresh} disabled={loading} className="text-sm gap-2">
          <ArrowsClockwise size={13} weight="bold" className={loading ? 'animate-spin' : ''} />
          Refresh
        </DropdownMenuItem>
        {onUntrack && (
          <DropdownMenuItem
            onClick={() => onUntrack(view.id)}
            className="text-sm text-destructive focus:text-destructive"
          >
            Untrack
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
