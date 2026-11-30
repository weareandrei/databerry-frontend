/** The shared `DetailUIState` contract every per-type detail hook returns, plus the read-only variant. */
import type React from 'react'

// ───────────────────────────────────────────────────────────────────────────
// Per-type detail hooks
//
// Each returns the same shape: { dirty, saving, save, cancel, body }. The
// modal stitches the body into the dialog and the dirty flag into the close
// arbitration. When a connection type doesn't have anything editable
// (Vercel / Webhook / Generic), it returns dirty=false and save/cancel
// no-ops — the user just sees a close button.
// ───────────────────────────────────────────────────────────────────────────

export interface DetailUIState {
  dirty: boolean
  saving: boolean
  save: () => Promise<void>
  cancel: () => void
  /** Wraps the body in the dialog's white card via `bodyVariant='card'`. */
  body: React.ReactNode
}

// ── Read-only details (Vercel, Webhook, Generic) ──────────────────────────

export function useReadonlyDetailUI({ body }: { body: React.ReactNode }): DetailUIState {
  return {
    dirty: false,
    saving: false,
    save: async () => {},
    cancel: () => {},
    body,
  }
}
