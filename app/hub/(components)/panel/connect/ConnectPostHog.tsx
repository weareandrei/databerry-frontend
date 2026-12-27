'use client'

import { useState } from 'react'
import { PostHogForm, PostHogProjectSelectForm } from '@/components/connections/ConnectionForms'
import { useDashboard } from '@/contexts/DashboardContext'
import { POSTHOG_HOSTS, fetchPosthogProjects } from '@/lib/connections/connectionFlows'
import { cn } from '@/lib/utils'
import { PANEL_SCROLL, PanelButton, PanelCard, PanelFooter, PanelTextButton } from '../PanelParts'
import { useUnsaved } from '../useUnsaved'
import type { ConnectFormProps } from './ConnectStep'
import { useConnect } from './useConnect'

type PosthogProjects = Awaited<ReturnType<typeof fetchPosthogProjects>>['projects']

/** First the key, then which of the PostHog projects it opens. */
export function ConnectPostHog({
  projectId,
  projectPicker,
  onConnected,
  onUnsavedChange,
}: ConnectFormProps) {
  const { connections } = useDashboard()
  const { busy, error, setError, run } = useConnect('posthog')
  const [apiKey, setApiKey] = useState('')
  const [host, setHost] = useState<string>(POSTHOG_HOSTS[0].id)
  const [found, setFound] = useState<PosthogProjects | null>(null)
  const [pickedId, setPickedId] = useState('')
  const key = apiKey.trim()
  const picked = found?.find(p => p.id === pickedId)
  useUnsaved(key !== '', onUnsavedChange)

  return (
    <>
      <div className={cn(PANEL_SCROLL, 'pt-2')}>
        <PanelCard>
          {found ? (
            <PostHogProjectSelectForm
              projects={found}
              selectedId={pickedId}
              onSelect={setPickedId}
              error={error}
            />
          ) : (
            <PostHogForm
              leading={projectPicker}
              apiKey={apiKey}
              host={host}
              error={error}
              onApiKeyChange={setApiKey}
              onHostChange={setHost}
            />
          )}
        </PanelCard>
      </div>
      <PanelFooter>
        {found ? (
          <div className="flex items-center gap-2">
            <PanelTextButton
              onClick={() => {
                setFound(null)
                setError(null)
              }}
              className="h-10 px-4 text-sm"
            >
              Change key
            </PanelTextButton>
            <PanelButton
              disabled={!picked || busy}
              onClick={() =>
                void run(async () => {
                  await connections.createConnection({
                    name: picked!.name,
                    type: 'posthog',
                    projectId,
                    config: { apiKey: key, projectId: picked!.id, host },
                  })
                  onConnected()
                }, 'Couldn’t save the PostHog connection. Try again.')
              }
            >
              {busy ? 'Connecting…' : 'Connect'}
            </PanelButton>
          </div>
        ) : (
          <PanelButton
            disabled={!key || busy}
            onClick={() =>
              void run(async () => {
                const { projects } = await fetchPosthogProjects(key, host)
                setPickedId(projects.length === 1 ? projects[0]!.id : '')
                setFound(projects)
              }, 'Couldn’t reach PostHog. Try again in a moment.')
            }
          >
            {busy ? 'Checking…' : 'Continue'}
          </PanelButton>
        )}
      </PanelFooter>
    </>
  )
}
