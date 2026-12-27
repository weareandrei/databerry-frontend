'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ConnectionIcon } from '@/app/hub/(components)/connections/(components)/ConnectionIcon'
import {
  eventLabel,
  eventTileId,
  keyTileIds,
  useKeyTiles,
} from '@/app/hub/project/(components)/useKeyTiles'
import { TOOLS } from '@/constants/tools'
import { useGlobalDates } from '@/hooks/useGlobalDates'
import { useProjectConnections } from '@/hooks/useProjectConnections'
import { posthogEventDefinitionsQueryOptions } from '@/lib/queries/connections'
import { useProjectSettings, useSaveKeyTiles } from '@/lib/queries/projectSettings'
import { KeyTilePicker } from './KeyTilePicker'
import { PanelHeading, PanelNote, PanelTextButton, PanelToggle } from './PanelParts'
import type { HubPanelStep } from './hubPanelSteps'

/** The server keeps no more than this. */
const MAX_TILES = 20
const EVENTS_AT_FIRST = 10
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 })

/** Picks the tiles in a project's top row. */
export function EditNumbersStep({
  projectId,
  go,
  onDone,
}: {
  projectId: string
  go: (step: HubPanelStep) => void
  onDone: () => void
}) {
  const { from, to, bucketSize } = useGlobalDates()
  const { find } = useProjectConnections(projectId)
  const { data: settings } = useProjectSettings(projectId)
  const save = useSaveKeyTiles(projectId, () => toast.error('Couldn’t save your numbers'))
  const { groups } = useKeyTiles({ projectId, dateFrom: from, dateTo: to, bucketSize }, 'all')
  const posthog = find('posthog')
  const picked = keyTileIds(settings?.keyTiles)

  const toggle = (id: string) => {
    // Until the pick is known, a click would overwrite it.
    if (!settings) return
    if (picked.includes(id)) return save(picked.filter(p => p !== id))
    if (picked.length >= MAX_TILES) return void toast.error(`That’s the most: ${MAX_TILES} numbers`)
    save([...picked, id])
  }

  return (
    <KeyTilePicker
      groups={groups}
      missing={TOOLS.filter(t => t.type !== 'webhook' && !find(t.type))}
      picked={picked}
      onToggle={toggle}
      onConnect={tool => go({ id: 'connect', tool })}
      onDone={onDone}
      extra={posthog && <EventToggles connectionId={posthog.id} picked={picked} onToggle={toggle} />}
    />
  )
}

/** How often something happened, for any event in PostHog. */
function EventToggles({
  connectionId,
  picked,
  onToggle,
}: {
  connectionId: string
  picked: readonly string[]
  onToggle: (tileId: string) => void
}) {
  const { data, isError } = useQuery(posthogEventDefinitionsQueryOptions(connectionId))
  const [showAll, setShowAll] = useState(false)
  const events = (data ?? [])
    .map(e => ({ name: e.name, volume: e.volume_30_day ?? e.computed_volume }))
    .sort((a, b) => b.volume - a.volume)
  // Picked ones stay in sight however rare they are.
  const shown = showAll
    ? events
    : events.filter((e, i) => i < EVENTS_AT_FIRST || picked.includes(eventTileId(e.name)))

  return (
    <section>
      <PanelHeading icon={<ConnectionIcon type="posthog" size={16} />}>PostHog events</PanelHeading>
      {!data && <PanelNote>{isError ? 'Couldn’t load your events.' : 'Loading your events…'}</PanelNote>}
      {data && events.length === 0 && <PanelNote>No events in PostHog yet.</PanelNote>}
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {shown.map(({ name, volume }) => (
          <li key={name} className="flex">
            <PanelToggle
              label={eventLabel(name)}
              value={compact.format(volume)}
              on={picked.includes(eventTileId(name))}
              onToggle={() => onToggle(eventTileId(name))}
            />
          </li>
        ))}
      </ul>
      {shown.length < events.length && (
        <PanelTextButton onClick={() => setShowAll(true)} className="mt-3 px-2 py-1 text-[13px]">
          Show all {events.length}
        </PanelTextButton>
      )}
    </section>
  )
}
