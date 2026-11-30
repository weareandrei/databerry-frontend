/** Body of the webhook gauge / timeline sub-page: the POST-body field name input. */
import type { Dispatch, SetStateAction } from 'react'
import type { WebhookStep } from './types'

export function WebhookStepBody({
  webhookStep,
  setWebhookStep,
}: {
  webhookStep: WebhookStep
  setWebhookStep: Dispatch<SetStateAction<WebhookStep | null>>
}) {
  return (
    <>
      <p className="-mt-1 mb-3 text-xs text-muted-foreground">
        Which key in the POST body should this view read?
      </p>
      <div className="space-y-3">
        <div className="space-y-1.5">
          <label className="text-sm font-medium">Body field name</label>
          <input
            className="w-full text-sm border rounded-md px-3 py-2 bg-background outline-none focus:ring-1 focus:ring-ring"
            placeholder="value"
            value={webhookStep.field}
            onChange={e => setWebhookStep({ ...webhookStep, field: e.target.value })}
          />
          <p className="text-xs text-muted-foreground">
            The key to read from the POST body, e.g.{' '}
            <code className="bg-muted px-1 rounded">total_price</code>
          </p>
        </div>
      </div>
    </>
  )
}
