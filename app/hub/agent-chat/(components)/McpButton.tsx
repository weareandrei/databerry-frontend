'use client'

import { Plugs } from '@phosphor-icons/react'
import { useDashboard } from '@/contexts/DashboardContext'
import { useHubPanel } from '@/hooks/useHubPanel'
import { Button } from '@/components/ui/button'

/** The MCP servers the chat can use; opens them in the connections panel. */
export function McpButton() {
  const panel = useHubPanel()
  const { connections } = useDashboard()
  const count = connections.connections.filter(c => c.type === 'mcp').length
  return (
    <McpButtonLook
      count={count}
      onClick={() => panel.open({ kind: 'connections', projectId: null, section: 'mcp' })}
    />
  )
}

/** Its look alone, for places without a signed-in hub (the landing's showcase). */
export function McpButtonLook({ count, ...props }: { count: number } & React.ComponentProps<typeof Button>) {
  return (
    <Button variant="outline" pill {...props}>
      <Plugs size={14} aria-hidden className="size-3.5 text-muted-foreground" />
      {count === 0 ? 'Add MCP server' : `MCP servers · ${count}`}
    </Button>
  )
}
