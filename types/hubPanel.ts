import type { PersonRow } from '@/lib/api'
import type { ConnectionType } from './connection'
import type { Widget } from './widget'

/** What the bottom bar has grown into. */
export type HubPanel =
  /** Pick the tiles in a project's top row. */
  | { kind: 'numbers'; projectId: string }
  | { kind: 'person'; person: PersonRow }
  | { kind: 'view'; projectId: string; folderId: string | null }
  /**
   * `connect` goes straight to that tool. Without a project: for all of them.
   * `section: 'mcp'` opens scrolled to the MCP servers.
   */
  | { kind: 'connections'; projectId: string | null; connect?: ConnectionType; section?: 'mcp' }
  /** Pick a plan and pay for it. */
  | { kind: 'plan' }
  /** On a phone: the dates, and the menu behind the top bar's button. */
  | { kind: 'dates' }
  | { kind: 'menu' }
  /** Change the steps of a funnel view. */
  | { kind: 'edit-funnel'; view: Widget }
  /** Pick the Google Analytics or PostHog connection that counts a project's visitors. */
  | { kind: 'traffic-source'; projectId: string }
  /** Which Google Analytics property a connection reads. */
  | { kind: 'google-property'; connectionId: string }
  /** Which Stripe products count toward a connection's revenue. */
  | { kind: 'stripe-products'; connectionId: string }
  /** One connection: how it's doing and its settings. `name` titles the panel. */
  | { kind: 'connection'; connectionId: string; name: string }
  /** Add an MCP server by its address. */
  | { kind: 'add-mcp' }
