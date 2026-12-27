'use client'

/**
 * How a connection is doing: its status, its last good sync, the last error,
 * and Reconnect for tools that sign in.
 *
 * `lastError` stays after the connection recovers: on a healthy one it reads
 * as history, not as a warning.
 */

import { useState } from 'react'
import { ArrowsClockwise, Plug } from '@phosphor-icons/react'
import { reconnectConnection } from '@/app/hub/(components)/connections/reconnectConnection'
import { Pressable } from '@/components/ui/Pressable'
import { isOAuthConnectionType } from '@/lib/connections/connectionFlows'
import { cn } from '@/lib/utils'
import type { Connection, ConnectionStatus } from '@/types/connection'

const STATUS: Record<ConnectionStatus, { label: string; className: string }> = {
  ok: { label: 'Working', className: 'bg-emerald-50 text-emerald-700' },
  needs_reauth: { label: 'Needs reconnecting', className: 'bg-amber-50 text-amber-700' },
  needs_setup: { label: 'Needs setup', className: 'bg-amber-50 text-amber-700' },
  error: { label: 'Not working', className: 'bg-red-50 text-red-700' },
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

export function ConnectionHealth({ connection }: { connection: Connection }) {
  const [reconnecting, setReconnecting] = useState(false)
  const canReconnect = isOAuthConnectionType(connection.type)
  const status = connection.status ?? null

  // Nothing to say for ones that are never checked (webhooks, MCP…) and can't be reconnected.
  if (!status && !connection.lastError && !connection.lastOkAt && !canReconnect) return null

  const failing = status !== null && status !== 'ok'
  const copy = status ? STATUS[status] : null
  const lastErrorAt = formatWhen(connection.lastErrorAt)

  const reconnect = async () => {
    if (reconnecting) return
    setReconnecting(true)
    await reconnectConnection(connection)
    // Still here: starting failed (success leaves the page).
    setReconnecting(false)
  }

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-3">
        <span
          className={cn(
            'rounded-md px-2 py-0.5 text-xs font-medium',
            copy?.className ?? 'bg-surface text-muted-foreground',
          )}
        >
          {copy?.label ?? 'Not checked yet'}
        </span>
        {canReconnect && (
          <Pressable
            onClick={() => void reconnect()}
            disabled={reconnecting}
            className="flex h-8 items-center gap-1.5 rounded-full bg-surface px-3 text-xs font-medium text-foreground hover:bg-hover-fill"
          >
            {reconnecting ? (
              <ArrowsClockwise size={12} weight="bold" className="animate-spin" aria-hidden />
            ) : (
              <Plug size={12} weight="bold" aria-hidden />
            )}
            Reconnect
          </Pressable>
        )}
      </div>

      <p className="flex justify-between gap-4 text-xs">
        <span className="text-muted-foreground">Last synced</span>
        <span className="text-right font-medium">{formatWhen(connection.lastOkAt) ?? 'Never'}</span>
      </p>

      {connection.lastError && (
        <p
          className={cn(
            'rounded-lg px-3 py-2 text-xs leading-relaxed [overflow-wrap:anywhere]',
            failing ? 'bg-amber-50 text-amber-900' : 'bg-surface text-muted-foreground',
          )}
        >
          <span className="font-medium">
            {failing ? 'Last error' : 'Earlier error'}
            {lastErrorAt ? ` (${lastErrorAt})` : ''}:
          </span>{' '}
          {connection.lastError}
        </p>
      )}

      {failing && connection.type === 'stripe' && (
        <p className="text-xs text-muted-foreground">To fix it, add Stripe again with a read-only key.</p>
      )}
    </div>
  )
}
