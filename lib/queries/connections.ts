'use client'

/**
 * Per-connection lookups shared across dialogs. (The connections LIST
 * itself still lives in Redux — see the TODO in `hooks/useConnections`.)
 */

import { queryOptions } from '@tanstack/react-query'
import { ALGORITHM, withSignal } from '@/lib/api'

export const connectionKeys = {
  all: ['connections'] as const,
  posthogEvents: (connectionId: string) => ['connections', connectionId, 'posthog-events'] as const,
}

/**
 * A PostHog project's event definitions — the step / event dropdowns in
 * the create-view modal, the funnel editor and the overview event picker
 * all read this one cache entry per connection. Event catalogs change
 * slowly, so reopening a picker within a few minutes is instant.
 */
export function posthogEventDefinitionsQueryOptions(connectionId: string) {
  return queryOptions({
    queryKey: connectionKeys.posthogEvents(connectionId),
    queryFn: ({ signal }) =>
      withSignal(signal, () => ALGORITHM.getPosthogEventDefinitions(connectionId)),
    staleTime: 5 * 60_000,
  })
}
