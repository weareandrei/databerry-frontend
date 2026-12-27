'use client'

/** Connecting one tool: some open their own sign-in, others need a key pasted. */

import { useState } from 'react'
import type { Tool } from '@/constants/tools'
import { useDashboard } from '@/contexts/DashboardContext'
import { ConnectOAuth, type OAuthTool } from './ConnectOAuth'
import { ConnectPostHog } from './ConnectPostHog'
import { ConnectStripe } from './ConnectStripe'
import { ConnectWebhook } from './ConnectWebhook'
import { ProjectPicker } from './ProjectPicker'

export interface ConnectFormProps {
  projectId: string | null
  projectPicker: React.ReactNode
  onConnected: () => void
  onClose: () => void
  onUnsavedChange: (unsaved: boolean) => void
}

export function ConnectStep({
  tool,
  projectId: openedFor,
  ...actions
}: {
  tool: Tool
  projectId: string | null
} & Pick<ConnectFormProps, 'onConnected' | 'onClose' | 'onUnsavedChange'>) {
  const { projects } = useDashboard()
  const [projectId, setProjectId] = useState(openedFor)
  const form: ConnectFormProps = {
    ...actions,
    projectId,
    projectPicker: (
      <ProjectPicker projects={projects.projects} value={projectId} onChange={setProjectId} />
    ),
  }

  switch (tool.type) {
    case 'stripe_manual':
      return <ConnectStripe {...form} />
    case 'posthog':
      return <ConnectPostHog {...form} />
    case 'webhook':
      return <ConnectWebhook {...form} />
    default:
      return <ConnectOAuth tool={tool as OAuthTool} {...form} />
  }
}
