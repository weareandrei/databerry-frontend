/** In-dashboard feedback and feature suggestions. */
import { apiFetch } from './client'

export const feedbackApi = {
  // ── Feedback ─────────────────────────────────────────────────────────────
  /**
   * Send a satisfaction-survey result from the in-dashboard
   * `<FeedbackWidget>`. The backend resolves the user's email
   * server-side from their auth record (we don't pass it from the
   * client — the body-as-source-of-truth design would let any user
   * spoof a different sender in the founder's inbox).
   *
   * `rating` is the 1-5 emoji ladder picked in the widget (1 =
   * very unhappy, 5 = very happy). `message` is the free-text
   * comment, optional — the widget submits a rating-only result
   * with `message: null` when the textarea is empty.
   */
  submitFeedback: (rating: number, message: string | null) =>
    apiFetch<{ id: string; delivered: boolean }>('/feedback', {
      method: 'POST',
      body: JSON.stringify({ rating, message }),
    }),

  // ── Suggestions ──────────────────────────────────────────────────────────
  /**
   * Send a feature-request from the sidebar "Suggest a feature"
   * widget. Backend resolves the user's email from their auth
   * record (mirrors `submitFeedback`'s no-client-trust pattern).
   * The string is the suggestion text only — the rest of the
   * envelope (subject line, footer, etc.) is composed server-side.
   */
  submitSuggestion: (suggestion: string) =>
    apiFetch<{ id: string; delivered: boolean }>('/suggestions', {
      method: 'POST',
      body: JSON.stringify({ suggestion }),
    }),
}
