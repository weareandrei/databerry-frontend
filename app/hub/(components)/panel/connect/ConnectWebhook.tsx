'use client'

import { useState } from 'react'
import { WebhookForm } from '@/components/connections/ConnectionForms'
import { useDashboard } from '@/contexts/DashboardContext'
import { ALGORITHM } from '@/lib/api'
import { cn } from '@/lib/utils'
import type { Connection } from '@/types/connection'
import { PANEL_SCROLL, PanelButton, PanelCard, PanelFooter } from '../PanelParts'
import { useUnsaved } from '../useUnsaved'
import type { ConnectFormProps } from './ConnectStep'
import { useConnect } from './useConnect'
import { WebhookCreatedView, type WebhookCreatedInfo } from './WebhookCreatedView'

export function ConnectWebhook({
  projectId,
  projectPicker,
  onConnected,
  onUnsavedChange,
}: ConnectFormProps) {
  const { connections } = useDashboard()
  const { busy, error, run } = useConnect('webhook')
  const [name, setName] = useState('')
  // Made, but still without its key: trying again only asks for the key.
  const [connection, setConnection] = useState<Connection | null>(null)
  const [ready, setReady] = useState<WebhookCreatedInfo | null>(null)
  // The key is shown only once.
  useUnsaved(ready !== null || name.trim() !== '', onUnsavedChange)

  if (ready)
    return (
      <>
        <div className={cn(PANEL_SCROLL, 'pt-2')}>
          <PanelCard>
            <WebhookCreatedView info={ready} />
          </PanelCard>
        </div>
        <PanelFooter note="Copy the key now: it won’t be shown again.">
          <PanelButton onClick={onConnected}>Done</PanelButton>
        </PanelFooter>
      </>
    )

  const createKey = async (made: Connection) => {
    const { key } = await ALGORITHM.createWebhookKey(made.id, 'Default')
    const backendUrl = process.env.NEXT_PUBLIC_API_URL ?? ''
    setReady({ webhookUrl: `${backendUrl}/webhooks/custom/${made.webhookId}`, apiKey: key })
  }

  return (
    <>
      <div className={cn(PANEL_SCROLL, 'pt-2')}>
        <PanelCard>
          <WebhookForm leading={projectPicker} name={name} error={error} onNameChange={setName} />
        </PanelCard>
      </div>
      <PanelFooter>
        <PanelButton
          disabled={busy}
          onClick={() =>
            // Only a new one counts towards the plan, so the retry doesn't go through `run`'s check twice.
            void run(async () => {
              const made =
                connection ??
                (await connections.createConnection({
                  name: name.trim() || 'Custom Webhook',
                  type: 'webhook',
                  projectId,
                }))
              setConnection(made)
              await createKey(made)
            }, 'Couldn’t create the webhook. Try again.')
          }
        >
          {busy ? 'Creating…' : 'Create'}
        </PanelButton>
      </PanelFooter>
    </>
  )
}
