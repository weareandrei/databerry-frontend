/** Body of the PostHog event-picker sub-page: one selectable card per event definition. */
import { cn } from '@/lib/utils'
import type { EventsStep } from './types'

export function EventsStepBody({
  eventsStep,
  selectedEvents,
  toggleEvent,
}: {
  eventsStep: EventsStep
  selectedEvents: Set<string>
  toggleEvent: (eventName: string) => void
}) {
  return (
    <>
      <p className="-mt-1 mb-3 text-xs text-muted-foreground">
        Each selected event becomes a {eventsStep.displayMode === 'chart' ? 'chart' : 'value'} tile.
      </p>
      {eventsStep.loading && (
        <p className="text-sm text-subtle py-4 text-center">Loading events…</p>
      )}
      {eventsStep.error && (
        <p className="text-sm text-destructive py-4 text-center">{eventsStep.error}</p>
      )}
      {eventsStep.events && eventsStep.events.length === 0 && (
        <p className="text-sm text-subtle py-4 text-center">No events found.</p>
      )}
      {eventsStep.events && eventsStep.events.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-2">
          {eventsStep.events.map((def, i) => {
            const isSelected = selectedEvents.has(def.name)
            const volume = def.volume_30_day ?? def.computed_volume
            const urlPath = def.last_url ?? null
            return (
              <div
                key={def.id ?? i}
                onClick={() => toggleEvent(def.name)}
                className={cn(
                  'rounded-lg border p-3 flex flex-col gap-2 cursor-pointer transition-all select-none',
                  isSelected
                    ? 'border-primary bg-primary/5'
                    : 'border-stroke bg-white hover:bg-hover-fill',
                )}
              >
                <p className="text-sm font-semibold text-foreground truncate">{def.name}</p>
                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-subtle">30d events</span>
                    <span className="text-xs font-medium text-muted-foreground">
                      {volume.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-subtle">Last seen</span>
                    <span className="text-xs font-medium text-muted-foreground">
                      {def.last_seen_at ? new Date(def.last_seen_at).toLocaleDateString() : '—'}
                    </span>
                  </div>
                  {urlPath && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-subtle shrink-0">Last URL</span>
                      <span className="text-xs font-medium text-muted-foreground truncate text-right">
                        {urlPath}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </>
  )
}
