'use client'

/**
 * Reusable React error boundary.
 *
 * Catches throws during render, lifecycle methods and constructors of any
 * child (NOT event handlers or async code — those still need try/catch) and
 * renders `fallback` in place of the failed subtree, so one broken piece of
 * UI doesn't unmount everything around it.
 *
 * Recovery:
 *   - `fallback` as a function receives `reset`, which clears the error and
 *     re-mounts the children with fresh local state.
 *   - `resetKeys`: the boundary resets itself when any of these change
 *     (e.g. the widget id or date range), so new props get a fresh try.
 *   - `autoReset`: render nothing for one cycle, then re-mount on the next
 *     microtask. Used by the landing demo, where the throw comes from a
 *     transient bit of state (an open dialog that needs a provider the demo
 *     lacks) that the re-mount wipes.
 */

import { Component, type ErrorInfo, type ReactNode } from 'react'

export interface ErrorBoundaryFallbackProps {
  error: Error
  reset: () => void
}

export interface ErrorBoundaryProps {
  children: ReactNode
  /** What to show instead of the failed subtree. Defaults to nothing. */
  fallback?: ReactNode | ((props: ErrorBoundaryFallbackProps) => ReactNode)
  /** Fired once per caught error (logging, toasts, notices). */
  onError?: (error: Error, info: ErrorInfo) => void
  /** Reset automatically on the next microtask instead of showing `fallback`. */
  autoReset?: boolean
  /** Reset when any of these values change between renders. */
  resetKeys?: readonly unknown[]
}

interface ErrorBoundaryState {
  error: Error | null
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return { error: error instanceof Error ? error : new Error(String(error)) }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    this.props.onError?.(error, info)
    // Deferred past the commit phase — resetting synchronously here would
    // re-render into the same throw within one commit.
    if (this.props.autoReset) queueMicrotask(this.reset)
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps): void {
    if (this.state.error && !sameKeys(prevProps.resetKeys, this.props.resetKeys)) {
      this.reset()
    }
  }

  reset = (): void => {
    this.setState({ error: null })
  }

  render(): ReactNode {
    const { error } = this.state
    if (!error) return this.props.children
    if (this.props.autoReset) return null
    const { fallback } = this.props
    if (typeof fallback === 'function') return fallback({ error, reset: this.reset })
    return fallback ?? null
  }
}

const sameKeys = (a: readonly unknown[] = [], b: readonly unknown[] = []) =>
  a.length === b.length && a.every((value, i) => Object.is(value, b[i]))
