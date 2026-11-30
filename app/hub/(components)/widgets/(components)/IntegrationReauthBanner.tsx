'use client'

import { useState } from 'react'
import { ArrowsClockwise, Plug } from '@phosphor-icons/react'
import { startReconnect } from '@/lib/connections/connectionFlows'
import { CONNECTION_DISPLAY_NAMES } from '@/constants/connectionLabels'
import type { IntegrationReauthError } from '@/lib/api'

/**
 * Inline "Reconnect <Integration>" prompt rendered inside a view tile when
 * `live-value` returns `INTEGRATION_NEEDS_REAUTH`.
 *
 * Click ⇒ start the provider's OAuth flow with `reconnectConnectionId`
 * (the failing connection, from the error body) and `returnTo` = this
 * page, so the backend repairs that connection in place instead of
 * creating a duplicate and the user lands back on the tile they were
 * looking at. `useOAuthCallback` handles the `?reconnected=1` return
 * (toast + refetch); the connection's needs_reauth flag flips back to
 * `'ok'` server-side.
 */
export function IntegrationReauthBanner({
  error,
}: {
  error: IntegrationReauthError
}) {
  const [busy, setBusy] = useState(false)
  const label = CONNECTION_DISPLAY_NAMES[error.integration] ?? error.integration

  const handleClick = async () => {
    if (busy) return
    setBusy(true)
    try {
      // `IntegrationReauthBody` (in lib/api/client.ts) is the source of
      // truth for which `integration` values can flow through here — all
      // of them are OAuth types `startReconnect` knows how to start.
      await startReconnect({ id: error.connectionId, type: error.integration })
    } catch {
      // If the OAuth-start endpoint itself fails we just clear `busy` —
      // the badge stays visible so the user can retry. We don't toast
      // here because this banner is rendered inside many small tiles
      // and a per-tile toast spam would be noisy.
      setBusy(false)
    }
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={busy}
      className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-amber-50 border border-amber-200 text-amber-700 hover:bg-amber-100 transition-colors text-xs font-medium disabled:opacity-60 disabled:cursor-progress"
      title={`Reconnect ${label} to restore this view`}
    >
      {busy ? (
        <ArrowsClockwise size={11} weight="bold" className="animate-spin" />
      ) : (
        <Plug size={11} weight="bold" />
      )}
      Reconnect {label}
    </button>
  )
}
