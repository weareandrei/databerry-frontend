/** Custom Webhook success page: the URL + once-only API key. */
import { Button } from '@/components/ui/button'
import type { WebhookCreatedInfo } from './integrations'
import { CopyField } from './CopyField'

export function WebhookCreatedView({
  info,
  onDone,
}: {
  info: WebhookCreatedInfo
  onDone: () => void
}) {
  return (
    <div className="space-y-3">
      <CopyField label="Webhook URL" value={info.webhookUrl} />
      <CopyField label="API Key" value={info.apiKey} />
      <p className="text-xs text-muted-foreground">
        The API key is shown <span className="font-medium text-foreground">once only</span>. Send
        POSTs with <code className="bg-muted px-1 rounded">X-API-Key</code> header.
      </p>
      <div className="flex justify-end pt-1">
        <Button size="sm" onClick={onDone}>
          Done
        </Button>
      </div>
    </div>
  )
}
