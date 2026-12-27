'use client'

import { cn } from '@/lib/utils'

export interface WidgetBodyProps {
  children: React.ReactNode
  className?: string
}

export function WidgetBody({ children, className }: WidgetBodyProps) {
  return (
    <div
      className={cn('mt-3 flex min-h-0 flex-1 flex-col px-4 pb-4', className)}
    >
      {children}
    </div>
  )
}
