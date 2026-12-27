'use client'

import { useMemo } from 'react'
import { buildPersonActivity } from '@/app/hub/project/(components)/person-events/buildPersonActivity'
import type { PersonRow } from '@/lib/api'
import { usePersonEvents } from '@/lib/queries/people'
import { PanelButton, PanelNote } from './PanelParts'
import { PersonPanel } from './PersonPanel'

export function PersonStep({ person }: { person: PersonRow }) {
  const { data: events, isError, isFetching, refetch } = usePersonEvents(person.id)
  const activity = useMemo(() => (events ? buildPersonActivity(events) : null), [events])

  return (
    <PersonPanel
      person={{
        id: person.id,
        name: person.displayName,
        email: person.primaryEmail,
        country: person.country,
        source: person.initialSource,
        lastSeenAt: person.lastSeenAt,
      }}
      activity={activity}
      notice={
        // While trying again it shows loading, not the same failure.
        isError && !events && !isFetching ? (
          <div className="flex flex-col items-center pt-4">
            <PanelNote>Couldn’t load what they did.</PanelNote>
            <PanelButton onClick={() => void refetch()}>Try again</PanelButton>
          </div>
        ) : undefined
      }
      // There's older activity than was read.
      partial={(events ?? []).some(e => e.properties?.moreBefore === true)}
    />
  )
}
