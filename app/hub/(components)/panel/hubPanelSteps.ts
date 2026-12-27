import { toolOf, type Tool } from '@/constants/tools'
import { COMPOSITE_VIEW_OPTIONS, type ViewKind, type ViewOption } from '@/constants/viewOptions'
import type { PersonRow } from '@/lib/api'
import type { Connection } from '@/types/connection'
import type { HubPanel } from '@/types/hubPanel'
import { personName } from './PersonPanel'

/** Everything the dialog in the bottom bar can show. */
export type HubPanelStep =
  | { id: 'numbers' }
  | { id: 'person'; person: PersonRow }
  | { id: 'connections' }
  | { id: 'connect'; tool: Tool }
  // Adding a view: what, from which connection, then whatever that view asks.
  | { id: 'view' }
  | { id: 'pick-connection'; option: ViewOption; candidates: Connection[] }
  | { id: 'display'; option: ViewOption; connection: Connection }
  | { id: 'events'; connection: Connection; displayMode: ViewKind }
  | { id: 'funnel'; connection: Connection }
  | { id: 'retention'; connection: Connection }
  | { id: 'webhook-field'; option: ViewOption; connection: Connection }
  | { id: 'edit-funnel' }
  | { id: 'traffic-source' }
  | { id: 'plan' }
  | { id: 'google-property'; connectionId: string }
  | { id: 'stripe-products'; connectionId: string }
  | { id: 'connection'; connectionId: string; name: string }
  | { id: 'add-mcp' }
  // On a phone: the dates, and the menu with its list of projects.
  | { id: 'dates' }
  | { id: 'menu' }
  | { id: 'projects' }

export function firstStep(panel: HubPanel): HubPanelStep {
  switch (panel.kind) {
    case 'numbers':
      return { id: 'numbers' }
    case 'person':
      return { id: 'person', person: panel.person }
    case 'view':
      return { id: 'view' }
    case 'edit-funnel':
      return { id: 'edit-funnel' }
    case 'traffic-source':
      return { id: 'traffic-source' }
    case 'connections': {
      const tool = panel.connect && toolOf(panel.connect)
      return tool ? { id: 'connect', tool } : { id: 'connections' }
    }
    case 'plan':
      return { id: 'plan' }
    case 'google-property':
      return { id: 'google-property', connectionId: panel.connectionId }
    case 'stripe-products':
      return { id: 'stripe-products', connectionId: panel.connectionId }
    case 'connection':
      return { id: 'connection', connectionId: panel.connectionId, name: panel.name }
    case 'add-mcp':
      return { id: 'add-mcp' }
    case 'dates':
      return { id: 'dates' }
    case 'menu':
      return { id: 'menu' }
  }
}

export function stepTitle(step: HubPanelStep): string {
  switch (step.id) {
    case 'numbers':
      return 'Edit numbers'
    case 'person':
      return personName({ name: step.person.displayName, email: step.person.primaryEmail })
    case 'connections':
      return 'Connections'
    case 'connect':
      return `Connect ${step.tool.name}`
    case 'view':
      return 'Add a view'
    case 'pick-connection':
      return 'Pick a connection'
    case 'display':
      return 'Pick how it looks'
    case 'webhook-field':
      return step.option.name
    case 'events':
      return 'Track events'
    case 'funnel':
      return 'Funnel'
    case 'retention':
      return 'Retention'
    case 'edit-funnel':
      return 'Edit funnel'
    case 'traffic-source':
      return 'Count visitors'
    case 'plan':
      return 'Your plan'
    case 'google-property':
      return 'Which Google Analytics property?'
    case 'stripe-products':
      return 'Which Stripe products count?'
    case 'connection':
      return step.name
    case 'add-mcp':
      return 'Add MCP server'
    case 'dates':
      return 'Dates'
    case 'menu':
      return 'Menu'
    case 'projects':
      return 'Projects'
  }
}

/** What a view still asks once its connection is known; `null`: nothing, add it. */
export function stepAfterConnection(option: ViewOption, connection: Connection): HubPanelStep | null {
  switch (option.type) {
    case 'posthog_funnel':
      return { id: 'funnel', connection }
    case 'posthog_retention':
      return { id: 'retention', connection }
    case 'webhook_gauge':
    case 'webhook_append':
      return { id: 'webhook-field', option, connection }
    default:
      return option.modes.length > 1 ? { id: 'display', option, connection } : null
  }
}

/** Views that don't belong to one tool. The graph and its sources have their own place on Overview. */
export const COMBINED_VIEW_OPTIONS = COMPOSITE_VIEW_OPTIONS.filter(
  o => o.type !== 'project_overview' && o.type !== 'project_overview_sources',
)
