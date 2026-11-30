/** Stripe step 1: choose Stripe Connect OAuth or a manual restricted key. */
import { Warning } from '@phosphor-icons/react'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { Button } from '@/components/ui/button'

export function StripeChooseView({
  onOAuth,
  onManual,
}: {
  onOAuth: () => void
  onManual: () => void
}) {
  return (
    <div className="space-y-3">
      <Button variant="outline" onClick={onOAuth} className="w-full justify-start h-auto p-4">
        <div className="flex items-start justify-between gap-2 w-full text-left">
          <div>
            <p className="text-sm font-medium">Quick setup via Stripe Connect</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              One click — redirects to Stripe to authorise access.
            </p>
          </div>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger>
                {/* Swapped Info → Warning + amber tint so the warning is
                    visible BEFORE the user hovers — otherwise a "Quick
                    setup" CTA with a quiet grey info dot reads as
                    "it's fine, just informational." */}
                <span className="shrink-0 mt-0.5 text-amber-600" onClick={e => e.stopPropagation()}>
                  <Warning size={14} weight="fill" />
                </span>
              </TooltipTrigger>
              {/* Yellow warning style overrides the default dark tooltip
                  chrome from shadcn — `!` on each utility wins against
                  the primitive's `bg-primary text-primary-foreground`
                  defaults without us having to subclass the component. */}
              <TooltipContent
                side="left"
                className="max-w-64 !bg-amber-50 !text-amber-900 !border !border-amber-200"
              >
                <p className="text-xs">
                  <span className="font-semibold">Experimental.</span> Stripe Connect onboarding for
                  Databerry is still being hardened — we&apos;ve hit edge cases with mode mismatches
                  and account scoping. For now, the{' '}
                  <span className="font-semibold">Manual API key</span> option below is the more
                  reliable way to connect.
                </p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      </Button>

      <Button
        variant="outline"
        onClick={onManual}
        className="w-full justify-start h-auto p-4 text-left"
      >
        <div>
          <p className="text-sm font-medium">Manual API key</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            Paste a Stripe Restricted Key with read-only permissions. Takes ~3 minutes to set up —
            safer for privacy-conscious users.
          </p>
        </div>
      </Button>
    </div>
  )
}
