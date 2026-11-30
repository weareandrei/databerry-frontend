/** Body of the PostHog retention builder sub-page: start/return events, period and grid size. */
import type { Dispatch, SetStateAction } from 'react'
import { cn } from '@/lib/utils'
import type { RetentionStep } from './types'

export function RetentionStepBody({
  retentionStep,
  setRetentionStep,
}: {
  retentionStep: RetentionStep
  setRetentionStep: Dispatch<SetStateAction<RetentionStep | null>>
}) {
  return (
    <>
      <p className="-mt-1 mb-3 text-xs text-muted-foreground">
        Cohort users by their first <em>start event</em>, then count how many return for the{' '}
        <em>return event</em> in each subsequent period.
      </p>
      {retentionStep.loading && (
        <p className="text-sm text-subtle py-4 text-center">Loading events…</p>
      )}
      {retentionStep.error && (
        <p className="text-sm text-destructive py-4 text-center">{retentionStep.error}</p>
      )}
      {retentionStep.events && retentionStep.events.length === 0 && (
        <p className="text-sm text-subtle py-4 text-center">
          No events found in this PostHog project.
        </p>
      )}
      {retentionStep.events && retentionStep.events.length > 0 && (
        <div className="space-y-3">
          <div className="space-y-1.5">
            <label className="text-sm font-medium">Start event</label>
            <select
              className="w-full text-sm border rounded-md px-2 py-2 bg-background outline-none focus:ring-1 focus:ring-ring"
              value={retentionStep.startEvent}
              onChange={e =>
                setRetentionStep(prev => (prev ? { ...prev, startEvent: e.target.value } : prev))
              }
            >
              <option value="">Select an event…</option>
              {retentionStep.events!.map(def => (
                <option key={def.id ?? def.name} value={def.name}>
                  {def.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-medium">Return event</label>
            <select
              className="w-full text-sm border rounded-md px-2 py-2 bg-background outline-none focus:ring-1 focus:ring-ring"
              value={retentionStep.returnEvent}
              onChange={e =>
                setRetentionStep(prev => (prev ? { ...prev, returnEvent: e.target.value } : prev))
              }
            >
              <option value="">Select an event…</option>
              {retentionStep.events!.map(def => (
                <option key={def.id ?? def.name} value={def.name}>
                  {def.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-medium">Period</label>
            <div className="flex gap-2">
              {(['day', 'week'] as const).map(p => (
                <label
                  key={p}
                  className={cn(
                    'flex-1 cursor-pointer rounded-md border px-3 py-2 text-center text-sm capitalize transition-colors',
                    retentionStep.period === p
                      ? 'border-primary bg-primary/5 text-foreground'
                      : 'border-stroke bg-background text-muted-foreground hover:bg-hover-fill',
                  )}
                >
                  <input
                    type="radio"
                    name="retention-period"
                    value={p}
                    checked={retentionStep.period === p}
                    onChange={() =>
                      setRetentionStep(prev => (prev ? { ...prev, period: p } : prev))
                    }
                    className="hidden"
                  />
                  {p}
                </label>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Cohort rows</label>
              <input
                type="number"
                min={1}
                max={30}
                className="w-full text-sm border rounded-md px-3 py-2 bg-background outline-none focus:ring-1 focus:ring-ring"
                value={retentionStep.cohortCount}
                onChange={e =>
                  setRetentionStep(prev =>
                    prev
                      ? {
                          ...prev,
                          cohortCount: Math.max(1, Math.min(30, Number(e.target.value) || 1)),
                        }
                      : prev,
                  )
                }
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Periods (cols)</label>
              <input
                type="number"
                min={1}
                max={30}
                className="w-full text-sm border rounded-md px-3 py-2 bg-background outline-none focus:ring-1 focus:ring-ring"
                value={retentionStep.retentionPeriods}
                onChange={e =>
                  setRetentionStep(prev =>
                    prev
                      ? {
                          ...prev,
                          retentionPeriods: Math.max(1, Math.min(30, Number(e.target.value) || 1)),
                        }
                      : prev,
                  )
                }
              />
            </div>
          </div>
        </div>
      )}
    </>
  )
}
