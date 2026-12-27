'use client'

import { DragGrip } from './dnd/DragGrip'
import { useDragHandleProps } from './dnd/SortableTile'
import { cn } from '@/lib/utils'

export interface WidgetHeaderProps {
  icon?: React.ReactNode
  header: React.ReactNode
  subHeader?: React.ReactNode
  actions?: React.ReactNode
  headerClassName?: string
  subHeaderClassName?: string
  className?: string
  /** Compact single-line layout (pinned views, narrow tiles). */
  compact?: boolean
  /** Show drag grip before the icon. */
  showDragGrip?: boolean
}

export function WidgetHeader({
  icon,
  header,
  subHeader,
  actions,
  headerClassName,
  subHeaderClassName,
  className,
  compact = false,
  showDragGrip = true,
}: WidgetHeaderProps) {
  const dragHandle = useDragHandleProps()

  if (compact) {
    return (
      <div
        {...dragHandle}
        className={cn(
          'flex shrink-0 items-center justify-between gap-1 px-4 pb-0 pt-3',
          dragHandle.className,
          className,
        )}
      >
        <div className="flex min-w-0 items-center gap-1.5">
          {showDragGrip && <DragGrip />}
          {icon}
          <div className={cn('min-w-0 truncate text-sm font-semibold leading-tight text-muted-foreground', headerClassName)}>
            {header}
          </div>
        </div>
        {actions}
      </div>
    )
  }

  return (
    <div
      {...dragHandle}
      className={cn(
        'flex shrink-0 items-center justify-between gap-2 px-4 pb-0 pt-3',
        dragHandle.className,
        className,
      )}
    >
      {/* One quiet line: logo, title, then the source in grey. */}
      <div className="flex min-w-0 items-center gap-2">
        {showDragGrip && <DragGrip />}
        {icon}
        <div className="flex min-w-0 items-baseline gap-1.5 text-[13px] leading-5">
          <div className={cn('truncate font-medium text-foreground', headerClassName)}>
            {header}
          </div>
          {subHeader != null && subHeader !== false && (
            <div
              data-widget-source
              className={cn(
                'flex min-w-0 shrink items-center gap-1.5 truncate text-subtle',
                subHeaderClassName,
              )}
            >
              {subHeader}
            </div>
          )}
        </div>
      </div>
      {actions}
    </div>
  )
}
