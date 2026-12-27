/**
 * Decisions on the landing demo's graph. The before/after numbers are
 * computed from the demo's own time series (the same data the demo graph
 * draws), and the "AI read" is written from those numbers — so what the
 * visitor reads matches the bars they see.
 */

import type { Decision, DecisionAnalysis, DecisionWindowNumbers } from '@/lib/api'
import { buildOverviewChart } from '../context/demoOverviewChart'
import { TODAY_ISO } from '../context/demoDate'
import type { DemoTimeSeriesRow } from '../context/demoTimeSeries'

const DAY_MS = 24 * 60 * 60 * 1000
const MAX_DAYS = 28

const addDays = (ymd: string, n: number) =>
  new Date(Date.parse(`${ymd}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10)

function windowNumbers(
  projectId: string,
  rows: DemoTimeSeriesRow[],
  from: string,
  to: string,
): DecisionWindowNumbers {
  const chart = buildOverviewChart(projectId, { from, to }, rows, 'visitors', 'revenue')
  const bySource = new Map<string, { label: string; visitors: number }>()
  for (const b of chart?.buckets ?? []) {
    for (const s of b.bySource) {
      const row = bySource.get(s.source) ?? { label: s.label, visitors: 0 }
      row.visitors += s.value
      bySource.set(s.source, row)
    }
  }
  return {
    from,
    to,
    visitors: chart ? chart.totalPrimary : null,
    revenue: chart ? (chart.totalSecondary ?? null) : null,
    conversions: null,
    sources: [...bySource].map(([source, v]) => ({ source, ...v })),
  }
}

const pct = (b: number, a: number) => (b === 0 ? (a === 0 ? 0 : null) : Math.round(((a - b) / b) * 1000) / 10)

/** Same comparison the real backend makes, on demo data. */
export function demoAnalysis(
  decision: Pick<Decision, 'happenedOn' | 'title'>,
  projectId: string,
  rows: DemoTimeSeriesRow[],
): DecisionAnalysis {
  const yesterday = addDays(TODAY_ISO, -1)
  const daysSince = Math.round((Date.parse(`${yesterday}T00:00:00Z`) - Date.parse(`${decision.happenedOn}T00:00:00Z`)) / DAY_MS) + 1
  const days = Math.max(0, Math.min(MAX_DAYS, daysSince))
  const generatedAt = new Date().toISOString()
  if (days < 3) {
    return { status: 'too_early', days, before: null, after: null, changes: [], sourceShifts: [], overlapping: [], summary: null, generatedAt }
  }

  const after = windowNumbers(projectId, rows, decision.happenedOn, addDays(decision.happenedOn, days - 1))
  const before = windowNumbers(projectId, rows, addDays(decision.happenedOn, -days), addDays(decision.happenedOn, -1))

  const changes: DecisionAnalysis['changes'] = []
  for (const metric of ['visitors', 'revenue'] as const) {
    const b = before[metric]
    const a = after[metric]
    if (b != null && a != null) changes.push({ metric, before: b, after: a, changePct: pct(b, a) })
  }

  const shifts = new Map<string, { source: string; label: string; before: number; after: number; change: number }>()
  for (const [side, list] of [['before', before.sources], ['after', after.sources]] as const) {
    for (const s of list) {
      const row = shifts.get(s.source) ?? { source: s.source, label: s.label, before: 0, after: 0, change: 0 }
      row[side] += s.visitors
      shifts.set(s.source, row)
    }
  }
  const sourceShifts = [...shifts.values()]
    .map(r => ({ ...r, change: r.after - r.before }))
    .filter(r => r.change !== 0)
    .sort((x, y) => Math.abs(y.change) - Math.abs(x.change))
    .slice(0, 5)

  return {
    status: 'ready',
    days,
    before,
    after,
    changes,
    sourceShifts,
    overlapping: [],
    summary: writeSummary(days, changes, sourceShifts),
    generatedAt,
  }
}

/** The demo's stand-in for the AI read — plain sentences from the numbers. */
function writeSummary(
  days: number,
  changes: DecisionAnalysis['changes'],
  shifts: DecisionAnalysis['sourceShifts'],
): string {
  const visitors = changes.find(c => c.metric === 'visitors')
  const revenue = changes.find(c => c.metric === 'revenue')
  const word = (p: number | null) => (p == null ? 'up from nothing' : p >= 0 ? `up ${p}%` : `down ${Math.abs(p)}%`)
  const money = (v: number) => `$${Math.round(v).toLocaleString('en-US')}`

  const intro =
    visitors
      ? `Visitors are ${word(visitors.changePct)} in the ${days} days since this change${revenue ? `, and revenue is ${word(revenue.changePct)}` : ''}.`
      : `Here's how the ${days} days since compare with the ${days} days before.`
  const bullets: string[] = []
  const gain = shifts.find(s => s.change > 0)
  const loss = shifts.find(s => s.change < 0)
  if (gain) bullets.push(`- **${gain.label}** brought ${gain.change.toLocaleString()} more visitors (${gain.before.toLocaleString()} → ${gain.after.toLocaleString()}).`)
  if (loss) bullets.push(`- **${loss.label}** sent ${Math.abs(loss.change).toLocaleString()} fewer (${loss.before.toLocaleString()} → ${loss.after.toLocaleString()}).`)
  if (revenue) bullets.push(`- Revenue went from ${money(revenue.before)} to ${money(revenue.after)}.`)
  const next =
    'Next: give it another week before deciding — a few days of data can swing, and other things may have changed too.'
  return [intro, bullets.join('\n'), next].filter(Boolean).join('\n\n')
}

/** The decision already on the demo graph. */
export function seedDemoDecisions(projectId: string, rows: DemoTimeSeriesRow[]): Decision[] {
  if (projectId !== 'proj-acme') return []
  const base = {
    id: 'demo-decision-1',
    projectId,
    happenedOn: '2026-04-23',
    title: 'Rewrote the homepage headline',
    note: 'From “Analytics for startups” to “See which channels bring paying customers”.',
    createdAt: '2026-04-23T10:00:00Z',
    updatedAt: '2026-04-23T10:00:00Z',
  }
  return [{ ...base, analysis: rows.length ? demoAnalysis(base, projectId, rows) : null }]
}
