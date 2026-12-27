/**
 * What's worth knowing across the projects for the picked dates: what moved
 * compared with the same stretch before, and what we noticed. Everything is
 * worked out from the demo's own numbers, the agent's answers too, so it all
 * matches the graphs.
 */

import type { DemoConnection, DemoProject } from '../demoMocks'
import { MOCK_SENTRY_ISSUES_ACME, MOCK_SENTRY_ISSUES_SIDE } from '../demoMocks'
import type { DemoGlobalDate } from '../context/demoContextTypes'
import { TODAY_ISO } from '../context/demoDate'
import { demoCampaigns } from '../context/demoMarketing'
import { demoSources, demoTotal } from '../context/demoOverviewChart'
import { rowsInRange, type DemoTimeSeriesRow } from '../context/demoTimeSeries'
import { demoProjectLabel } from '../demoProjectUtils'
import { changeOf } from '@/app/hub/(components)/widgets/overview/keyChange'
import { previousRange } from '@/utils/dateHelpers'

export interface DemoInsight {
  id: string
  projectId: string
  look: 'up' | 'down' | 'ads' | 'error'
  title: string
  detail: string
  /** Asked to the agent on click, with what it answers. */
  question: string
  answer: string
}

/** More than this stops being a quick read. */
const MAX_INSIGHTS = 4
/** Smaller moves only show when there's nothing bigger to say. */
const NOTABLE_PERCENT = 5
/** A source with fewer visitors than this swings too easily. */
const MIN_SOURCE_VISITORS = 100

const count = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })
const usd = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})
const longDay = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
})
const shortDay = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })

const move = (percent: number) => `${percent > 0 ? 'up' : 'down'} ${Math.abs(percent)}%`

