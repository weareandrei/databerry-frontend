'use client'

import { Check, type Icon } from '@phosphor-icons/react'
import { HomeRow } from './HomeRows'

/** A thing to do first; it ticks itself off once it has really been done. */
export function FirstStepRow({
  icon,
  done,
  ...row
}: {
  icon: Icon
  title: string
  detail: string
  done: boolean
  onClick: () => void
}) {
  return (
    <HomeRow
      {...row}
      done={done}
      icon={done ? Check : icon}
      iconClassName={done ? 'bg-emerald-50 text-emerald-700' : undefined}
    />
  )
}
