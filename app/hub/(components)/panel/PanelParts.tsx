'use client'

/** What every dialog in the bottom bar is made of. It's dark: text is white, rows are a lighter step. */

import { CaretRight, Check } from '@phosphor-icons/react'
import { ConnectionIcon } from '@/app/hub/(components)/connections/(components)/ConnectionIcon'
import { ISLAND_FOCUS } from '@/app/hub/(components)/navigation/islands/Island'
import { Button } from '@/components/ui/button'
import { Pressable, type PressableProps } from '@/components/ui/Pressable'
import { cn } from '@/lib/utils'

/** The part that scrolls between the header and the footer. */
export const PANEL_SCROLL =
  'min-h-0 overflow-y-auto overscroll-contain px-4 pb-4 sm:px-6 sm:pb-6 [scrollbar-color:rgb(255_255_255/0.2)_transparent] [scrollbar-width:thin]'

const PANEL_ROW = cn(
  'flex w-full min-w-0 items-center gap-3.5 rounded-2xl bg-white/[0.06] p-4 text-left hover:bg-white/[0.11]',
  ISLAND_FOCUS,
)

/** A row you can press: the panel's list item. `on` marks the picked one. */
export function PanelRow({ on, className, ...props }: PressableProps & { on?: boolean }) {
  return (
    <Pressable
      press="subtle"
      aria-pressed={on}
      className={cn(PANEL_ROW, on && 'bg-white/[0.16] hover:bg-white/[0.2]', className)}
      {...props}
    />
  )
}

export function PanelLogo({ type }: { type: string }) {
  return (
    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white text-foreground">
      <ConnectionIcon type={type} size={22} />
    </span>
  )
}

export function PanelRowText({ title, note }: { title: string; note: string }) {
  return (
    <span className="min-w-0 flex-1">
      <span className="block truncate text-sm font-medium text-white">{title}</span>
      <span className="mt-1 block text-[13px] leading-snug text-pretty text-white/60">{note}</span>
    </span>
  )
}

/** There's another step behind this row. */
export function PanelRowCaret() {
  return <CaretRight size={14} weight="bold" aria-hidden className="shrink-0 text-white/40" />
}

export function PanelHeading({ icon, children }: { icon?: React.ReactNode; children: React.ReactNode }) {
  return (
    <h3 className="flex items-center gap-2 pb-3.5 text-sm font-semibold text-white">
      {icon}
      {children}
    </h3>
  )
}

/** Offers a tool that isn't connected yet. */
export function ConnectToolRow({
  tool,
  onClick,
}: {
  tool: { type: string; name: string; gives: string }
  onClick: () => void
}) {
  return (
    <PanelRow onClick={onClick} className="shrink-0">
      <PanelLogo type={tool.type} />
      <PanelRowText title={`Connect ${tool.name}`} note={tool.gives} />
      <PanelRowCaret />
    </PanelRow>
  )
}

/** A row that's on or off, with a number at its end. */
export function PanelToggle({
  label,
  value,
  on,
  onToggle,
}: {
  label: string
  value?: string
  on: boolean
  onToggle: () => void
}) {
  return (
    <PanelRow on={on} onClick={onToggle}>
      <span
        className={cn(
          'flex size-5 shrink-0 items-center justify-center rounded-full transition-colors duration-150 ease-out',
          on ? 'bg-primary text-white' : 'bg-white/10',
        )}
      >
        {on && <Check size={11} weight="bold" aria-hidden />}
      </span>
      <span className="min-w-0 flex-1 truncate text-sm font-medium text-white">{label}</span>
      {value && <span className="shrink-0 text-[13px] text-white/60 tabular-nums">{value}</span>}
    </PanelRow>
  )
}

/** A quiet text button on the dark panel: "Show all", "Change key", a crumb. Size it with `className`. */
export function PanelTextButton({ className, ...props }: PressableProps) {
  return (
    <Pressable
      press="none"
      className={cn('rounded-full font-medium text-white/60 hover:text-white', ISLAND_FOCUS, className)}
      {...props}
    />
  )
}

/** Forms are drawn for a light background: they sit on a white card. */
export function PanelCard({ children }: { children: React.ReactNode }) {
  return <div className="rounded-2xl bg-white p-4 text-foreground sm:p-5">{children}</div>
}

export function PanelNote({ children }: { children: React.ReactNode }) {
  return <p className="py-6 text-center text-sm text-white/60">{children}</p>
}

export function PanelFooter({ note, children }: { note?: string; children: React.ReactNode }) {
  return (
    <div className="flex shrink-0 items-center justify-between gap-4 px-4 pt-3 pb-4 sm:px-6 sm:pt-4 sm:pb-6">
      <p className="min-w-0 text-[13px] text-pretty text-white/60">{note}</p>
      {children}
    </div>
  )
}

/** The panel's main action: brand-coloured, round. */
export function PanelButton(props: {
  onClick: () => void
  disabled?: boolean
  children: React.ReactNode
}) {
  return (
    <Button
      {...props}
      pill
      size="lg"
      className={cn('h-10 px-5 font-semibold', ISLAND_FOCUS)}
    />
  )
}

/** A choice on a panel's white card. `on` marks the picked one. Lay it out with `className`. */
export function CardChoice({ on, className, ...props }: PressableProps & { on: boolean }) {
  return (
    <Pressable
      press="subtle"
      aria-pressed={on}
      className={cn(
        'rounded-xl px-3 py-2.5 text-left',
        on ? 'bg-muted' : 'bg-surface hover:bg-hover-fill',
        className,
      )}
      {...props}
    />
  )
}

/** A `CardChoice` in a list: a check, a title and a note, and maybe something at its end. */
export function CardChoiceRow({
  on,
  title,
  note,
  trailing,
  dim,
  className,
  ...props
}: Omit<PressableProps, 'title'> & {
  on: boolean
  title: string
  note: string
  trailing?: React.ReactNode
  /** Greyed out, but still pickable. */
  dim?: boolean
}) {
  return (
    <CardChoice
      on={on}
      className={cn('flex w-full items-center gap-3', dim && 'opacity-60', className)}
      {...props}
    >
      <span
        className={cn(
          'flex size-5 shrink-0 items-center justify-center rounded-full',
          on ? 'bg-primary text-white' : 'bg-black/[0.06]',
        )}
      >
        {on && <Check size={11} weight="bold" aria-hidden />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{title}</span>
        <span className="block truncate text-xs text-muted-foreground">{note}</span>
      </span>
      {trailing}
    </CardChoice>
  )
}
