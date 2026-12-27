'use client'

import { useState } from 'react'
import { StripeManualForm } from '@/components/connections/ConnectionForms'
import { useDashboard } from '@/contexts/DashboardContext'
import { useHubPanel } from '@/hooks/useHubPanel'
import { cn } from '@/lib/utils'
import { PANEL_SCROLL, PanelButton, PanelCard, PanelFooter } from '../PanelParts'
import { useUnsaved } from '../useUnsaved'
import type { ConnectFormProps } from './ConnectStep'
import { useConnect } from './useConnect'

export function ConnectStripe({
  projectId,
  projectPicker,
  onUnsavedChange,
}: ConnectFormProps) {
  const panel = useHubPanel()
  const { connections } = useDashboard()
  const { busy, error, run } = useConnect('stripe_manual')
  const [name, setName] = useState('Stripe')
  const [apiKey, setApiKey] = useState('')
  const key = apiKey.trim()
  useUnsaved(key !== '', onUnsavedChange)

  return (
    <>
      <div className={cn(PANEL_SCROLL, 'pt-2')}>
        <PanelCard>
          <StripeManualForm
            leading={projectPicker}
            name={name}
            apiKey={apiKey}
            error={error}
            onNameChange={setName}
            onApiKeyChange={setApiKey}
          />
        </PanelCard>
      </div>
      <PanelFooter>
        <PanelButton
          disabled={!key || busy}
          onClick={() =>
            void run(async () => {
              const created = await connections.createConnection({
                name: name.trim() || 'Stripe',
                type: 'stripe_manual',
                projectId,
                config: { apiKey: key },
              })
              // Next: which of its products count.
              panel.open({ kind: 'stripe-products', connectionId: created.id })
            }, 'Couldn’t save the Stripe connection. Try again.')
          }
        >
          {busy ? 'Connecting…' : 'Connect'}
        </PanelButton>
      </PanelFooter>
    </>
  )
}
