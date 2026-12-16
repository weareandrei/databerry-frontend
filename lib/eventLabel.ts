const KNOWN: Record<string, string> = {
  $pageview: 'Page view',
  $pageleave: 'Page leave',
  $autocapture: 'Click / interaction',
  $identify: 'Identified',
  $set: 'Profile updated',
  $screen: 'Screen view',
  $web_vitals: 'Page performance',
}

/**
 * A raw PostHog event name in plain words: `$pageview` → "Page view",
 * `logged_in` → "Logged in". Same rules as the backend's
 * `prettifyEventName`, so an event reads the same everywhere.
 */
export function eventLabel(raw: string): string {
  if (KNOWN[raw]) return KNOWN[raw]
  // Already written for people ("Sign-up started") — leave it alone.
  if (/\s/.test(raw)) return raw
  const words = raw.replace(/^\$/, '').replace(/[_-]+/g, ' ').trim()
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : raw
}
