'use client'

/**
 * Decisions pinned to a project's graph — one cache per project, shared
 * by every chart of that project.
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ALGORITHM, withSignal, type Decision, type DecisionInput } from '@/lib/api'

export const decisionKeys = {
  project: (projectId: string) => ['decisions', projectId] as const,
}

export function useDecisions(projectId: string | null | undefined) {
  return useQuery({
    queryKey: decisionKeys.project(projectId ?? ''),
    queryFn: ({ signal }) => withSignal(signal, () => ALGORITHM.getDecisions(projectId!)),
    enabled: !!projectId,
    staleTime: 5 * 60 * 1000,
  })
}

/** Create / edit / delete / analyse — each keeps the project's list current. */
export function useDecisionMutations(projectId: string) {
  const qc = useQueryClient()
  const key = decisionKeys.project(projectId)

  const put = (d: Decision) =>
    qc.setQueryData<Decision[]>(key, list => {
      const rest = (list ?? []).filter(x => x.id !== d.id)
      return [...rest, d].sort(
        (a, b) => a.happenedOn.localeCompare(b.happenedOn) || a.createdAt.localeCompare(b.createdAt),
      )
    })

  const create = useMutation({
    mutationFn: (input: DecisionInput) => ALGORITHM.createDecision(projectId, input),
    onSuccess: put,
  })
  const update = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<DecisionInput> }) =>
      ALGORITHM.updateDecision(id, patch),
    onSuccess: put,
  })
  const remove = useMutation({
    mutationFn: (id: string) => ALGORITHM.deleteDecision(id).then(() => id),
    onSuccess: id => qc.setQueryData<Decision[]>(key, list => (list ?? []).filter(x => x.id !== id)),
  })
  const analyze = useMutation({
    mutationFn: (id: string) => ALGORITHM.analyzeDecision(id),
    // "Too early" results aren't stored server-side, but showing them is right.
    onSuccess: put,
  })

  return { create, update, remove, analyze }
}
