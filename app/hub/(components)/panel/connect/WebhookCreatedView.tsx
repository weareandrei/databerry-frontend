/** Custom Webhook success page: the URL, the once-only API key, and the code to call it. */
import { WebhookSnippet } from '@/components/connections/WebhookSnippet'
import { CopyField } from './CopyField'

export interface WebhookCreatedInfo {
  webhookUrl: string
  apiKey: string
}

export function WebhookCreatedView({ info }: { info: WebhookCreatedInfo }) {
  return (
    <div className="space-y-4">
      <CopyField label="Webhook URL" value={info.webhookUrl} />
      <CopyField label="API key" value={info.apiKey} />
      <p className="text-xs text-muted-foreground">
        The API key is shown <span className="font-medium text-foreground">once only</span>. Each
        event you send is saved here and sent to your phone.
      </p>
      <WebhookSnippet url={info.webhookUrl} />
    </div>
  )
}
