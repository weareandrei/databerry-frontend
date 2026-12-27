'use client'

import { useParams } from 'next/navigation'
import { PageBody } from '@/app/hub/(components)/layout/PageBody'
import { AddConnectionButton } from '@/app/hub/connections/(components)/AddConnectionButton'
import { ConnectionsSection } from '@/app/hub/connections/(components)/ConnectionsSection'
import { useProjectConnections } from '@/hooks/useProjectConnections'

/** What feeds this project: its own connections and the ones all projects share. */
export default function ProjectConnectionsPage() {
  const { projectId } = useParams<{ projectId: string }>()
  const { connections } = useProjectConnections(projectId)
  return (
    <PageBody title="Connections">
      <ConnectionsSection
        title="Connections"
        connections={connections}
        emptyText="Nothing connected to this project yet."
        action={<AddConnectionButton projectId={projectId} />}
        showProject={false}
      />
    </PageBody>
  )
}
