/** Custom Webhook connection detail (read-only): the POST URL. */
import type { Connection } from '@/types/connection'
import { CopyField } from './CopyField'

export function WebhookBody({ connection }: { connection: Connection }) {
  const backendUrl = process.env.NEXT_PUBLIC_API_URL ?? ''
  const webhookUrl = `${backendUrl}/webhooks/custom/${connection.webhookId}`
  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm font-semibold text-foreground">Webhook URL</p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Send POST requests with an <code className="bg-muted px-1 rounded">X-API-Key</code> header
          to this URL. Manage API keys in your dashboard settings.
        </p>
      </div>
      <CopyField label="URL" value={webhookUrl} />
    </div>
  )
}
