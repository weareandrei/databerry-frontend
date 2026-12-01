import { useDashboard } from '@/contexts/DashboardContext'

/** Connections that bring people in (same rule as the web's `useHasPeopleSource`). */
const PEOPLE_SOURCES = new Set(['posthog', 'stripe', 'stripe_manual'])

export function useHasPeopleSource(projectId: string): boolean {
  const { connections } = useDashboard()
  return connections.connections.some(c => c.projectId === projectId && PEOPLE_SOURCES.has(c.type))
}
