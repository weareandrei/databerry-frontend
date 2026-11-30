/** Vercel connection detail (read-only): log-drain URL and setup notes. */
import type { Connection } from '@/types/connection'
import { CopyField } from './CopyField'

export function VercelBody({ connection }: { connection: Connection }) {
  const backendUrl = process.env.NEXT_PUBLIC_API_URL ?? ''
  const drainUrl = `${backendUrl}/webhooks/vercel/${connection.id}`

  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm font-semibold text-foreground">Log Drain setup</p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Add the URL below as a <span className="font-medium text-foreground">Log Drain</span> in
          your Vercel project under{' '}
          <span className="font-medium text-foreground">Settings → Log Drains</span>.
        </p>
      </div>
      <CopyField label="Drain URL" value={drainUrl} />
      <div className="rounded-lg border border-stroke bg-surface p-3 space-y-1.5">
        <p className="text-xs font-medium text-muted-foreground">Settings to use in Vercel</p>
        <ul className="space-y-1 text-xs text-muted-foreground">
          <li>
            <span className="font-medium text-foreground">Delivery format</span>
            {' — '}
            <code className="bg-muted px-1 rounded">JSON</code>
          </li>
          <li>
            <span className="font-medium text-foreground">Source</span>
            {' — '}
            <code className="bg-muted px-1 rounded">Web Analytics</code>
          </li>
        </ul>
      </div>
      <div className="rounded-lg border border-stroke bg-surface p-3 space-y-1.5">
        <p className="text-xs font-medium text-muted-foreground">How it works</p>
        <ul className="space-y-1 text-xs text-muted-foreground list-disc list-inside">
          <li>Vercel pushes Web Analytics events to this URL in real time</li>
          <li>Each event is stored and aggregated by day</li>
          <li>Your Vercel views refresh automatically as data arrives</li>
        </ul>
      </div>
    </div>
  )
}
