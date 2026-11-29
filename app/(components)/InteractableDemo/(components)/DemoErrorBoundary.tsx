'use client'

/**
 * Error boundary for the demo. Catches render-time throws from any
 * shared component the demo mounts (most of which assume a real
 * `<DashboardProvider>` is in scope), suppresses the crash, and
 * surfaces a friendly notice instead.
 *
 * Why this exists: shared view cards (`<LiveValueWidget>`,
 * `<SentryIssuesWidget>`, `<FunnelWidget>`, …) include a
 * "Reconnect" affordance that opens `<ReassignConnectionDialog>`,
 * whose body calls `useDashboard()`. There's no `DashboardProvider`
 * inside the demo (the demo is its own self-contained tree), so the
 * hook throws "useDashboard must be used within DashboardProvider"
 * and the entire demo unmounts.
 *
 * Wrapping the demo's page area in this boundary means:
 *   1. The throw is caught — the demo doesn't crash.
 *   2. `onError` fires `showNotice('not available in demo')`, which
 *      paints the existing `<DemoNotice>` overlay above the demo
 *      card.
 *   3. The subtree auto-resets on the next microtask so the user
 *      can keep poking around — any local state in the failing card
 *      (e.g. an open dialog flag) is wiped by the unmount/remount,
 *      so the same click doesn't re-trigger the throw.
 *
 * Catches errors during RENDER, lifecycle methods, and constructors
 * of any child. Does NOT catch event-handler throws (React error
 * boundaries can't — those have to be try/catch'd at the handler
 * level). That's fine for the demo: the failures we care about
 * (hook-out-of-provider, missing context) all happen during render.
 *
 * NOT placed around `<DemoSidebar>` or `<DemoNotice>` — those are
 * demo-native components with no real-product dependencies, so a
 * throw in them is a real bug we want to see, not silently swallow.
 */

import type { ReactNode } from 'react'
import { ErrorBoundary } from '@/components/ErrorBoundary'

interface DemoErrorBoundaryProps {
  /**
   * Fired once per caught error. Wired to
   * `useDemoContext().showNotice(...)` from `<DemoContent>`. The
   * boundary itself stays presentation-free — the notice overlay
   * already exists at the demo's root, this just triggers it.
   */
  onError: (error: Error) => void
  children: ReactNode
}

/**
 * Thin wrapper over the shared `<ErrorBoundary>` in `autoReset` mode:
 * it renders `null` for one cycle (unmounting the failing subtree),
 * then re-mounts the children on the next microtask with fresh local
 * state — including the state that caused the throw (e.g.
 * `reassignOpen=true` → after remount → `reassignOpen=false`, no
 * re-throw).
 */
export const DemoErrorBoundary = ({ onError, children }: DemoErrorBoundaryProps) => (
  <ErrorBoundary autoReset onError={onError}>
    {children}
  </ErrorBoundary>
)
