'use client'

import { cn } from '@/lib/utils'

interface ViewWrapperProps {
  children: React.ReactNode
  className?: string
  id?: string
}

/**
 * Page-level block. Deliberately no background or padding: cards sit
 * straight on the page, never inside a tray.
 */
export function ViewWrapper({ children, className, id }: ViewWrapperProps) {
  return (
    <div id={id} className={cn(className)}>
      {children}
    </div>
  )
}
