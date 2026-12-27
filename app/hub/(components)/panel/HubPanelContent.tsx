'use client'

/** What the bottom bar grows into: adding a view, connections, a person, the top row's tiles. */

import { HUB_PAGE_NAMES, type HubPage } from '@/hooks/useHubRoute'
import { useHubPanel } from '@/hooks/useHubPanel'
import type { HubPanel } from '@/types/hubPanel'
import { ConnectStep } from './connect/ConnectStep'
import { ConnectionsStep } from './connect/ConnectionsStep'
import { AddMcpStep } from './connection/AddMcpStep'
import { ConnectionStep } from './connection/ConnectionStep'
import { TrafficSourceStep } from './connect/TrafficSourceStep'
import { DatesStep } from './DatesStep'
import { EditNumbersStep } from './EditNumbersStep'
import { GooglePropertyStep } from './GooglePropertyStep'
import { StripeProductsStep } from './StripeProductsStep'
import { MenuStep, ProjectsStep } from './MenuStep'
import { PanelFrame } from './PanelFrame'
import { PersonStep } from './PersonStep'
import { PlanStep } from './PlanStep'
import { firstStep, stepTitle } from './hubPanelSteps'
import { AddViewSteps } from './view/AddViewSteps'
import { EditFunnelStep } from './view/EditFunnelStep'

/** What the panel is about, for its accessible name. */
export const hubPanelTitle = (panel: HubPanel) => stepTitle(firstStep(panel))

export function HubPanelContent({
  panel,
  page,
  onUnsavedChange,
}: {
  panel: HubPanel
  /** The page underneath. */
  page: HubPage
  onUnsavedChange: (unsaved: boolean) => void
}) {
  const { close } = useHubPanel()
  const projectId =
    panel.kind === 'person' ? panel.person.projectId : 'projectId' in panel ? panel.projectId : null

  return (
    <PanelFrame
      pageName={HUB_PAGE_NAMES[page]}
      first={firstStep(panel)}
      titleOf={stepTitle}
      onClose={close}
    >
      {(step, nav) => {
        switch (step.id) {
          case 'numbers':
            return projectId && <EditNumbersStep projectId={projectId} go={nav.go} onDone={close} />
          case 'person':
            return <PersonStep person={step.person} />
          case 'plan':
            return <PlanStep />
          case 'google-property':
            return <GooglePropertyStep connectionId={step.connectionId} onDone={close} />
          case 'stripe-products':
            return <StripeProductsStep connectionId={step.connectionId} onDone={close} />
          case 'connection':
            return (
              <ConnectionStep
                connectionId={step.connectionId}
                onSaved={nav.back}
                onUnsavedChange={onUnsavedChange}
              />
            )
          case 'add-mcp':
            return <AddMcpStep onAdded={nav.back} onUnsavedChange={onUnsavedChange} />
          case 'dates':
            return <DatesStep onDone={close} />
          case 'menu':
            return <MenuStep go={nav.go} onClose={close} />
          case 'projects':
            return <ProjectsStep onClose={close} />
          case 'connections':
            return (
              <ConnectionsStep
                projectId={projectId}
                go={nav.go}
                onClose={close}
                focus={panel.kind === 'connections' ? panel.section : undefined}
              />
            )
          case 'edit-funnel':
            return (
              panel.kind === 'edit-funnel' && (
                <EditFunnelStep view={panel.view} onDone={close} onUnsavedChange={onUnsavedChange} />
              )
            )
          case 'traffic-source':
            return projectId && <TrafficSourceStep projectId={projectId} go={nav.go} onDone={close} />
          case 'connect':
            return (
              <ConnectStep
                tool={step.tool}
                projectId={projectId}
                onConnected={nav.back}
                onClose={close}
                onUnsavedChange={onUnsavedChange}
              />
            )
          default:
            return (
              projectId && (
                <AddViewSteps
                  step={step}
                  projectId={projectId}
                  folderId={panel.kind === 'view' ? panel.folderId : null}
                  go={nav.go}
                  onDone={close}
                  onUnsavedChange={onUnsavedChange}
                />
              )
            )
        }
      }}
    </PanelFrame>
  )
}
