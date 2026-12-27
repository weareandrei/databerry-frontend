'use client'

/** What the bottom bar grows into in the demo: the app's own panel with sample data. */

import { useMemo, useState } from 'react'
import { Trash } from '@phosphor-icons/react'
import { ConnectionIcon } from '@/app/hub/(components)/connections/(components)/ConnectionIcon'
import { IslandIconButton } from '@/app/hub/(components)/navigation/islands/Island'
import { ConnectIntro } from '@/app/hub/(components)/panel/ConnectIntro'
import { KeyTilePicker } from '@/app/hub/(components)/panel/KeyTilePicker'
import { PanelFrame } from '@/app/hub/(components)/panel/PanelFrame'
import {
  PANEL_SCROLL,
  PanelButton,
  PanelFooter,
  PanelToggle,
} from '@/app/hub/(components)/panel/PanelParts'
import { PersonPanel, personName } from '@/app/hub/(components)/panel/PersonPanel'
import { ToolGrid } from '@/app/hub/(components)/panel/ToolGrid'
import { ViewPicker } from '@/app/hub/(components)/panel/ViewPicker'
import { buildPersonActivity } from '@/app/hub/project/(components)/person-events/buildPersonActivity'
import {
  CALENDLY_VIEW_OPTIONS,
  GA_VIEW_OPTIONS,
  POSTHOG_VIEW_OPTIONS,
  SENTRY_VIEW_OPTIONS,
  STRIPE_VIEW_OPTIONS,
} from '@/constants/viewOptions'
import { cn } from '@/lib/utils'
import { useDemoContext, type DemoConnection } from '../context/DemoContext'
import type { DemoPanel } from '../context/demoContextTypes'
import { MOCK_POSTHOG_EVENTS } from '../demoMocks'
import { DEMO_PEOPLE } from '../demoPeopleData'
import { buildPersonEvents } from '../demoPersonEvents'
import { demoProjectLabel } from '../demoProjectUtils'
import { useDemoKeyTiles } from '../projects/useDemoKeyTiles'
import { DEMO_TOOLS, demoTool, type DemoTool } from './demoTools'
import { DemoDates, DemoMenu, DemoProjects } from './DemoMenuSteps'
import { useCreateDemoView } from './useCreateDemoView'

type Step =
  | { id: 'view' }
  | { id: 'numbers' }
  | { id: 'events' }
  | { id: 'connections' }
  | { id: 'connect'; tool: string }
  | { id: 'person'; person: string }
  | { id: 'dates' }
  | { id: 'menu' }
  | { id: 'projects' }

const VIEW_GROUPS = [
  { tool: 'stripe_manual', options: STRIPE_VIEW_OPTIONS },
  { tool: 'google_analytics', options: GA_VIEW_OPTIONS },
  // The demo has no sample data for the other two (retention, recent users).
  {
    tool: 'posthog',
    options: POSTHOG_VIEW_OPTIONS.filter(o =>
      ['daily_counter', 'posthog_funnel'].includes(o.type),
    ),
  },
  { tool: 'calendly', options: CALENDLY_VIEW_OPTIONS },
  { tool: 'sentry', options: SENTRY_VIEW_OPTIONS },
]

function stepTitle(step: Step): string {
  switch (step.id) {
    case 'view':
      return 'Add a view'
    case 'numbers':
      return 'Edit numbers'
    case 'events':
      return 'Track events'
    case 'connections':
      return 'Connections'
    case 'connect':
      return `Connect ${demoTool(step.tool)?.name ?? ''}`
    case 'person': {
      const person = DEMO_PEOPLE.find(p => p.id === step.person)
      return person ? personName(person) : 'Person'
    }
    case 'dates':
      return 'Dates'
    case 'menu':
      return 'Menu'
    case 'projects':
      return 'Projects'
  }
}

function firstStep(panel: DemoPanel): Step {
  if (panel.kind === 'person') return { id: 'person', person: panel.id }
  if (panel.kind !== 'connections') return { id: panel.kind }
  return panel.connect ? { id: 'connect', tool: panel.connect } : { id: 'connections' }
}

/** What the panel is about, for its accessible name. */
export const panelTitle = (panel: DemoPanel) => stepTitle(firstStep(panel))

export function DemoIslandPanel({ panel, pageName }: { panel: DemoPanel; pageName: string }) {
  const { connections, currentProjectId, closePanel } = useDemoContext()
  const mine = connections.filter(
    c => !currentProjectId || c.projectId === currentProjectId || c.projectId === null,
  )

  return (
    <PanelFrame pageName={pageName} first={firstStep(panel)} titleOf={stepTitle} onClose={closePanel}>
      {(step, { go, back }) => {
        switch (step.id) {
          case 'view':
            return (
              currentProjectId && <AddView projectId={currentProjectId} connections={mine} go={go} />
            )
          case 'numbers':
            return (
              currentProjectId && (
                <PickNumbers projectId={currentProjectId} connections={mine} go={go} />
              )
            )
          case 'events':
            return (
              currentProjectId && (
                <PickEvents
                  projectId={currentProjectId}
                  connection={mine.find(c => c.type === 'posthog')}
                />
              )
            )
          case 'connections':
            return <Connections connections={mine} go={go} />
          case 'person':
            return <Person id={step.person} />
          case 'connect': {
            const tool = demoTool(step.tool)
            return tool && <Connect tool={tool} onDone={back} />
          }
          case 'dates':
            return <DemoDates />
          case 'menu':
            return <DemoMenu onProjects={() => go({ id: 'projects' })} />
          case 'projects':
            return <DemoProjects />
        }
      }}
    </PanelFrame>
  )
}

interface StepProps {
  projectId: string
  connections: readonly DemoConnection[]
  go: (step: Step) => void
}

