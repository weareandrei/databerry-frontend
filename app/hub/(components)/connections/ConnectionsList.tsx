'use client'

/**
 * Shared connections list — the rows used by the workspace connections
 * page (`/hub/connections`, regular and MCP sections), the mobile MCP page
 * and the project-scoped page (`/hub/project/[id]/connections`).
 *
 * Each row: the integration's icon, the connection's name, and under it a
 * line of badges — the project scope (a select with the project's logo:
 * click to move the connection), a health badge when the connection is
 * failing, the MCP server for MCP rows, and when it was connected. The
 * icon already says which integration it is, and settings like the GA
 * property live in the detail view, so neither is repeated here (a GA
 * property named after a project read as a second project). A round menu
 * button slides in from the right on hover. Clicking the row opens the
 * caller's detail surface.
 */

import { ArrowsClockwise, DotsThree, Info, Plug, Trash } from '@phosphor-icons/react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ConnectionIcon } from '@/app/hub/(components)/connections/(components)/ConnectionIcon'
import { ProjectScopePill } from '@/app/hub/connections/(components)/ProjectScopePill'
import { isOAuthConnectionType } from '@/lib/connections/connectionFlows'
import { reconnectConnection } from './reconnectConnection'
import type { Connection } from '@/types/connection'
import type { Project } from '@/types/project'

const isStripeType = (type: string) => type === 'stripe' || type === 'stripe_manual'

/** OAuth connections whose credentials (or provider calls) are failing —
 *  the row menu offers an in-place Reconnect for these. */
const canOfferReconnect = (connection: Connection) =>
  isOAuthConnectionType(connection.type) &&
  (connection.status === 'needs_reauth' || connection.status === 'error')

interface ConnectionsListProps {
  connections: Connection[]
  projects: Project[]
  loading: boolean
  emptyText: string
  onSelect: (connection: Connection) => void
  onDelete: (connectionId: string) => void
  onReassign: (connectionId: string, projectId: string | null) => void
  /** When provided, Stripe rows get a "Refresh data from Stripe" action. */
  onReloadStripe?: (connectionId: string) => void
  /** Show each row's project. Off inside a project, where it's that project
   *  anyway — shared ("Common") connections still say so. */
  showProject?: boolean
}

export function ConnectionsList({
  connections,
  projects,
  loading,
  emptyText,
  onSelect,
  onDelete,
  onReassign,
  onReloadStripe,
  showProject = true,
}: ConnectionsListProps) {
  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <ArrowsClockwise size={16} weight="bold" className="text-muted-foreground animate-spin" />
      </div>
    )
  }
  if (connections.length === 0) {
    return <p className="text-sm text-subtle px-4 py-5">{emptyText}</p>
  }
  return (
    <div className="divide-y divide-stroke">
      {connections.map(connection => (
        <ConnectionRow
          key={connection.id}
          connection={connection}
          projects={projects}
          onSelect={onSelect}
          onDelete={onDelete}
          onReassign={onReassign}
          onReloadStripe={onReloadStripe}
          showProject={showProject}
        />
      ))}
    </div>
  )
}

interface ConnectionRowProps {
  connection: Connection
  projects: Project[]
  onSelect: (connection: Connection) => void
  onDelete: (connectionId: string) => void
  onReassign: (connectionId: string, projectId: string | null) => void
  onReloadStripe?: (connectionId: string) => void
  showProject: boolean
}

function ConnectionRow({
  connection,
  projects,
  onSelect,
  onDelete,
  onReassign,
  onReloadStripe,
  showProject,
}: ConnectionRowProps) {
  // null projectId == "Common" (shared across every project the user owns).
  const projectName = connection.projectId
    ? (projects.find(p => p.id === connection.projectId)?.name ?? 'Project')
    : 'Common'

  return (
    <div
      onClick={() => onSelect(connection)}
      className="group flex items-center gap-3 px-4 py-3 transition-colors cursor-pointer hover:bg-surface"
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-stroke bg-white">
        <ConnectionIcon type={connection.type} size={20} className="text-muted-foreground" />
      </span>

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-foreground">{connection.name}</p>
        <div className="mt-1 flex flex-wrap items-center gap-1.5">
          {(showProject || connection.projectId == null) && (
            <ProjectScopePill
              connection={connection}
              projectName={projectName}
              projects={projects}
              onReassign={id => onReassign(connection.id, id)}
            />
          )}
          {connectionDetails(connection).map(detail => (
            <DetailBadge key={detail.key} tone={detail.tone} title={detail.title}>
              {detail.label}
            </DetailBadge>
          ))}
        </div>
      </div>

      <RowMenu
        connection={connection}
        onOpen={() => onSelect(connection)}
        onDelete={() => onDelete(connection.id)}
        onReconnect={
          canOfferReconnect(connection) ? () => void reconnectConnection(connection) : undefined
        }
        onReloadStripe={
          onReloadStripe && isStripeType(connection.type)
            ? () => onReloadStripe(connection.id)
            : undefined
        }
      />
    </div>
  )
}

