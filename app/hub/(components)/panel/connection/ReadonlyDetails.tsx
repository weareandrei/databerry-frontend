/** Details with nothing to change: Vercel's log drain, and the plain facts for any other tool. */

import { CONNECTION_DISPLAY_NAMES } from '@/constants/connectionLabels'
import type { Connection } from '@/types/connection'
import { CopyField } from '../connect/CopyField'

export function VercelDetails({ connection }: { connection: Connection }) {
  const drainUrl = `${process.env.NEXT_PUBLIC_API_URL ?? ''}/webhooks/vercel/${connection.id}`

  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm font-semibold text-foreground">Log drain</p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          In your Vercel project, add this address under{' '}
          <span className="font-medium text-foreground">Settings → Log Drains</span>.
        </p>
      </div>
      <CopyField label="Drain URL" value={drainUrl} />
      <ul className="space-y-1 rounded-lg bg-surface p-3 text-xs text-muted-foreground">
        <li>
          <span className="font-medium text-foreground">Delivery format:</span>{' '}
          <code className="rounded bg-muted px-1">JSON</code>
        </li>
        <li>
          <span className="font-medium text-foreground">Source:</span>{' '}
          <code className="rounded bg-muted px-1">Web Analytics</code>
        </li>
      </ul>
      <p className="text-xs text-muted-foreground">
        Vercel sends each visit here as it happens, and your Vercel views update on their own.
      </p>
    </div>
  )
}

export function GenericDetails({ connection }: { connection: Connection }) {
  return (
    <dl className="space-y-2 text-xs">
      <Fact label="Tool" value={CONNECTION_DISPLAY_NAMES[connection.type] ?? connection.type} />
      {connection.mcpServerUrl && <Fact label="Address" value={connection.mcpServerUrl} mono />}
      <Fact label="Connected" value={new Date(connection.createdAt).toLocaleDateString()} />
      <Fact label="ID" value={connection.id} mono />
    </dl>
  )
}

function Fact({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className={`text-right break-all ${mono ? 'font-mono' : 'font-medium'}`}>{value}</dd>
    </div>
  )
}
