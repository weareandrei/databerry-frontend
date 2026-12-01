import posthog from 'posthog-js'

// Event names live in their own module so the mobile app can share them
// without pulling in posthog-js.
export { EVENT, type EventName } from '@/lib/analyticsEvents'

/**
 * `token` / `host` come from the server (`POSTHOG_PROJECT_TOKEN` /
 * `POSTHOG_HOST`, read in the root layout) rather than `NEXT_PUBLIC_*`
 * build-time inlining. The project token still ends up in the browser —
 * posthog-js needs it there — but it's write-only by design.
 */
export function initPostHog(token: string | undefined, host: string | undefined) {
  if (typeof window === 'undefined') return
  if (posthog.__loaded) return
  if (!token) return

  posthog.init(token, {
    // Same-origin reverse proxy — `next.config.ts` rewrites `/ingest/*`
    // to PostHog's host. Going through our own domain bypasses most
    // ad / tracker blockers (uBlock Origin and Brave's shields both
    // hit posthog.com directly but not databerry.app/ingest), so the
    // baseline capture rate is materially higher than direct.
    api_host: '/ingest',
    ui_host: host ?? 'https://us.posthog.com',
    capture_pageview: false,
    capture_pageleave: true,
    persistence: 'localStorage+cookie',
    session_recording: {
      maskAllInputs: true,
    },
    enable_recording_console_log: true,
  })
}

export function trackEvent(event: string, properties?: Record<string, unknown>) {
  if (typeof window === 'undefined') return
  posthog.capture(event, properties)
}

/**
 * Report a caught error to PostHog Error Tracking + a same-named
 * funnel event in one call.
 *
 * Two things happen:
 *   1. `posthog.captureException(err, ...)` files the error against
 *      PostHog's exception view (the equivalent of a Sentry issue).
 *      We use it instead of @sentry/nextjs because we haven't
 *      installed Sentry yet — PostHog's error capture isn't as rich,
 *      but it's already configured and doesn't add another vendor.
 *   2. We ALSO `posthog.capture(event, ...)` the named event with
 *      `error`/`errorMessage` properties so the same row shows up in
 *      Insights funnels (e.g. "Connection-create attempted →
 *      Connection-create errored"). Filter by `error is set` to
 *      isolate failures.
 *
 * Pass the original Error object so PostHog can extract the stack
 * frame; everything else goes through as event properties.
 *
 * @future To also send to Sentry, install `@sentry/nextjs` and
 *   add `Sentry.captureException(err, { contexts: { event,
 *   properties } })` here. The call sites already pass everything
 *   Sentry needs.
 */
export function captureError(
  event: string,
  err: unknown,
  properties?: Record<string, unknown>,
) {
  if (typeof window === 'undefined') return
  const errorMessage = err instanceof Error ? err.message : String(err)
  const errorName = err instanceof Error ? err.name : 'Unknown'
  const props = {
    ...properties,
    error: errorMessage,
    errorName,
    eventName: event,
  }
  // Exception view — file under PostHog's error tracking surface.
  // Wrap a bare string in an Error so captureException always gets
  // something with a stack.
  posthog.captureException(err instanceof Error ? err : new Error(errorMessage), props)
  // Funnel view — same row also lands as the named capture so it's
  // counted alongside the success-side events.
  posthog.capture(event, props)
}

export function identifyUser(userId: string, properties?: Record<string, unknown>) {
  if (typeof window === 'undefined') return

  // ── Cross-device / cross-context alias ────────────────────────────
  //
  // PostHog auto-merges anonymous events into the identified person
  // ONLY the first time a user identifies. On every subsequent
  // device — same human, new browser → new anonymous distinct_id —
  // `identify()` finds the person already exists and *refuses* to
  // merge the new anonymous ID (PostHog's intentional safeguard
  // against accidentally collapsing two real users on a shared
  // computer). The orphan side-effect: anonymous pre-login events on
  // a second device stay attached to a ghost person nobody owns.
  //
  // `alias(userId, anonId)` explicitly tells PostHog those two
  // distinct_ids are the same human, so the second device's
  // anonymous activity collapses into the main person. Phone-then-
  // PC, wishlist-email-then-real-auth, "I cleared cookies last
  // week" — all collapse correctly.
  //
  // We capture the anonymous id BEFORE `identify()` because identify
  // immediately rewrites `distinct_id` to `userId` — calling
  // `get_distinct_id()` afterwards would return `userId` and we'd
  // skip the alias.
  //
  // The `anonId !== userId` guard skips the call when the user is
  // already identified on this device (returning visitor on same
  // browser) — alias would be a no-op there anyway, but skipping
  // saves a network round trip.
  const anonId = posthog.get_distinct_id()

  posthog.identify(userId, properties)

  if (anonId && anonId !== userId) {
    posthog.alias(userId, anonId)
  }

  // Register `user_id` as a super property so every subsequent event
  // automatically includes it. The distinct_id already equals the
  // userId after identify, but having it as an explicit event
  // property makes filtering / grouping in PostHog Insights one
  // click instead of "filter by distinct_id" which reads less
  // obviously. Reset is wiped by `posthog.reset()` below.
  posthog.register({ user_id: userId })
}

export function resetUser() {
  if (typeof window === 'undefined') return
  // `reset()` also clears super properties (incl. the `user_id` we
  // registered in `identifyUser`), so the next anonymous session
  // starts clean.
  posthog.reset()
}
