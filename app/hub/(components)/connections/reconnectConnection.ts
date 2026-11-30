/** Hub-side "Reconnect" action shared by the row menu, the detail modal and the overview states. */
import { toast } from 'sonner'
import { CONNECTION_DISPLAY_NAMES } from '@/constants/connectionLabels'
import { startReconnect } from '@/lib/connections/connectionFlows'

/**
 * Start the provider's consent flow to repair `connection` in place; the
 * callback brings the user back to the current page. Resolves only when
 * starting failed (a success navigates away) — after toasting, so callers
 * just clear their busy state.
 */
export async function reconnectConnection(connection: { id: string; type: string }) {
  try {
    await startReconnect(connection)
  } catch {
    const label = CONNECTION_DISPLAY_NAMES[connection.type] ?? connection.type
    toast.error(`Couldn't start reconnecting ${label}. Try again in a moment.`)
  }
}
