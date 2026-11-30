/** Calendly OAuth and view data. */
import { apiFetch, tzParam } from './client'
import { oauthStartQuery, type OAuthStartOptions } from './oauthStart'

export interface CalendlyMeeting {
  startTime: string
  endTime: string
  name: string
  bookingUri: string
  invitees: { name: string; email: string }[]
  description: string | null
}

export const calendlyApi = {
  // ── Calendly ──────────────────────────────────────────────────────────────

  getCalendlyOAuthUrl: (opts?: OAuthStartOptions) =>
    apiFetch<{ url: string }>(`/calendly/oauth/start${oauthStartQuery(opts)}`),

  getCalendlyLiveValue: (
    connectionId: string,
    viewType: string,
    dateFrom?: string,
    dateTo?: string,
    tz?: string | null,
  ) =>
    apiFetch<{ value: string | null; unavailable?: boolean }>(
      `/calendly/views/live-value?connectionId=${connectionId}&viewType=${viewType}${dateFrom ? `&dateFrom=${dateFrom}&dateTo=${dateTo ?? dateFrom}` : ''}${tzParam(tz)}`,
    ),

  getCalendlyMeetingsList: (
    connectionId: string,
    dateFrom?: string,
    dateTo?: string,
    tz?: string | null,
  ) =>
    apiFetch<{ meetings: CalendlyMeeting[] }>(
      `/calendly/views/meetings-list?connectionId=${connectionId}${dateFrom ? `&dateFrom=${dateFrom}&dateTo=${dateTo ?? dateFrom}` : ''}${tzParam(tz)}`,
    ),
}