function AddView({ projectId, connections, go }: StepProps) {
  const { closePanel } = useDemoContext()
  const { add } = useCreateDemoView(projectId)
  const connectionOf = (tool: string) => connections.find(c => c.type === tool)

  return (
    <ViewPicker
      groups={VIEW_GROUPS.filter(g => connectionOf(g.tool)).map(g => ({
        id: g.tool,
        title: demoTool(g.tool)!.name,
        icon: <ConnectionIcon type={g.tool} size={16} />,
        options: g.options,
      }))}
      missing={VIEW_GROUPS.filter(g => !connectionOf(g.tool)).map(g => demoTool(g.tool)!)}
      hasMore={(_, option) => option.type === 'daily_counter'}
      onPick={(tool, option) => {
        if (option.type === 'daily_counter') return go({ id: 'events' })
        add(connectionOf(tool)!, option)
        closePanel()
      }}
      onConnect={tool => go({ id: 'connect', tool: tool.type })}
    />
  )
}

const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 })

function PickEvents({
  projectId,
  connection,
}: {
  projectId: string
  connection: DemoConnection | undefined
}) {
  const { closePanel } = useDemoContext()
  const { addEvents } = useCreateDemoView(projectId)
  const [picked, setPicked] = useState<readonly string[]>([])

  return (
    <>
      <ul className={cn(PANEL_SCROLL, 'grid grid-cols-1 gap-3 pt-2 sm:grid-cols-2')}>
        {MOCK_POSTHOG_EVENTS.map(({ name, volume }) => {
          const on = picked.includes(name)
          return (
            <li key={name} className="flex">
              <PanelToggle
                label={name}
                value={compact.format(volume)}
                on={on}
                onToggle={() => setPicked(p => (on ? p.filter(n => n !== name) : [...p, name]))}
              />
            </li>
          )
        })}
      </ul>
      <PanelFooter note="Counts are for the last 30 days.">
        <PanelButton
          disabled={!picked.length || !connection}
          onClick={() => {
            addEvents(connection!, picked)
            closePanel()
          }}
        >
          {picked.length > 1 ? `Add ${picked.length} views` : 'Add view'}
        </PanelButton>
      </PanelFooter>
    </>
  )
}

function PickNumbers({ projectId, connections, go }: StepProps) {
  const { keyNumbers, toggleKeyNumber, closePanel } = useDemoContext()
  const has = (tool: string | null) => tool === null || connections.some(c => c.type === tool)
  const groups = useDemoKeyTiles(projectId)

  return (
    <KeyTilePicker
      groups={groups.filter(g => has(g.tool))}
      missing={groups.filter(g => !has(g.tool)).map(g => demoTool(g.tool!)!)}
      picked={keyNumbers(projectId)}
      onToggle={id => toggleKeyNumber(projectId, id)}
      onConnect={tool => go({ id: 'connect', tool: tool.type })}
      onDone={closePanel}
    />
  )
}

function Person({ id }: { id: string }) {
  const person = DEMO_PEOPLE.find(p => p.id === id)
  const activity = useMemo(
    () => (person ? buildPersonActivity(buildPersonEvents(person)) : null),
    [person],
  )
  return person && <PersonPanel person={{ ...person, lastSeenAt: person.lastSeen }} activity={activity} />
}

function Connections({ connections, go }: Omit<StepProps, 'projectId'>) {
  const { deleteConnection } = useDemoContext()
  return (
    <div className={cn(PANEL_SCROLL, 'flex flex-col gap-8 pt-2')}>
      {connections.length > 0 && (
        <ul className="divide-y divide-white/[0.08] rounded-2xl bg-white/[0.06] px-4">
          {connections.map(c => (
            <li key={c.id} className="flex items-center gap-3.5 py-3">
              <ConnectionIcon type={c.type} size={18} />
              <span className="min-w-0 flex-1 truncate text-sm font-medium text-white">{c.name}</span>
              <IslandIconButton
                onClick={() => deleteConnection(c.id)}
                aria-label={`Disconnect ${c.name}`}
                title="Disconnect"
                className="size-8 text-white/45"
              >
                <Trash size={15} aria-hidden />
              </IslandIconButton>
            </li>
          ))}
        </ul>
      )}
      <ToolGrid
        title="Add another"
        tools={DEMO_TOOLS.filter(t => !connections.some(c => c.type === t.type))}
        onPick={tool => go({ id: 'connect', tool: tool.type })}
      />
    </div>
  )
}

function Connect({ tool, onDone }: { tool: DemoTool; onDone: () => void }) {
  const { projects, currentProjectId, createConnection } = useDemoContext()
  const project = projects.find(p => p.id === currentProjectId)

  return (
    <>
      <div className={cn(PANEL_SCROLL, 'flex flex-col gap-6 pt-2')}>
        <ConnectIntro tool={tool} steps={tool.steps}>
          {tool.keyField && (
            <label className="flex flex-col gap-2 text-sm font-medium text-white">
              {tool.keyField.label}
              {/* Off in the demo, so nobody pastes a real key here. */}
              <input
                disabled
                placeholder={tool.keyField.placeholder}
                className="h-11 w-full rounded-xl bg-white/[0.08] px-3.5 text-sm text-white placeholder:text-white/55 disabled:cursor-not-allowed"
              />
            </label>
          )}
        </ConnectIntro>
      </div>
      <PanelFooter note="This is a demo, so it uses sample data.">
        <PanelButton
          onClick={() => {
            createConnection(
              tool.type,
              project ? `${tool.name} · ${demoProjectLabel(project)}` : tool.name,
              currentProjectId,
            )
            onDone()
          }}
        >
          Connect sample
        </PanelButton>
      </PanelFooter>
    </>
  )
}
