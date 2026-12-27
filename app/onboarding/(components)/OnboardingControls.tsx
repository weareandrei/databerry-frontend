'use client'

/**
 * The pieces every onboarding step is built from: its heading, the main
 * button (the app's `CtaButton`), the quiet "skip" link, inputs styled
 * like sign-up's, and the options to pick, on a grey panel inside the
 * white card like everywhere in the app.
 */

import { ArrowLeft, ArrowRight, Check } from '@phosphor-icons/react'
import { SkeletonBlock } from '@/app/hub/(components)/widgets/(components)/WidgetSkeleton'
import { ConnectionIcon } from '@/app/hub/(components)/connections/(components)/ConnectionIcon'
import { CtaButton } from '@/components/ui/CtaButton'
import { Button } from '@/components/ui/button'
import { Pressable } from '@/components/ui/Pressable'
import { cn } from '@/lib/utils'
import type { ToolPart } from '../constants'

export function StepHeading({
  title,
  note,
  icon,
}: {
  title: React.ReactNode
  note?: React.ReactNode
  /** Before the title, e.g. the tool being connected. */
  icon?: React.ReactNode
}) {
  return (
    <div className="flex flex-col items-center text-center">
      <h1 className="flex items-center gap-3 text-[26px] leading-tight font-semibold tracking-[-0.02em] text-balance text-foreground md:text-[32px]">
        {icon}
        {title}
      </h1>
      {note && (
        <p className="mt-3 max-w-md text-sm leading-relaxed text-balance text-muted-foreground">{note}</p>
      )}
    </div>
  )
}

export function PrimaryCta({
  label,
  onClick,
  disabled,
  className,
}: {
  label: string
  /** None: it submits the form it's in. */
  onClick?: () => void
  disabled?: boolean
  className?: string
}) {
  return (
    <CtaButton
      tone="brand"
      type={onClick ? 'button' : 'submit'}
      onClick={onClick}
      disabled={disabled}
      className={className}
    >
      {label}
    </CtaButton>
  )
}

export function SkipLink({
  label,
  onClick,
  disabled,
}: {
  label: string
  onClick: () => void
  disabled?: boolean
}) {
  return (
    <Pressable
      onClick={onClick}
      disabled={disabled}
      className="mt-4 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-subtle hover:text-foreground"
    >
      {label}
      <ArrowRight size={12} weight="bold" aria-hidden />
    </Pressable>
  )
}

/** "Back", as in the chat on Home. */
export function BackButton({ onClick, disabled }: { onClick: () => void; disabled?: boolean }) {
  return (
    <Button
      variant="ghost"
      size="lg"
      pill
      onClick={onClick}
      disabled={disabled}
      className="mb-3.5 pr-3.5 pl-2.5 text-muted-foreground"
    >
      <ArrowLeft size={16} weight="bold" aria-hidden />
      Back
    </Button>
  )
}

/** Inputs as on sign-up and log-in. */
export const FIELD =
  'h-11 w-full rounded-lg border border-border bg-surface px-4 text-sm outline-none transition-[border-color,box-shadow] placeholder:text-subtle focus:border-secondary focus:ring-2 focus:ring-secondary/10 disabled:opacity-60'

/** Options to pick from, on grey. */
export function OptionPanel({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn('w-full max-w-2xl rounded-[20px] bg-surface p-2 text-left', className)}>{children}</div>
}

export function OptionGrid({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">{children}</div>
}

/** Loading options: the same rows, empty. */
export function OptionsLoading({ rows = 4 }: { rows?: number }) {
  return (
    <OptionPanel>
      <OptionGrid>
        {Array.from({ length: rows }, (_, i) => (
          <SkeletonBlock key={i} className="h-[72px] w-full rounded-2xl bg-black/[0.05]" />
        ))}
      </OptionGrid>
    </OptionPanel>
  )
}

export function SelectableRow({
  iconType,
  label,
  desc,
  parts,
  selected,
  onToggle,
}: {
  iconType: string
  label: string
  desc?: string
  /** What its one sign-in brings in, e.g. Google's Analytics and Search Console. */
  parts?: ToolPart[]
  selected: boolean
  onToggle: () => void
}) {
  return (
    <Pressable
      press="subtle"
      onClick={onToggle}
      aria-pressed={selected}
      className={cn(
        'flex w-full min-w-0 items-center gap-3 rounded-2xl bg-white px-3.5 py-3 text-left ring-inset focus-visible:ring-primary',
        selected ? 'ring-2 ring-primary' : 'ring-1 ring-stroke hover:ring-foreground/15',
      )}
    >
      <ConnectionIcon type={iconType} size={20} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-foreground">{label}</span>
        {desc && <span className="mt-0.5 line-clamp-2 block text-xs leading-snug text-balance text-muted-foreground">{desc}</span>}
        {parts && <ToolParts parts={parts} className="mt-2" />}
      </span>
      <span
        aria-hidden
        className={cn(
          'grid size-5 shrink-0 place-items-center rounded-full transition-colors duration-150',
          selected ? 'bg-primary text-white' : 'ring-[1.5px] ring-stroke ring-inset',
        )}
      >
        {selected && <Check size={11} weight="bold" />}
      </span>
    </Pressable>
  )
}

/** The products a tool's one sign-in brings in, as small labels. */
export function ToolParts({ parts, className }: { parts: ToolPart[]; className?: string }) {
  return (
    <span className={cn('flex flex-wrap gap-1.5', className)}>
      {parts.map(part => (
        <span
          key={part.label}
          className="inline-flex h-6 items-center gap-1.5 rounded-full bg-surface pr-2.5 pl-2 text-[11px] font-medium text-foreground"
        >
          {'type' in part.icon ? (
            <ConnectionIcon type={part.icon.type} size={12} />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element -- a 12px logo
            <img src={part.icon.src} alt="" width={12} height={12} />
          )}
          {part.label}
        </span>
      ))}
    </span>
  )
}
