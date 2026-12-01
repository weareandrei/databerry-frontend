/** Mobile replacement for the web's `@/lib/api/config`. */

export const API_BASE = process.env.EXPO_PUBLIC_API_URL

/**
 * The shared client has already signed the user out; the auth listener in
 * `AuthProvider` sees that and shows the sign-in screen.
 */
export function onSessionExpired(): void {}
