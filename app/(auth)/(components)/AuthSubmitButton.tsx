'use client'

/**
 * The black, full-width submit button at the bottom of every auth form
 * (login, signup, wishlist, forgot and reset password).
 */

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export function AuthSubmitButton({ className, ...props }: React.ComponentProps<typeof Button>) {
  return <Button type="submit" variant="dark" size="xl" className={cn('w-full', className)} {...props} />
}
