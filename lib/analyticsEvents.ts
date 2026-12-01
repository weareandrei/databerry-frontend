/**
 * Canonical event names. Centralised so we don't end up with
 * `project-created` AND `Project Created` AND `project_created` in
 * the PostHog inbox from different files. Add a new event here, then
 * reference it via `EVENT.X` at the call site.
 *
 * Naming convention: `<area>_<noun>_<verb>` (snake_case, past tense
 * verbs since events are things that already happened). PostHog
 * Insights groups events by name lexically — clustering them by
 * area keeps the dropdown navigable.
 */
export const EVENT = {
  // ── Auth (landing) ────────────────────────────────────────────────
  SIGNED_UP: 'signed_up',
  LOGGED_IN: 'logged_in',
  OAUTH_INITIATED: 'oauth_initiated',
  /**
   * The app-level accounts-row upsert (`GET /accounts/me`) failed.
   * Fired from the shared account query (`accountQueryOptions`, used by
   * `AuthContext.ensureAccountRow` and `useAccount`) — this used to fail
   * SILENTLY (catch → fall back to
   * 'free'), which hid a months-long regression where almost no
   * signups got an accounts row. Parameters: { userId? , source? }.
   */
  ACCOUNT_ENSURE_FAILED: 'account_ensure_failed',
  // ── Onboarding (/onboarding) ──────────────────────────────────────
  /** User clicked "Start" on the welcome step. */
  ONBOARDING_STARTED: 'onboarding_started',
  /**
   * User bailed via "Skip onboarding". Parameter `{ step }` records
   * WHERE they bailed ('welcome' | 'tools' | 'views') — the funnel's
   * drop-off point. Skipping still marks onboarding complete in the
   * DB; this event is the only record that it was a skip.
   */
  ONBOARDING_SKIPPED: 'onboarding_skipped',
  /** User reached the end and clicked Finish. */
  ONBOARDING_FINISHED: 'onboarding_finished',
  // ── Trial lifecycle ───────────────────────────────────────────────
  /**
   * The 7-day free trial clock started — fired by `<TrialKickoff>`
   * right when the popup + confetti show, i.e. the user's FIRST
   * post-onboarding dashboard open (deliberately not at signup).
   */
  TRIAL_STARTED: 'trial_started',
  /**
   * The full-screen "trial ended" blocker rendered. Fires once per
   * mount — roughly once per dashboard visit while expired — so the
   * count approximates how often lapsed users keep coming back.
   */
  TRIAL_ENDED_GATE_SHOWN: 'trial_ended_gate_shown',
  // ── Landing CTAs ──────────────────────────────────────────────────
  LANDING_TIER_CTA_CLICKED: 'landing_tier_cta_clicked',
  LANDING_CONTACT_FORM_SUBMITTED: 'landing_contact_form_submitted',
  LANDING_FOOTER_LINK_CLICKED: 'landing_footer_link_clicked',
  // ── Dashboard creation flows ──────────────────────────────────────
  PROJECT_CREATED: 'project_created',
  VIEW_CREATED: 'view_created',
  CONNECTION_CREATED: 'connection_created',
  /** An existing OAuth connection was repaired in place (`?reconnected=1`). */
  CONNECTION_RECONNECTED: 'connection_reconnected',
  /**
   * Fired when `connections.createConnection` throws. Covers both
   * regular (Stripe, PostHog, GA, Vercel, etc.) and MCP connection
   * types — the attempt-side `CONNECTION_CREATED` event isn't
   * symmetrical because by design it only fires on success
   * (manually-created connections only; OAuth ones land via the
   * callback hook). The MCP add modal goes through the same code
   * path so it's covered here too.
   *
   * Parameters: { connectionType, error, errorName }
   *   - `connectionType`: 'stripe' | 'posthog' | 'mcp' | …
   *   - `error`: human-readable failure message (often the backend's
   *     own 400 framing — "MCP server didn't respond within 10s",
   *     "Stripe didn't accept this key", etc.).
   *   - `errorName`: the JS Error class name (TypeError, etc.).
   * Filter on `connectionType = mcp` in PostHog to isolate MCP
   * failures specifically.
   */
  CONNECTION_CREATE_FAILED: 'connection_create_failed',
  FOLDER_CREATED: 'folder_created',
  // ── Dashboard navigation / intent ─────────────────────────────────
  TIER_PICKER_OPENED: 'tier_picker_opened',
  FOLDER_OPENED: 'folder_opened',
  DATE_MODE_CHANGED: 'date_mode_changed',
  // ── Dashboard interactions ────────────────────────────────────────
  VIEW_REFRESHED: 'view_refreshed',
  VIEW_PINNED: 'view_pinned',
  /**
   * Fired BOTH when the user submits a chat message AND when that
   * request errors. Same name on both so a single PostHog event
   * stream covers the Ask-AI funnel; parameter shape distinguishes
   * the two paths:
   *
   *   On submit (always):
   *     { prompt, promptLength, messageIndex }
   *   On error (additionally):
   *     { ...the submit props,
   *       error,            // human-readable message
   *       errorSource,      // 'network' | 'backend'
   *       httpStatus?       // present when errorSource === 'backend'
   *     }
   *
   * Filter `error is set` in PostHog Insights to see failures
   * (counts and prompts); leave it as-is to count submissions.
   * Successful turns fire ONCE (the submit event). Failed turns
   * fire TWICE (submit + error) so the funnel doesn't lose the
   * intent if the network drops mid-request.
   */
  ASK_AI_MESSAGE_SENT: 'ask_ai_message_sent',
} as const

export type EventName = (typeof EVENT)[keyof typeof EVENT]
