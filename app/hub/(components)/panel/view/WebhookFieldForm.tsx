'use client'

import { useState } from 'react'
import { cn } from '@/lib/utils'
import { PANEL_SCROLL, PanelButton, PanelCard, PanelFooter } from '../PanelParts'
import { FORM_FIELD, FormField } from './formParts'

/** Which part of what's sent to the webhook to show. */
export function WebhookFieldForm({
  saving,
  onAdd,
}: {
  saving: boolean
  onAdd: (field: string) => void
}) {
  const [field, setField] = useState('value')
  return (
    <>
      <div className={cn(PANEL_SCROLL, 'pt-2')}>
        <PanelCard>
          <FormField
            label="Field to read"
            hint={
              <>
                Its name in the data you send, for example{' '}
                <code className="rounded bg-surface px-1">total_price</code>.
              </>
            }
          >
            {id => (
              <input
                id={id}
                value={field}
                onChange={e => setField(e.target.value)}
                placeholder="value"
                className={FORM_FIELD}
              />
            )}
          </FormField>
        </PanelCard>
      </div>
      <PanelFooter>
        <PanelButton disabled={!field.trim() || saving} onClick={() => onAdd(field.trim())}>
          {saving ? 'Adding…' : 'Add view'}
        </PanelButton>
      </PanelFooter>
    </>
  )
}
