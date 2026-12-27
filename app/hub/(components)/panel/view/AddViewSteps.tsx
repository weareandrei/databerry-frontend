'use client'

/** Adding a view: pick one, then answer what it asks, if anything. */

import { StackSimple } from '@phosphor-icons/react'
import { ConnectionIcon } from '@/app/hub/(components)/connections/(components)/ConnectionIcon'
import { defaultChartMetrics } from '@/app/hub/(components)/widgets/overview/defaultChartMetrics'
import { TOOLS } from '@/constants/tools'
import {
  CALENDLY_VIEW_OPTIONS,
  GA_VIEW_OPTIONS,
  POSTHOG_VIEW_OPTIONS,
  SENTRY_VIEW_OPTIONS,
  STRIPE_VIEW_OPTIONS,
  WEBHOOK_VIEW_OPTIONS,
  type ViewKind,
  type ViewOption,
} from '@/constants/viewOptions'
import { useDashboard } from '@/contexts/DashboardContext'
import { useProjectConnections } from '@/hooks/useProjectConnections'
import { cn } from '@/lib/utils'
import type { Connection, ConnectionType } from '@/types/connection'
import { PanelRow, PANEL_SCROLL, PanelLogo, PanelRowCaret, PanelRowText } from '../PanelParts'
import { ViewPicker } from '../ViewPicker'
import { COMBINED_VIEW_OPTIONS, stepAfterConnection, type HubPanelStep } from '../hubPanelSteps'
import { EventsForm } from './EventsForm'
import { FunnelForm } from './FunnelForm'
import { RetentionForm } from './RetentionForm'
import { WebhookFieldForm } from './WebhookFieldForm'
import { useAddViews } from './useAddViews'

const COMBINED = 'combined'
const OPTIONS: Partial<Record<ConnectionType, readonly ViewOption[]>> = {
  stripe_manual: STRIPE_VIEW_OPTIONS,
  google_analytics: GA_VIEW_OPTIONS,
  posthog: POSTHOG_VIEW_OPTIONS,
  calendly: CALENDLY_VIEW_OPTIONS,
  sentry: SENTRY_VIEW_OPTIONS,
  webhook: WEBHOOK_VIEW_OPTIONS,
}

const DISPLAY_MODES: Record<ViewKind, { name: string; note: string }> = {
  chart: { name: 'Chart', note: 'See how it changes over time' },
  value: { name: 'Number', note: 'One total for the selected dates' },
  list: { name: 'List', note: 'The most recent entries' },
}

export function AddViewSteps({
  step,
  projectId,
  folderId,
  go,
  onDone,
  onUnsavedChange,
}: {
  step: HubPanelStep
  projectId: string
  folderId: string | null
  go: (step: HubPanelStep) => void
  onDone: () => void
  onUnsavedChange: (unsaved: boolean) => void
}) {
  const { projects } = useDashboard()
  const { connections } = useProjectConnections(projectId)
  const { add, saving } = useAddViews(projectId, folderId, onDone)

  const connectionsOf = (type: string) =>
    connections.filter(c => c.type === type || (type === 'stripe_manual' && c.type === 'stripe'))

  const addOption = (option: ViewOption, connection: Connection, displayMode = option.modes[0]) =>
    void add([{ type: option.type, name: option.name, config: { displayMode }, connection }])

  const withConnection = (option: ViewOption, connection: Connection) => {
    const next = stepAfterConnection(option, connection)
    if (next) go(next)
    else addOption(option, connection)
  }

  switch (step.id) {
    case 'view':
      return (
        <ViewPicker
          busy={saving}
          groups={[
            ...TOOLS.filter(t => connectionsOf(t.type).length > 0).map(t => ({
              id: t.type,
              title: t.name,
              icon: <ConnectionIcon type={t.type} size={16} />,
              options: OPTIONS[t.type] ?? [],
            })),
            {
              id: COMBINED,
              title: 'From all your tools',
              icon: <StackSimple size={16} aria-hidden />,
              options: COMBINED_VIEW_OPTIONS,
            },
          ]}
          missing={TOOLS.filter(t => connectionsOf(t.type).length === 0)}
          hasMore={(group, option) => {
            if (group === COMBINED) return false
            const [first, second] = connectionsOf(group)
            return !!second || (!!first && stepAfterConnection(option, first) !== null)
          }}
          onPick={(group, option) => {
            if (group === COMBINED) {
              const config =
                option.type === 'custom_chart' ? { ...defaultChartMetrics(connections, projectId) } : {}
              return void add([{ type: option.type, name: option.name, config }])
            }
            const candidates = connectionsOf(group)
            if (candidates.length > 1) go({ id: 'pick-connection', option, candidates })
            else withConnection(option, candidates[0]!)
          }}
          onConnect={tool => go({ id: 'connect', tool })}
        />
      )

    case 'pick-connection':
      return (
        <ul className={cn(PANEL_SCROLL, 'flex flex-col gap-3 pt-2')}>
          {step.candidates.map(c => (
            <li key={c.id}>
              <PanelRow
                disabled={saving}
                onClick={() => withConnection(step.option, c)}
              >
                <PanelLogo type={c.type} />
                <PanelRowText
                  title={c.name}
                  note={
                    c.projectId
                      ? projects.projects.find(p => p.id === c.projectId)?.name ?? 'This project'
                      : 'Shared by all projects'
                  }
                />
                <PanelRowCaret />
              </PanelRow>
            </li>
          ))}
        </ul>
      )

    case 'display':
      return (
        <ul className={cn(PANEL_SCROLL, 'grid grid-cols-1 gap-3 pt-2 sm:grid-cols-2')}>
          {step.option.modes.map(mode => (
            <li key={mode} className="flex">
              <PanelRow
                disabled={saving}
                onClick={() =>
                  step.option.type === 'daily_counter'
                    ? go({ id: 'events', connection: step.connection, displayMode: mode })
                    : addOption(step.option, step.connection, mode)
                }
              >
                <PanelRowText title={DISPLAY_MODES[mode].name} note={DISPLAY_MODES[mode].note} />
                {step.option.type === 'daily_counter' && <PanelRowCaret />}
              </PanelRow>
            </li>
          ))}
        </ul>
      )

    case 'events':
      return (
        <EventsForm
          connection={step.connection}
          saving={saving}
          onUnsavedChange={onUnsavedChange}
          onAdd={names =>
            void add(
              names.map(eventName => ({
                type: 'daily_counter',
                name: eventName,
                config: { eventName, displayMode: step.displayMode },
                connection: step.connection,
              })),
            )
          }
        />
      )

    case 'funnel':
      return (
        <FunnelForm
          connectionId={step.connection.id}
          saving={saving}
          onUnsavedChange={onUnsavedChange}
          onSave={config =>
            void add([
              {
                type: 'posthog_funnel',
                name: 'Funnel',
                config: { ...config },
                connection: step.connection,
              },
            ])
          }
        />
      )

    case 'retention':
      return (
        <RetentionForm
          connection={step.connection}
          saving={saving}
          onAdd={config =>
            void add([
              {
                type: 'posthog_retention',
                name: 'Retention',
                config: { ...config },
                connection: step.connection,
              },
            ])
          }
        />
      )

    case 'webhook-field':
      return (
        <WebhookFieldForm
          saving={saving}
          onAdd={field =>
            void add([
              {
                type: step.option.type,
                name: step.option.name,
                config: { field },
                connection: step.connection,
              },
            ])
          }
        />
      )

    default:
      return null
  }
}
