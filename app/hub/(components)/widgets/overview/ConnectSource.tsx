'use client'

/** Stands in for a main block until its tool is connected: what you'd get, and the one step to get it. */

import { ConnectionIcon } from '@/app/hub/(components)/connections/(components)/ConnectionIcon'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'

export function ConnectSource({
  type,
  name,
  gives,
  onConnect,
  className,
}: {
  type: string
  name: string
  /** Ends the sentence "Connect Stripe to see …". */
  gives: string
  onConnect: () => void
  className?: string
}) {
  return (
    <div
      className={cn(
        'flex h-full min-h-[260px] flex-col items-center justify-center gap-4 rounded-[20px] bg-surface p-6 text-center',
        className,
      )}
    >
      <span className="flex size-12 items-center justify-center rounded-2xl bg-white">
        <ConnectionIcon type={type} size={24} />
      </span>
      <p className="max-w-[34ch] text-sm text-pretty text-muted-foreground">
        Connect {name} to see {gives}.
      </p>
      <Button variant="dark" size="lg" pill onClick={onConnect} className="px-4 font-semibold">
        Connect {name}
      </Button>
    </div>
  )
}
