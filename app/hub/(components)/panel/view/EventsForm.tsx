'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { posthogEventDefinitionsQueryOptions } from '@/lib/queries/connections'
import { cn } from '@/lib/utils'
import type { Connection } from '@/types/connection'
import { PANEL_SCROLL, PanelButton, PanelFooter, PanelNote, PanelToggle } from '../PanelParts'
import { useUnsaved } from '../useUnsaved'

const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 })

/** Each picked event becomes its own view. */
export function EventsForm({
  connection,
  saving,
  onAdd,
  onUnsavedChange,
}: {
  connection: Connection
  saving: boolean
  onAdd: (eventNames: readonly string[]) => void
  onUnsavedChange: (unsaved: boolean) => void
}) {
  const { data: events, error } = useQuery(posthogEventDefinitionsQueryOptions(connection.id))
  const [picked, setPicked] = useState<readonly string[]>([])
  useUnsaved(picked.length > 0, onUnsavedChange)

  return (
    <>
      {!events || events.length === 0 ? (
        <PanelNote>
          {error ? error.message : events ? 'No events in PostHog yet.' : 'Loading your events…'}
        </PanelNote>
      ) : (
        <ul className={cn(PANEL_SCROLL, 'grid grid-cols-1 gap-3 pt-2 sm:grid-cols-2')}>
          {events.map(e => {
            const on = picked.includes(e.name)
            return (
              <li key={e.id ?? e.name} className="flex">
                <PanelToggle
                  label={e.name}
                  value={compact.format(e.volume_30_day ?? e.computed_volume)}
                  on={on}
                  onToggle={() => setPicked(p => (on ? p.filter(n => n !== e.name) : [...p, e.name]))}
                />
              </li>
            )
          })}
        </ul>
      )}
      <PanelFooter note="Counts are for the last 30 days.">
        <PanelButton disabled={picked.length === 0 || saving} onClick={() => onAdd(picked)}>
          {saving ? 'Adding…' : picked.length > 1 ? `Add ${picked.length} views` : 'Add view'}
        </PanelButton>
      </PanelFooter>
    </>
  )
}