export function demoInsights({
  projects,
  connections,
  date,
  rows,
}: {
  projects: readonly DemoProject[]
  connections: readonly DemoConnection[]
  date: DemoGlobalDate
  rows: DemoTimeSeriesRow[]
}): DemoInsight[] {
  const before = previousRange(date)
  const days = Math.round((Date.parse(date.to) - Date.parse(date.from)) / 86_400_000) + 1
  const earlier = `the ${days} days before`
  const has = (type: string, projectId: string) =>
    connections.some(c => c.type === type && (c.projectId === null || c.projectId === projectId))

  /** Revenue or visitors of a project, whichever moved more. */
  const biggestMove = (project: DemoProject): (DemoInsight & { percent: number }) | null => {
    const name = demoProjectLabel(project)
    const numbers = (['revenue', 'visitors'] as const).flatMap(metric => {
      if (metric === 'revenue' && !has('stripe_manual', project.id)) return []
      const now = demoTotal(project.id, date, rows, metric)
      const was = demoTotal(project.id, before, rows, metric)
      const percent = changeOf(now, was)?.percent
      return now === null || was === null || !percent ? [] : [{ metric, now, was, percent }]
    })
    const [top, other] = numbers.sort((a, b) => Math.abs(b.percent) - Math.abs(a.percent))
    if (!top) return null

    const { metric, now, was, percent } = top
    const show = (n: number) => (metric === 'revenue' ? usd.format(n) : count.format(n))
    const verb = metric === 'revenue' ? 'is' : 'are'
    const best = rowsInRange(rows, date.from, date.to)
      .map(r => ({
        date: r.date,
        value: demoTotal(project.id, { from: r.date, to: r.date }, rows, metric) ?? 0,
      }))
      .reduce((a, b) => (b.value > a.value ? b : a))
    const others = other?.metric === 'revenue' ? 'Revenue' : 'Visitors'
    const reason = !other
      ? ''
      : Math.sign(other.percent) === Math.sign(percent)
        ? `${others} went ${move(other.percent)} in the same days, so the two moved together. `
        : `${others} went the other way, ${move(other.percent)}, so one doesn't explain the other. `
    return {
      id: `${project.id}-move`,
      projectId: project.id,
      percent,
      look: percent > 0 ? 'up' : 'down',
      title: `${name} ${metric} ${verb} ${move(percent)}`,
      detail: `${show(now)}, was ${show(was)}`,
      question: `Why ${verb} ${name} ${metric} ${move(percent)}?`,
      answer: `**${show(now)}**, ${move(percent)} from ${earlier} (${show(was)}).\n\n${reason}The best day was ${longDay.format(new Date(best.date))}, at **${show(best.value)}**.`,
    }
  }

  /** The traffic source that moved most, over all projects. */
  const sourceMove = (): DemoInsight | null => {
    const moves = projects.flatMap(project => {
      const was = demoSources(project.id, before, rows) ?? []
      // Half a period to compare with would make everything look like growth.
      if (demoTotal(project.id, before, rows, 'visitors') === null) return []
      return (demoSources(project.id, date, rows) ?? []).flatMap(s => {
        const earlierVisitors = was.find(w => w.source === s.source)?.visitors ?? 0
        const percent = changeOf(s.visitors, earlierVisitors)?.percent
        return percent && Math.max(s.visitors, earlierVisitors) >= MIN_SOURCE_VISITORS
          ? [{ project, source: s, was: earlierVisitors, percent }]
          : []
      })
    })
    const top = moves.sort((a, b) => Math.abs(b.percent) - Math.abs(a.percent))[0]
    if (!top || Math.abs(top.percent) < NOTABLE_PERCENT) return null
    const { project, source, was, percent } = top
    const name = demoProjectLabel(project)
    return {
      id: 'source',
      projectId: project.id,
      look: percent > 0 ? 'up' : 'down',
      title: `${source.label} traffic to ${name} is ${move(percent)}`,
      detail: `${count.format(source.visitors)} visitors, was ${count.format(was)}`,
      question: `What changed with ${source.label} traffic on ${name}?`,
      answer: `${source.label} brought **${count.format(source.visitors)} visitors**, ${move(percent)} from ${earlier} (${count.format(was)}).\n\nThat's the biggest move of all your traffic sources, and **${Math.round(source.share * 100)}%** of everyone who visited ${name}.`,
    }
  }

  /** The campaign that loses the most money. The demo's ads are all Acme's. */
  const losingAds = (): DemoInsight | null => {
    const project = projects.find(p => p.id === 'proj-acme')
    if (!project) return null
    const { campaigns } = demoCampaigns(date)
    const back = (c: (typeof campaigns)[number]) => c.revenue ?? 0
    const worst = campaigns
      .filter(c => (c.spend ?? 0) > back(c))
      .sort((a, b) => back(a) - (a.spend ?? 0) - (back(b) - (b.spend ?? 0)))[0]
    const best = [...campaigns].sort((a, b) => back(b) / (b.spend || 1) - back(a) / (a.spend || 1))[0]
    if (!worst || !best) return null
    const spend = worst.spend ?? 0
    return {
      id: 'ads',
      projectId: project.id,
      look: 'ads',
      title: `“${worst.name}” ads lose money`,
      detail: `${usd.format(spend)} spent, ${usd.format(back(worst))} back`,
      question: `Should I keep the “${worst.name}” ads?`,
      answer: `I'd pause them. They cost **${usd.format(spend)}** and brought in **${usd.format(back(worst))}**.\n\n“${best.name}” is your best campaign: every $1 there brings back **$${(back(best) / (best.spend || 1)).toFixed(2)}**. Moving the budget there is the safer bet.`,
    }
  }

  /** The error people hit most. Only for now: a past week's errors are old news. */
  const topError = (): DemoInsight | null => {
    if (date.to !== TODAY_ISO) return null
    const worst = projects
      .filter(p => has('sentry', p.id))
      .flatMap(project =>
        (project.id === 'proj-acme'
          ? MOCK_SENTRY_ISSUES_ACME
          : project.id === 'proj-side'
            ? MOCK_SENTRY_ISSUES_SIDE
            : []
        ).map(issue => ({ project, issue })),
      )
      .sort((a, b) => Number(b.issue.count) - Number(a.issue.count))[0]
    if (!worst) return null
    const { project, issue } = worst
    const name = demoProjectLabel(project)
    const times = count.format(Number(issue.count))
    const since = shortDay.format(new Date(issue.firstSeen))
    return {
      id: 'error',
      projectId: project.id,
      look: 'error',
      title: `An error keeps hitting ${name}`,
      detail: `${times} times since ${since}`,
      question: `What's the error on ${name}?`,
      answer: `The same error happened **${times} times** since ${since}, and it's still happening.\n\nSend this to your developer: \`${issue.title}\``,
    }
  }

  const moves = projects
    .map(biggestMove)
    .filter(m => m !== null)
    .sort((a, b) => Math.abs(b.percent) - Math.abs(a.percent))
  const big = moves.filter(m => Math.abs(m.percent) >= NOTABLE_PERCENT)
  const small = moves.filter(m => Math.abs(m.percent) < NOTABLE_PERCENT)
  return [...big, sourceMove(), losingAds(), topError(), ...small]
    .filter(i => i !== null)
    .slice(0, MAX_INSIGHTS)
}
