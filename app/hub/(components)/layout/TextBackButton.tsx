'use client'

import { ArrowLeft } from '@phosphor-icons/react'
import { Pressable } from '@/components/ui/Pressable'
import { cn } from '@/lib/utils'

/** A small grey "← label" that steps back inside a dialog or popover. */
export function TextBackButton({
  className,
  children,
  ...props
}: Omit<React.ComponentProps<typeof Pressable>, 'press'>) {
  return (
    <Pressable
      press="none"
      className={cn('inline-flex items-center gap-1 rounded px-1 -ml-1 text-xs text-subtle hover:text-foreground', className)}
      {...props}
    >
      <ArrowLeft size={12} weight="bold" aria-hidden />
      {children}
    </Pressable>
  )
}
