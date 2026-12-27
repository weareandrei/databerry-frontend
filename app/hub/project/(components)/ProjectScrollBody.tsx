'use client'

import { Plus } from '@phosphor-icons/react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'

interface ProjectScrollBodyProps {
  children: ReactNode
  onCreateView?: () => void
  /** Extra classes for the scrolling area. */
  className?: string
}

export function ProjectScrollBody({ children, onCreateView, className }: ProjectScrollBodyProps) {
  return (
    <div className="relative flex flex-1 min-h-0 flex-col">
      <div
        className={cn(
          'flex flex-1 min-h-0 flex-col gap-4 overflow-y-auto overscroll-contain bg-white p-3 pb-24 md:px-6 md:py-6 md:pt-6 md:pb-6',
          className,
        )}
      >
        {children}
      </div>

      {onCreateView && (
        <Button
          size="xl"
          pill
          onClick={onCreateView}
          className="absolute right-5 bottom-5 z-40 font-semibold shadow-[0_10px_30px_-6px_rgba(0,0,0,0.35)] lg:hidden"
        >
          <Plus size={16} weight="bold" />
          Create
        </Button>
      )}
    </div>
  )
}
