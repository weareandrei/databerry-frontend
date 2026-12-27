'use client'

/**
 * Decisions for a project's overview graph, real mode: the list, the
 * "Mark a decision" form and the decision view, wired to the API.
 *
 *   const decisions = useChartDecisions(projectId)
 *   <OverviewChartWidget {...decisions.chartProps} />
 *   {decisions.dialogs}
 */

import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import type { Decision } from '@/lib/api'
import { useDecisionMutations, useDecisions } from '@/lib/queries/decisions'
import { DecisionDetailDialog } from './DecisionDetailDialog'
import { DecisionFormDialog } from './DecisionFormDialog'

export function useChartDecisions(projectId: string) {
  const { data: decisions = [] } = useDecisions(projectId)
  const { create, update, remove, analyze } = useDecisionMutations(projectId)

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Decision | null>(null)
  const [defaultDate, setDefaultDate] = useState<string>()
  const [openIds, setOpenIds] = useState<string[]>([])
  // Editing from the decision view: reopen that view when the form closes.
  const [returnTo, setReturnTo] = useState<string[]>([])

  // Live from the cache, so an analysis or edit shows straight away.
  const opened = useMemo(
    () => openIds.map(id => decisions.find(d => d.id === id)).filter((d): d is Decision => !!d),
    [decisions, openIds],
  )

  const chartProps = {
    decisions,
    onAddDecision: (day?: string) => {
      setEditing(null)
      setDefaultDate(day)
      setFormOpen(true)
    },
    onOpenDecisions: (ids: string[]) => setOpenIds(ids),
  }

  const dialogs = (
    <>
      <DecisionFormDialog
        open={formOpen}
        onOpenChange={open => {
          setFormOpen(open)
          if (!open && returnTo.length) {
            setOpenIds(returnTo)
            setReturnTo([])
          }
        }}
        decision={editing}
        defaultDate={defaultDate}
        onSubmit={async input => {
          if (editing) {
            await update.mutateAsync({ id: editing.id, patch: input })
            toast.success('Decision updated')
          } else {
            const d = await create.mutateAsync(input)
            toast.success('Added to the graph', {
              action: { label: 'Open', onClick: () => setOpenIds([d.id]) },
            })
          }
        }}
      />
      <DecisionDetailDialog
        decisions={opened}
        onClose={() => setOpenIds([])}
        onEdit={d => {
          setReturnTo(openIds)
          setOpenIds([])
          setEditing(d)
          setFormOpen(true)
        }}
        onDelete={async d => {
          try {
            await remove.mutateAsync(d.id)
            setOpenIds(ids => ids.filter(id => id !== d.id))
            toast.success('Decision deleted')
          } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Couldn’t delete it. Try again.')
          }
        }}
        onAnalyze={async d => {
          await analyze.mutateAsync(d.id)
        }}
      />
    </>
  )

  return { chartProps, dialogs }
}
