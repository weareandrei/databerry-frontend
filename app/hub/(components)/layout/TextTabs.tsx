'use client'

import { Pressable } from '@/components/ui/Pressable'
import { cn } from '@/lib/utils'

/** Plain words to switch between; the open one is darker. */
export function TextTabs<Id extends string>({
  label,
  tabs,
  active,
  onSelect,
  heading = false,
}: {
  label: string
  tabs: readonly { id: Id; label: string }[]
  active: Id
  onSelect: (id: Id) => void
  /** In place of a block's heading, so as big as one. */
  heading?: boolean
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn('flex items-center', heading ? 'gap-5' : 'gap-3.5')}
    >
      {tabs.map(t => (
        <Pressable
          key={t.id}
          press="none"
          aria-pressed={t.id === active}
          onClick={() => onSelect(t.id)}
          className={cn(
            'rounded-sm',
            heading ? 'text-base font-semibold' : 'py-1 text-sm font-medium',
            t.id === active ? 'text-foreground' : 'text-foreground/60 hover:text-foreground',
          )}
        >
          {t.label}
        </Pressable>
      ))}
    </div>
  )
}
