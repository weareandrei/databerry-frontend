/** Fallback connection detail (read-only): type, connected date and id. */
import { CONNECTION_DISPLAY_NAMES } from '@/constants/connectionLabels'
import type { Connection } from '@/types/connection'

export function GenericBody({ connection }: { connection: Connection }) {
  return (
    <div className="space-y-3">
      <div className="rounded-lg border border-stroke bg-surface p-3 space-y-2">
        <Row label="Type" value={CONNECTION_DISPLAY_NAMES[connection.type] ?? connection.type} />
        <Row label="Connected" value={new Date(connection.createdAt).toLocaleDateString()} />
        <Row label="ID" value={connection.id} mono />
      </div>
    </div>
  )
}

function Row({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <span className="text-xs text-muted-foreground shrink-0">{label}</span>
      <span className={`text-xs text-right break-all ${mono ? 'font-mono' : 'font-medium'}`}>
        {value}
      </span>
    </div>
  )
}
