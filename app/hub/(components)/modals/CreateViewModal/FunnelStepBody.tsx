/** Body of the PostHog funnel builder sub-page: ordered step selects + conversion window. */
import type { Dispatch, SetStateAction } from 'react'
import { Plus } from '@phosphor-icons/react'
import type { FunnelStep } from './types'

const CONVERSION_WINDOW_OPTIONS: { label: string; seconds: number }[] = [
  { label: '1 hour', seconds: 60 * 60 },
  { label: '24 hours', seconds: 60 * 60 * 24 },
  { label: '7 days', seconds: 60 * 60 * 24 * 7 },
  { label: '30 days', seconds: 60 * 60 * 24 * 30 },
]

export function FunnelStepBody({
  funnelStep,
  setFunnelStep,
  updateFunnelStep,
  addFunnelStep,
  removeFunnelStep,
}: {
  funnelStep: FunnelStep
  setFunnelStep: Dispatch<SetStateAction<FunnelStep | null>>
  updateFunnelStep: (idx: number, eventName: string) => void
  addFunnelStep: () => void
  removeFunnelStep: (idx: number) => void
}) {
  return (
    <>
      <p className="-mt-1 mb-3 text-xs text-muted-foreground">
        Pick 2–5 ordered events. We&apos;ll show how many users complete each step within the
        conversion window.
      </p>
      {funnelStep.loading && (
        <p className="text-sm text-subtle py-4 text-center">Loading events…</p>
      )}
      {funnelStep.error && (
        <p className="text-sm text-destructive py-4 text-center">{funnelStep.error}</p>
      )}
      {funnelStep.events && funnelStep.events.length === 0 && (
        <p className="text-sm text-subtle py-4 text-center">
          No events found in this PostHog project.
        </p>
      )}
      {funnelStep.events && funnelStep.events.length > 0 && (
        <>
          <div className="flex flex-col gap-2">
            {funnelStep.steps.map((stepEvent, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <span className="w-6 shrink-0 text-xs text-muted-foreground tabular-nums text-right">
                  {idx + 1}.
                </span>
                <select
                  className="flex-1 text-sm border rounded-md px-2 py-2 bg-background outline-none focus:ring-1 focus:ring-ring"
                  value={stepEvent}
                  onChange={e => updateFunnelStep(idx, e.target.value)}
                >
                  <option value="">Select an event…</option>
                  {funnelStep.events!.map(def => (
                    <option key={def.id ?? def.name} value={def.name}>
                      {def.name}
                    </option>
                  ))}
                </select>
                {funnelStep.steps.length > 2 && (
                  <button
                    type="button"
                    onClick={() => removeFunnelStep(idx)}
                    className="shrink-0 text-xs text-muted-foreground hover:text-destructive px-1"
                    aria-label={`Remove step ${idx + 1}`}
                  >
                    ✕
                  </button>
                )}
              </div>
            ))}
          </div>

          {funnelStep.steps.length < 5 && (
            <button
              type="button"
              onClick={addFunnelStep}
              className="mt-2 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
            >
              <Plus size={11} weight="bold" />
              Add step
            </button>
          )}

          <div className="mt-4 space-y-1.5">
            <label className="text-sm font-medium">Conversion window</label>
            <select
              className="w-full text-sm border rounded-md px-2 py-2 bg-background outline-none focus:ring-1 focus:ring-ring"
              value={funnelStep.conversionWindowSeconds}
              onChange={e =>
                setFunnelStep(prev =>
                  prev ? { ...prev, conversionWindowSeconds: Number(e.target.value) } : prev,
                )
              }
            >
              {CONVERSION_WINDOW_OPTIONS.map(opt => (
                <option key={opt.seconds} value={opt.seconds}>
                  {opt.label}
                </option>
              ))}
            </select>
            <p className="text-xs text-muted-foreground">
              Max time between step 1 and the final step to still count as a conversion.
            </p>
          </div>
        </>
      )}
    </>
  )
}
