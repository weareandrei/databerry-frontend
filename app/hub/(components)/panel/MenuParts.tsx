'use client'

/** The phone's menu, in the panel: short lists of rows. */

import { Check } from '@phosphor-icons/react'
import { ProjectIcon } from '@/app/hub/(components)/icons/ProjectIcon'
import { ISLAND_FOCUS } from '@/app/hub/(components)/navigation/islands/Island'
import { Pressable, type PressableProps } from '@/components/ui/Pressable'
import { cn } from '@/lib/utils'

export function MenuList({ label, children }: { label?: string; children: React.ReactNode }) {
  return (
    <ul aria-label={label} className="rounded-2xl bg-white/[0.06] p-1.5">
      {children}
    </ul>
  )
}

/** A row in a `MenuList`. `current` marks where you are now. */
export function MenuButton({ current, className, ...props }: PressableProps & { current?: boolean }) {
  return (
    <Pressable
      press="subtle"
      aria-current={current || undefined}
      className={cn(
        'flex w-full min-w-0 items-center gap-3.5 rounded-xl px-3 py-3 text-left text-sm font-medium text-white hover:bg-white/[0.06]',
        current && 'bg-white/[0.1] hover:bg-white/[0.1]',
        ISLAND_FOCUS,
        className,
      )}
      {...props}
    />
  )
}

export function MenuRow({
  icon,
  label,
  onClick,
  current = false,
  trailing,
  disabled,
}: {
  icon: React.ReactNode
  label: string
  onClick: () => void
  /** Where you are now. */
  current?: boolean
  trailing?: React.ReactNode
  disabled?: boolean
}) {
  return (
    <li>
      <MenuButton onClick={onClick} disabled={disabled} current={current}>
        <span
          className={cn(
            'flex size-7 shrink-0 items-center justify-center',
            current ? 'text-white' : 'text-white/60',
          )}
        >
          {icon}
        </span>
        <span className="min-w-0 flex-1 truncate">{label}</span>
        {trailing}
      </MenuButton>
    </li>
  )
}

/** A project's logo, on white like every logo in the panel. */
export function MenuProjectLogo({
  websiteUrl,
  logoSrc,
}: {
  websiteUrl?: string | null
  logoSrc?: string | null
}) {
  return (
    <span className="flex size-7 items-center justify-center rounded-lg bg-white">
      <ProjectIcon websiteUrl={websiteUrl} logoSrc={logoSrc} size={18} pill={false} />
    </span>
  )
}

/** The one that's picked. */
export function MenuCheck() {
  return (
    <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-white">
      <Check size={11} weight="bold" aria-hidden />
    </span>
  )
}
