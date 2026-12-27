import { apiFetch } from './client'

/** One thing the AI thinks the founder should know (see backend `ai-insights`). */
export interface AiInsight {
  projectId: string
  project: string
  title: string
  detail: string
  metric: string
  direction: 'up' | 'down' | 'flat'
  tone: 'good' | 'bad' | 'neutral'
  /** 3 = act today, 2 = this week, 1 = interesting. */
  importance: 1 | 2 | 3
}

export interface AiInsightsResponse {
  /** `off`: not for this user yet. `none`: nothing read yet. `running`: being read. */
  status: 'off' | 'none' | 'running' | 'ready'
  /**
   * Why there's nothing to show, when it isn't "all is fine": `disabled`,
   * `not_configured`, `failed` (tried again in a few hours), `no_projects`,
   * `no_data` (no connected tool has numbers yet). Missing on older servers.
   */
  reason?: 'disabled' | 'not_configured' | 'failed' | 'no_projects' | 'no_data' | null
  generatedAt: string | null
  stable: boolean
  items: AiInsight[]
}

export const AI_INSIGHTS = {
  get: () => apiFetch<AiInsightsResponse>('/ai-insights'),
}
