'use client'

import { ArrowUpRight, ClockCounterClockwise } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'

/** Small questions under the box; each one is a button. */
export function QuestionPills({
  recent,
  items,
}: {
  /** Chats already had: each one opens again, with its answers. */
  recent?: boolean
  items: readonly { label: string; onClick: () => void }[]
}) {
  const Icon = recent ? ClockCounterClockwise : ArrowUpRight
  return (
    <ul aria-label={recent ? 'Recent questions' : 'Questions to try'} className="flex flex-wrap justify-center gap-2">
      {items.map(item => (
        <li key={item.label} className="min-w-0">
          <Button
            variant="outline"
            size="lg"
            pill
            onClick={item.onClick}
            title={item.label}
            className="max-w-[280px]"
          >
            <Icon size={14} aria-hidden className="size-3.5 text-muted-foreground" />
            <span className="truncate">{item.label}</span>
          </Button>
        </li>
      ))}
    </ul>
  )
}
