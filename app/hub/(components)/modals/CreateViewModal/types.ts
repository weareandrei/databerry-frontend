/** Sub-page state shapes for the Create View modal's step stack. */
import type { PosthogEventDefinition } from '@/lib/api'
import type { ViewOption, ViewKind } from '@/constants/viewOptions'
import type { Connection } from '@/types/connection'

// ── Sub-page state types ────────────────────────────────────────────────────

export type EventsStep = {
  connectionId: string
  connectionName: string
  /** Display mode picked on the previous step — 'value' or 'chart'.
   *  Each selected event becomes one `daily_counter` row with this
   *  baked into `config.displayMode`. */
  displayMode: ViewKind
  events: PosthogEventDefinition[] | null
  loading: boolean
  error: string | null
}

export type WebhookStep = {
  connectionId: string
  connectionName: string
  viewType: 'webhook_gauge' | 'webhook_append'
  field: string
}

export type FunnelStep = {
  connectionId: string
  connectionName: string
  events: PosthogEventDefinition[] | null
  loading: boolean
  error: string | null
  steps: string[]
  conversionWindowSeconds: number
}

export type RetentionStep = {
  connectionId: string
  connectionName: string
  events: PosthogEventDefinition[] | null
  loading: boolean
  error: string | null
  startEvent: string
  returnEvent: string
  period: 'day' | 'week'
  cohortCount: number
  retentionPeriods: number
}

/**
 * Connection-pick sub-page state. Pushed AHEAD of every other sub-page
 * (display-mode picker, events picker, funnel/retention/webhook
 * builders) when the user clicks a view-type bar AND the integration
 * has 2+ matching connections under the current scope. Until this
 * lands the modal silently picked `connList[0]` — fine for users with
 * a single PostHog (or Stripe, GA, etc.) account, very confusing for
 * anyone with multiple, since the view would silently bind to one
 * specific connection with no UI hint of which.
 *
 * The picker remembers the integration + the view option the user
 * originally clicked so that, once they pick a connection, the rest
 * of the routing (display-mode / events / funnel / commit) can run
 * exactly as it would have for a single-connection user.
 */
export type ConnectionPickerStep = {
  integration: string
  option: ViewOption
  candidates: Connection[]
}

/**
 * Mode-pick sub-page state. Pushed when the user clicks a multi-mode
 * `ViewPickerBar` (e.g. Stripe Gross Volume, GA Users). Single-mode
 * picks skip this state and go straight to commit / next sub-page.
 *
 * `next` describes what to do once a mode is chosen — either commit a
 * view directly (`type: 'commit'`) or push another sub-page
 * (`type: 'events'` for PostHog daily_counter). Wrapping the commit
 * detail here keeps the sub-page agnostic of which integration / view
 * it was launched from.
 */
export type DisplayModeStep = {
  viewName: string
  modes: ViewKind[]
  next:
    | {
        type: 'commit'
        connectionId: string
        connectionType: string
        viewType: string
        name: string
        baseConfig?: Record<string, unknown>
      }
    | {
        type: 'events'
        connectionId: string
        connectionName: string
      }
}
