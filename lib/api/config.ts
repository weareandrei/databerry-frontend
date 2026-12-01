/**
 * Platform-specific bits of the API pipeline. The mobile app ships its own
 * version of this file (`mobile/src/lib/api/config.ts`), so import it as
 * `@/lib/api/config` — never relatively, or the mobile copy is skipped.
 */

export const API_BASE = process.env.NEXT_PUBLIC_API_URL

/** The session is gone for good and the user was signed out: show /login. */
export function onSessionExpired(): void {
  if (typeof window === 'undefined') return
  if (window.location.pathname !== '/login') window.location.replace('/login')
}
