'use client'

import { ConnectionsList } from '@/app/hub/(components)/connections/ConnectionsList'
import { useDashboard } from '@/contexts/DashboardContext'
import { useHubPanel } from '@/hooks/useHubPanel'
import type { Connection } from '@/types/connection'

/** A list of connections with its heading; clicking one opens its details. */
export function ConnectionsSection({
  title,
  action,
  connections,
  emptyText,
  showProject = true,
}: {
  title: string
  action?: React.ReactNode
  connections: Connection[]
  emptyText: string
  showProject?: boolean
}) {
  const { connections: ctx, projects } = useDashboard()
  const panel = useHubPanel()

  return (
    <section>
      <div className="flex min-h-10 items-center justify-between gap-3 pb-3">
        <h2 className="text-base font-semibold text-foreground">{title}</h2>
        {action}
      </div>
      <div className="overflow-hidden rounded-2xl bg-surface">
        <ConnectionsList
          connections={connections}
          projects={projects.projects}
          loading={ctx.loading}
          emptyText={emptyText}
          onSelect={c => panel.open({ kind: 'connection', connectionId: c.id, name: c.name })}
          onDelete={ctx.deleteConnection}
          onReassign={ctx.reassignProject}
          onReloadStripe={ctx.reloadStripe}
          showProject={showProject}
        />
      </div>
    </section>
  )
}
