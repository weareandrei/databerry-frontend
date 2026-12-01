/**
 * Mobile replacement for the web's `@/lib/posthog` (posthog-js is
 * browser-only). Same exports; analytics are off in the app for now.
 */
export { EVENT, type EventName } from '@/lib/analyticsEvents'

export function initPostHog(_token?: string, _host?: string): void {}

export function trackEvent(_event: string, _properties?: Record<string, unknown>): void {}

export function captureError(
  event: string,
  err: unknown,
  _properties?: Record<string, unknown>,
): void {
  if (__DEV__) console.warn(`[${event}]`, err)
}

export function identifyUser(_userId: string, _properties?: Record<string, unknown>): void {}

export function resetUser(): void {}
