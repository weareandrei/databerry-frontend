'use client'

/** Settings of one project: its sign-up event, and the tiles in Overview's top row. */

import { useCallback } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { PROJECT_SETTINGS, withSignal, type ProjectSettings } from '@/lib/api'

export const projectSettingsKeys = {
  project: (projectId: string) => ['project-settings', projectId] as const,
}

export function useProjectSettings(projectId: string) {
  return useQuery({
    queryKey: projectSettingsKeys.project(projectId),
    queryFn: ({ signal }) => withSignal(signal, () => PROJECT_SETTINGS.get(projectId)),
    staleTime: 5 * 60_000,
  })
}

/** Saves the picked tiles; they change on screen right away. */
export function useSaveKeyTiles(projectId: string, onError: () => void) {
  const qc = useQueryClient()
  const key = projectSettingsKeys.project(projectId)

  const { mutate } = useMutation({
    mutationKey: key,
    // One after another, so quick clicks can't overwrite each other.
    scope: { id: key.join(':') },
    mutationFn: (keyTiles: string[]) => PROJECT_SETTINGS.update(projectId, { keyTiles }),
    onMutate: async keyTiles => {
      await qc.cancelQueries({ queryKey: key })
      qc.setQueryData<ProjectSettings>(key, old => old && { ...old, keyTiles })
    },
    onError: () => {
      void qc.invalidateQueries({ queryKey: key })
      onError()
    },
  })
  return useCallback((keyTiles: string[]) => mutate(keyTiles), [mutate])
}
