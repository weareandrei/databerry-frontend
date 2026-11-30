'use client'

/**
 * Connection health block at the top of the detail modal: current status,
 * the last error (with when it happened) and the last successful sync,
 * plus an in-place Reconnect for OAuth connections.
 *
 * `lastError` persists after the connection recovers, so it's only shown
 * in the warning tone while the status is still failing; on a healthy
 * connection it reads as history ("Last error … on <date>").
 */
import { useState } from 'react'
import { ArrowsClockwise, Plug } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { reconnectConnection } from '@/app/hub/(components)/connections/reconnectConnection'
import { isOAuthConnectionType } from '@/lib/connections/connectionFlows'
import type { Connection, ConnectionStatus } from '@/types/connection'

const STATUS_COPY: Record<ConnectionStatus, { label: string; className: string }> = {
  ok: { label: 'Healthy', className: 'bg-emerald-50 text-emerald-700' },
  needs_reauth: { label: 'Needs reconnect', className: 'bg-amber-50 text-amber-700' },
  needs_setup: { label: 'Needs setup', className: 'bg-amber-50 text-amber-700' },
  error: { label: 'Error', className: 'bg-red-50 text-red-700' },
}

const formatWhen = (iso: string | null | undefined) =>
  iso
    ? new Date(iso).toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      })
    : null

export function ConnectionHealthPanel({ connection }: { connection: Connection }) {
  const [reconnecting, setReconnecting] = useState(false)
  const canReconnect = isOAuthConnectionType(connection.type)
  const status = connection.status ?? null

  // Nothing to say for connections the backend never health-checks
  // (webhooks, MCP…) and that can't be reconnected anyway.
  if (!status && !connection.lastError && !connection.lastOkAt && !canReconnect) return null

  const failing = status !== null && status !== 'ok'
  const copy = status ? STATUS_COPY[status] : null
  const lastOk = formatWhen(connection.lastOkAt)
  const lastErrorAt = formatWhen(connection.lastErrorAt)

  const handleReconnect = async () => {
    if (reconnecting) return
    setReconnecting(true)
    await reconnectConnection(connection)
    // Still here = the start call failed (a success navigates away).
    setReconnecting(false)
  }

  return (
    <div className="mb-4 rounded-lg border border-stroke bg-surface p-3 space-y-2">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className="text-xs text-muted-foreground shrink-0">Status</span>
          <span
            className={`rounded-md px-1.5 py-0.5 text-[11px] font-medium leading-tight ${
              copy?.className ?? 'bg-white text-muted-foreground'
            }`}
          >
            {copy?.label ?? 'Not checked yet'}
          </span>
        </div>
        {canReconnect && (
          <Button
            variant="outline"
            size="sm"
            onClick={handleReconnect}
            disabled={reconnecting}
            className="gap-1.5"
          >
            {reconnecting ? (
              <ArrowsClockwise size={12} weight="bold" className="animate-spin" />
            ) : (
              <Plug size={12} weight="bold" />
            )}
            Reconnect
          </Button>
        )}
      </div>

      <Row label="Last successful sync" value={lastOk ?? 'Never'} />

      {connection.lastError && (
        <div
          className={`rounded-md px-2.5 py-2 text-xs leading-relaxed [overflow-wrap:anywhere] ${
            failing
              ? 'border border-amber-200 bg-amber-50 text-amber-900'
              : 'border border-stroke bg-white text-muted-foreground'
          }`}
        >
          <span className="font-medium">
            {failing ? 'Last error' : 'Previous error'}
            {lastErrorAt ? ` (${lastErrorAt})` : ''}:
          </span>{' '}
          {connection.lastError}
        </div>
      )}
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <span className="text-xs text-muted-foreground shrink-0">{label}</span>
      <span className="text-xs text-right font-medium">{value}</span>
    </div>
  )
}
