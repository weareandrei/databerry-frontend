/** Google Search Console — the searches the site showed up for in Google. */
import { apiFetch } from './client'

export interface SearchQueryRow {
  query: string
  clicks: number
  impressions: number
  /** 0..1 */
  ctr: number
  /** Average ranking position (1 = top). */
  position: number
}

/**
 * Anything but `ok` is a state the panel explains, with its fix:
 *   - `no_google`        — no Google Analytics connection for the project
 *   - `needs_permission` — connected before Search Console access was asked for → reconnect
 *   - `needs_reauth`     — Google rejected the stored login → reconnect
 *   - `no_site`          — no verified Search Console property for the project's website
 *   - `api_disabled`     — Search Console API off in Databerry's Google Cloud project
 */
export type TopSearchesStatus =
  | 'ok'
  | 'no_google'
  | 'needs_permission'
  | 'needs_reauth'
  | 'no_site'
  | 'api_disabled'

export interface TopSearchesResponse {
  status: TopSearchesStatus
  connectionId: string | null
  siteUrl: string | null
  websiteHost: string | null
  /** Most shown first. */
  rows: SearchQueryRow[]
  /** How many searches Google named — `rows` may be only the top of them. */
  queryCount: number
  /** The period's real totals, unnamed searches included. */
  totals: {
    clicks: number
    impressions: number
    position: number | null
    /** First day (YYYY-MM-DD) Google is still counting; null = all final. */
    incompleteFrom: string | null
  } | null
  /** Part of `totals` from searches too rare for Google to name; null = unknown. */
  hidden: { clicks: number; impressions: number } | null
}

export const SEARCH_CONSOLE = {
  getTopSearches: (projectId: string, dateFrom: string, dateTo: string, limit = 50) =>
    apiFetch<TopSearchesResponse>(
      `/search-console/top-searches?projectId=${projectId}&dateFrom=${dateFrom}&dateTo=${dateTo}&limit=${limit}`,
    ),
}
