'use client'

import type { DatePeriod } from '@/types/dates'
import { cn } from '@/lib/utils'
import { Pressable } from '@/components/ui/Pressable'

type Option<T extends string> = { value: T; label: string }

const DAY_WEEK_MONTH: ReadonlyArray<Option<'day' | 'week' | 'month'>> = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
]

/** The Day / Week / Month / Year switch of the dates. */
export const PERIOD_OPTIONS: ReadonlyArray<Option<DatePeriod>> = [
  ...DAY_WEEK_MONTH,
  { value: 'year', label: 'Year' },
]

/** A small segmented switch: Day / Week / Month unless `options` says otherwise. */
export function BucketSizeControls<T extends string = 'day' | 'week' | 'month'>({
  value,
  onChange,
  options = DAY_WEEK_MONTH as unknown as ReadonlyArray<Option<T>>,
  className,
}: {
  value: T
  onChange: (value: T) => void
  options?: ReadonlyArray<Option<T>>
  className?: string
}) {
  return (
    <div
      className={cn(
        'flex h-8 items-center rounded-lg border border-stroke bg-surface p-0.5 shadow-sm lg:h-10 lg:p-1',
        className,
      )}
      role="radiogroup"
      aria-label="Period"
    >
      {options.map(m => {
        const active = value === m.value
        return (
          <Pressable
            key={m.value}
            role="radio"
            aria-checked={active}
            onClick={() => onChange(m.value)}
            className={cn(
              'h-full min-w-[44px] rounded-sm px-2 text-xs lg:min-w-[52px] lg:px-3 lg:text-sm',
              active
                ? 'bg-white font-medium text-foreground shadow-control'
                : 'font-normal text-subtle hover:text-muted-foreground',
            )}
          >
            {m.label}
          </Pressable>
        )
      })}
    </div>
  )
}
