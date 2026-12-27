'use client'

/**
 * The ordinary button: a `Pressable` with a look picked by props.
 *
 *   variant  what it is: `default` (brand), `dark`, `outline`, `secondary`,
 *            `ghost`, `destructive`, `link`, and `panel` for the hub's dark
 *            panel
 *   size     `xs` … `xl` for text buttons, `icon-*` for square icon buttons
 *   pill     fully round ends (the app's small action buttons) instead of
 *            rounded corners
 *
 * Anything with a look of its own (the landing's `CtaButton`, panel rows,
 * tiles) is built on `Pressable` directly, not by stretching this.
 */

import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'
import { Pressable, PressableLink, type PressFeedback } from './Pressable'

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-lg border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        /** Brand colour: the main action on a light surface. */
        default: 'bg-primary text-primary-foreground hover:bg-primary/90',
        /** Black: a strong action that isn't the brand's. */
        dark: 'bg-foreground text-background hover:bg-foreground/85',
        outline:
          'border-border bg-background hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground',
        secondary:
          'bg-secondary text-secondary-foreground hover:bg-secondary/80 aria-expanded:bg-secondary aria-expanded:text-secondary-foreground',
        ghost: 'hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground',
        destructive:
          'bg-destructive/10 text-destructive hover:bg-destructive/20 focus-visible:ring-destructive/20',
        link: 'text-primary underline-offset-4 hover:underline',
        /** A quiet button on the hub's dark panel. */
        panel: 'bg-white/10 text-white hover:bg-white/15',
      },
      size: {
        default:
          'h-8 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2',
        xs: "h-6 gap-1 rounded-[min(var(--radius-md),10px)] px-2 text-xs [&_svg:not([class*='size-'])]:size-3",
        sm: "h-7 gap-1 rounded-[min(var(--radius-md),12px)] px-2.5 text-[0.8rem] [&_svg:not([class*='size-'])]:size-3.5",
        lg: 'h-9 gap-1.5 px-3',
        /** The hub panel's and forms' main button. */
        xl: 'h-11 gap-2 px-5',
        icon: 'size-8',
        'icon-xs': "size-6 rounded-[min(var(--radius-md),10px)] [&_svg:not([class*='size-'])]:size-3",
        'icon-sm': 'size-7 rounded-[min(var(--radius-md),12px)]',
        'icon-lg': 'size-9',
      },
      pill: {
        true: 'rounded-full',
        false: '',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
      pill: false,
    },
  },
)

type Look = VariantProps<typeof buttonVariants> & { press?: PressFeedback }

function Button({
  className,
  variant,
  size,
  pill,
  press = variant === 'link' ? 'none' : 'scale',
  ...props
}: React.ComponentProps<typeof Pressable> & Look) {
  return (
    <Pressable
      data-slot="button"
      press={press}
      className={cn(buttonVariants({ variant, size, pill }), className)}
      {...props}
    />
  )
}

/** A `Button` that navigates. */
function ButtonLink({
  className,
  variant,
  size,
  pill,
  press = variant === 'link' ? 'none' : 'scale',
  ...props
}: React.ComponentProps<typeof PressableLink> & Look) {
  return (
    <PressableLink
      data-slot="button"
      press={press}
      className={cn(buttonVariants({ variant, size, pill }), className)}
      {...props}
    />
  )
}

export { Button, ButtonLink, buttonVariants }