interface Detail {
  key: string
  label: string
  /** Full value on hover, for the ones that get truncated. */
  title?: string
  tone: 'neutral' | 'warning' | 'danger'
}

/** Health badge for a failing connection; `null` while healthy / unchecked. */
function healthDetail(connection: Connection): Detail | null {
  switch (connection.status) {
    case 'needs_reauth':
      return {
        key: 'health',
        label: 'Needs reconnect',
        title: connection.lastError ?? 'Sign in again to keep this connection working.',
        tone: 'warning',
      }
    case 'needs_setup':
      return {
        key: 'health',
        label: 'Needs setup',
        title: connection.lastError ?? 'Finish setting up this connection.',
        tone: 'warning',
      }
    case 'error':
      return {
        key: 'health',
        label: 'Error',
        title: connection.lastError ?? 'The last sync with this provider failed.',
        tone: 'danger',
      }
    default:
      return null
  }
}

/** Badges after the project scope: health, MCP server, connected date. */
function connectionDetails(connection: Connection): Detail[] {
  const details: Detail[] = []
  const health = healthDetail(connection)
  if (health) details.push(health)
  if (connection.type === 'mcp' && connection.mcpServerUrl) {
    details.push({
      key: 'mcp',
      label: hostOf(connection.mcpServerUrl),
      title: connection.mcpServerUrl,
      tone: 'neutral',
    })
  }
  details.push({
    key: 'date',
    label: `Connected ${new Date(connection.createdAt).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    })}`,
    tone: 'neutral',
  })
  return details
}

const hostOf = (url: string) => {
  try {
    return new URL(url).host
  } catch {
    return url
  }
}

const DETAIL_TONE_CLASSES: Record<Detail['tone'], string> = {
  neutral: 'bg-surface text-muted-foreground',
  warning: 'bg-amber-50 text-amber-700',
  danger: 'bg-red-50 text-red-700',
}

function DetailBadge({
  tone,
  title,
  children,
}: {
  tone: Detail['tone']
  title?: string
  children: React.ReactNode
}) {
  return (
    <span
      title={title}
      className={`max-w-[16rem] truncate rounded-md px-1.5 py-0.5 text-[11px] font-medium leading-tight ${
        DETAIL_TONE_CLASSES[tone]
      }`}
    >
      {children}
    </span>
  )
}

/**
 * Round "…" button on the right of the row. On desktop it slides in when
 * the row is hovered (and stays while its menu is open); on touch screens,
 * which have no hover, it's always there.
 */
function RowMenu({
  connection,
  onOpen,
  onDelete,
  onReconnect,
  onReloadStripe,
}: {
  connection: Connection
  onOpen: () => void
  onDelete: () => void
  /** Present for failing OAuth connections — repairs it in place. */
  onReconnect?: () => void
  onReloadStripe?: () => void
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        onClick={e => e.stopPropagation()}
        aria-label={`Actions for ${connection.name}`}
        className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-stroke bg-white text-muted-foreground shadow-control transition-[opacity,translate,color] duration-150 ease-out hover:text-foreground md:translate-x-1.5 md:opacity-0 md:group-hover:translate-x-0 md:group-hover:opacity-100 md:focus-visible:translate-x-0 md:focus-visible:opacity-100 aria-expanded:translate-x-0 aria-expanded:opacity-100 aria-expanded:text-foreground"
      >
        <DotsThree size={16} weight="bold" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" onClick={e => e.stopPropagation()} className="w-52">
        <DropdownMenuItem onClick={onOpen} className="gap-2">
          <Info size={14} weight="bold" />
          View details
        </DropdownMenuItem>
        {onReconnect && (
          <DropdownMenuItem onClick={onReconnect} className="gap-2">
            <Plug size={14} weight="bold" />
            Reconnect
          </DropdownMenuItem>
        )}
        {onReloadStripe && (
          <DropdownMenuItem onClick={onReloadStripe} className="gap-2">
            <ArrowsClockwise size={14} weight="bold" />
            Refresh data from Stripe
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onClick={onDelete} className="gap-2">
          <Trash size={14} weight="bold" />
          Delete connection
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
