'use client'

import { Plus } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { useDashboard } from '@/contexts/DashboardContext'
import { useHubPanel } from '@/hooks/useHubPanel'
import { ConnectionsSection } from './ConnectionsSection'

/** Any MCP server. Kept apart from the tools: it's added by address, not picked from a list. */
export function McpConnectionsSection() {
  const { connections } = useDashboard()
  const panel = useHubPanel()

  return (
    <ConnectionsSection
      title="MCP servers"
      connections={connections.connections.filter(c => c.type === 'mcp')}
      emptyText="No MCP servers yet."
      action={
        <Button
          variant="outline"
          className="gap-1.5 rounded-full px-4"
          onClick={() => panel.open({ kind: 'add-mcp' })}
        >
          <Plus size={14} weight="bold" />
          Add MCP server
        </Button>
      }
    />
  )
}
