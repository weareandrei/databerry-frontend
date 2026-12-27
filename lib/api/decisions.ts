import { apiFetch } from './client'

/** Numbers for one side of a before/after comparison. */
export interface DecisionWindowNumbers {
  from: string
  to: string
  /** null = not connected / couldn't be read. */
  visitors: number | null
  revenue: number | null
  conversions: number | null
  sources: { source: string; label: string; visitors: number }[]
}

export interface DecisionAnalysis {
  status: 'ready' | 'too_early'
  /** Days compared on each side (or, when too early, days so far). */
  days: number
  before: DecisionWindowNumbers | null
  after: DecisionWindowNumbers | null
  changes: {
    metric: 'visitors' | 'revenue' | 'conversions'
    before: number
    after: number
    /** null when "before" was 0. */
    changePct: number | null
  }[]
  sourceShifts: { source: string; label: string; before: number; after: number; change: number }[]
  overlapping: { title: string; happenedOn: string }[]
  /** The AI's read; null when AI isn't available. */
  summary: string | null
  generatedAt: string
}

/** A decision pinned to a project's graph ("Switched to Facebook Ads"). */
export interface Decision {
  id: string
  projectId: string
  /** `YYYY-MM-DD` — the day it took effect. */
  happenedOn: string
  title: string
  note: string | null
  analysis: DecisionAnalysis | null
  createdAt: string
  updatedAt: string
}

export interface DecisionInput {
  happenedOn: string
  title: string
  note?: string | null
}

export const decisionsApi = {
  getDecisions: (projectId: string) =>
    apiFetch<Decision[]>(`/decisions?${new URLSearchParams({ projectId }).toString()}`),

  createDecision: (projectId: string, input: DecisionInput) =>
    apiFetch<Decision>('/decisions', {
      method: 'POST',
      body: JSON.stringify({ projectId, ...input }),
    }),

  updateDecision: (id: string, patch: Partial<DecisionInput>) =>
    apiFetch<Decision>(`/decisions/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }),

  deleteDecision: (id: string) =>
    apiFetch<{ ok: true }>(`/decisions/${id}`, { method: 'DELETE' }),

  /** Before/after numbers + the AI's read. Stored on the decision. */
  analyzeDecision: (id: string) =>
    apiFetch<Decision>(`/decisions/${id}/analysis`, {
      method: 'POST',
      body: JSON.stringify({ tz: Intl.DateTimeFormat().resolvedOptions().timeZone }),
    }),
}
