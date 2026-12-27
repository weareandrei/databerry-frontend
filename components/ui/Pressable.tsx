'use client'

/**
 * The root of every button in the app. It only carries what all of them
 * share; how a button LOOKS is up to what's built on it:
 *
 *   - `Button` (./button): ordinary buttons, with variants and sizes.
 *   - Purpose-built buttons: the landing's `CtaButton`, the hub panel's rows
 *     and buttons, pills, icon buttons, tiles… Each renders `Pressable` (or
 *     `PressableLink` when it navigates) and adds its own look.
 *
 * Shared by all: the hand cursor, press feedback, a visible keyboard focus
 * ring, the disabled state, and `type="button"` unless it submits a form.
 * Don't write a bare `<button>`: build on this instead.
 */

import Link from 'next/link'
import { cn } from '@/lib/utils'

const PRESS = {
  /** Shrinks a little while pressed: buttons, chips. */
  scale: 'active:scale-[0.97]',
  /** Less, for wide rows and tiles, where 0.97 looks like a jump. */
  subtle: 'active:scale-[0.98]',
  /** None: text links, things that move on their own. */
  none: '',
} as const

export type PressFeedback = keyof typeof PRESS

/** The shared classes, for the rare element that can't be a `Pressable`. */
export function pressable(press: PressFeedback = 'scale') {
  return cn(
    'cursor-pointer select-none outline-none',
    'transition-[background-color,border-color,color,opacity,scale,box-shadow] duration-150 ease-out',
    'focus-visible:ring-2 focus-visible:ring-ring/50',
    'disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50',
    PRESS[press],
  )
}

export type PressableProps = React.ComponentProps<'button'> & {
  /** How it reacts to a press. Default `scale`. */
  press?: PressFeedback
}

export function Pressable({ press = 'scale', type = 'button', className, ...props }: PressableProps) {
  return <button type={type} className={cn(pressable(press), className)} {...props} />
}

export type PressableLinkProps = React.ComponentProps<typeof Link> & {
  press?: PressFeedback
}

/** A `Pressable` that navigates. Same-page `#anchors` stay plain anchors, so the browser scrolls. */
export function PressableLink({ press = 'scale', className, href, ...props }: PressableLinkProps) {
  const classes = cn(pressable(press), className)
  if (typeof href === 'string' && href.startsWith('#')) {
    return <a href={href} className={classes} {...(props as React.ComponentProps<'a'>)} />
  }
  return <Link href={href} className={classes} {...props} />
}
