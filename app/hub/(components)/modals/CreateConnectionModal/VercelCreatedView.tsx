/** Vercel success page: the log-drain URL to paste into Vercel. */
import { Button } from '@/components/ui/button'
import { CopyField } from './CopyField'

export function VercelCreatedView({ drainUrl, onDone }: { drainUrl: string; onDone: () => void }) {
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        Add this URL as a <span className="font-medium text-foreground">Log Drain</span> in your
        Vercel project settings under{' '}
        <span className="font-medium text-foreground">Settings → Log Drains</span>.
      </p>
      <CopyField label="Drain URL" value={drainUrl} />
      <p className="text-xs text-muted-foreground">
        Set the delivery format to <code className="bg-muted px-1 rounded">JSON</code> and the
        source to <code className="bg-muted px-1 rounded">Web Analytics</code>.
      </p>
      <div className="flex justify-end pt-1">
        <Button size="sm" onClick={onDone}>
          Done
        </Button>
      </div>
    </div>
  )
}
