'use client'

import { PageBody } from '@/app/hub/(components)/layout/PageBody'
import { McpConnectionsSection } from '../(components)/McpConnectionsSection'

/** Only the MCP servers; they're on the connections page too. */
export default function McpConnectionsPage() {
  return (
    <PageBody title="MCP servers">
      <McpConnectionsSection />
    </PageBody>
  )
}
