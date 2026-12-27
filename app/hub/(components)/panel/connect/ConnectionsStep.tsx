'use client'

import { useEffect, useRef } from 'react'
import { Plus } from '@phosphor-icons/react'
import { useRouter } from 'next/navigation'
import { ConnectionIcon } from '@/app/hub/(components)/connections/(components)/ConnectionIcon'
import { TOOLS } from '@/constants/tools'
import { useDashboard } from '@/contexts/DashboardContext'
import { usePlanLimits } from '@/hooks/usePlanLimits'
import { useProjectConnections } from '@/hooks/useProjectConnections'
import { cn } from '@/lib/utils'
import { PANEL_SCROLL, PanelButton, PanelFooter, PanelHeading, PanelRowCaret } from '../PanelParts'
import { MenuButton, MenuList } from '../MenuParts'
import { ToolGrid } from '../ToolGrid'
import type { HubPanelStep } from '../hubPanelSteps'

/** What's connected, what else can be, and the MCP servers the chat can use. */
export function ConnectionsStep({
  projectId,
  go,
  onClose,
  focus,
}: {
  projectId: string | null
  go: (step: HubPanelStep) => void
  onClose: () => void
  /** Open scrolled to this part. */
  focus?: 'mcp'
}) {
  const router = useRouter()
  const { connections: ctx } = useDashboard()
  const { enforceConnectionLimit } = usePlanLimits()
  const { connections: all, find } = useProjectConnections(projectId)
  // MCP servers have their own part, under the connected tools.
  const connections = all.filter(c => c.type !== 'mcp')
  const mcpServers = ctx.connections.filter(c => c.type === 'mcp')
  const mcpRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (focus === 'mcp') mcpRef.current?.scrollIntoView({ block: 'start' })
  }, [focus])

  return (
    <>
      <div className={cn(PANEL_SCROLL, 'flex flex-col gap-8 pt-2')}>
        {connections.length > 0 && (
          <MenuList>
            {connections.map(c => (
              <li key={c.id}>
                <MenuButton onClick={() => go({ id: 'connection', connectionId: c.id, name: c.name })}>
                  <ConnectionIcon type={c.type} size={18} />
                  <span className="min-w-0 flex-1 truncate">
                    {c.name}
                  </span>
                  {(c.status === 'needs_reauth' || c.status === 'needs_setup' || c.status === 'error') && (
                    <span className="shrink-0 text-[13px] font-medium text-amber-300">
                      {c.status === 'needs_setup' ? 'Finish setup' : 'Needs attention'}
                    </span>
                  )}
                  <PanelRowCaret />
                </MenuButton>
              </li>
            ))}
          </MenuList>
        )}
        <section ref={mcpRef} aria-label="MCP servers" className="scroll-mt-2">
          <PanelHeading>MCP servers</PanelHeading>
          <p className="-mt-2 pb-3.5 text-[13px] leading-snug text-white/60">
            Other tools the chat can read from, added by their address.
          </p>
          <MenuList>
            {mcpServers.map(c => (
              <li key={c.id}>
                <MenuButton onClick={() => go({ id: 'connection', connectionId: c.id, name: c.name })}>
                  <ConnectionIcon type={c.type} size={18} />
                  <span className="min-w-0 flex-1 truncate">{c.name}</span>
                  {(c.status === 'needs_reauth' || c.status === 'error') && (
                    <span className="shrink-0 text-[13px] font-medium text-amber-300">Needs attention</span>
                  )}
                  <PanelRowCaret />
                </MenuButton>
              </li>
            ))}
            <li>
              <MenuButton onClick={() => go({ id: 'add-mcp' })} className="text-white/80 hover:text-white">
                <Plus size={18} weight="bold" aria-hidden className="text-white/60" />
                Add MCP server
              </MenuButton>
            </li>
          </MenuList>
        </section>

        <ToolGrid
          title={connections.length > 0 ? 'Add another' : 'Connect a tool'}
          // Without a project there can be one of each per project.
          tools={projectId ? TOOLS.filter(t => !find(t.type)) : TOOLS}
          onPick={tool => {
            if (enforceConnectionLimit(tool.type === 'stripe_manual' ? 'stripe' : tool.type))
              go({ id: 'connect', tool })
          }}
        />
      </div>
      <PanelFooter note="Move or remove connections.">
        <PanelButton
          onClick={() => {
            onClose()
            router.push('/hub/connections')
          }}
        >
          All connections
        </PanelButton>
      </PanelFooter>
    </>
  )
}
