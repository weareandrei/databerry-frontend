'use client'

import { cn } from '@/lib/utils'

export type WidgetVariant = 'default' | 'borderless'

export interface BaseWidgetProps {
  header?: React.ReactNode
  body?: React.ReactNode
  children?: React.ReactNode
  className?: string
  variant?: WidgetVariant
  radius?: 'lg' | 'xl'
}

/** One flat card: white, hairline border, no shadow, no depth. */
export function BaseWidget({
  header,
  body,
  children,
  className,
  variant = 'default',
  radius = 'xl',
}: BaseWidgetProps) {
  const inner =
    header != null || body != null ? (
      <>
        {header}
        {body}
      </>
    ) : (
      children
    )

  return (
    <div
      className={cn(
        'relative flex h-full min-h-0 flex-col bg-white',
        radius === 'lg' ? 'rounded-md' : 'rounded-lg',
        variant === 'default' && 'border border-stroke',
        className,
      )}
    >
      {inner}
    </div>
  )
}
