'use client'

import { PageBody } from '@/app/hub/(components)/layout/PageBody'
import { useDashboard } from '@/contexts/DashboardContext'
import { AddConnectionButton } from './(components)/AddConnectionButton'
import { ConnectionsSection } from './(components)/ConnectionsSection'
import { McpConnectionsSection } from './(components)/McpConnectionsSection'

/** Every connection of every project. */
export default function ConnectionsPage() {
  const { connections } = useDashboard()
  return (
    <PageBody title="Connections">
      <ConnectionsSection
        title="Tools"
        connections={connections.connections.filter(c => c.type !== 'mcp')}
        emptyText="No connections yet."
        action={<AddConnectionButton projectId={null} />}
      />
      <McpConnectionsSection />
    </PageBody>
  )
}
