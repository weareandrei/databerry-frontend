'use client'

import { CaretRight, type Icon } from '@phosphor-icons/react'
import { cn } from '@/lib/utils'
import { Pressable } from '@/components/ui/Pressable'

/**
 * The list in the card beside the chat. There's room for four, whatever the
 * tab, so switching doesn't move the page.
 */
export function HomeRows({ children }: { children: React.ReactNode }) {
  return (
    // Rows reach past the text so their hover has room; the text stays in line.
    <ul className="-mx-2 grid grow grid-cols-1 gap-1 @2xl:grid-cols-2 @5xl:grid-cols-1 @5xl:grid-rows-4">
      {children}
    </ul>
  )
}

export function HomeRow({
  icon: RowIcon,
  iconClassName = 'bg-white text-muted-foreground',
  title,
  detail,
  done = false,
  onClick,
}: {
  icon: Icon
  iconClassName?: string
  title: string
  detail: string
  done?: boolean
  onClick: () => void
}) {
  return (
    <li className="flex min-w-0">
      <Pressable
        press="subtle"
        onClick={onClick}
        className="flex w-full min-w-0 items-center gap-3 rounded-xl p-2 text-left hover:bg-white"
      >
        <span
          aria-hidden
          className={cn('flex size-9 shrink-0 items-center justify-center rounded-full', iconClassName)}
        >
          <RowIcon size={18} weight="bold" />
        </span>
        <span className="min-w-0 flex-1">
          <span
            className={cn(
              'block text-sm leading-5 font-medium',
              done ? 'text-muted-foreground' : 'text-foreground',
            )}
          >
            {title}
            {done && <span className="sr-only"> (done)</span>}
          </span>
          <span className="mt-0.5 block text-[13px] leading-[18px] text-muted-foreground tabular-nums">
            {detail}
          </span>
        </span>
        <CaretRight size={12} weight="bold" aria-hidden className="shrink-0 text-subtle" />
      </Pressable>
    </li>
  )
}
