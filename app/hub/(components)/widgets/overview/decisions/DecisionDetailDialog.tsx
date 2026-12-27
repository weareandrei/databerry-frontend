'use client'

/**
 * A decision on the graph: what it was, and what happened after it —
 * visitors / revenue / conversions in the days since vs the same number
 * of days before, where the traffic moved, and the AI's read.
 *
 * Opened from a flag on the graph. A flag can hold a few decisions made
 * close together; then this lists them first.
 */

import { useEffect, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import { ArrowsClockwise, Sparkle } from '@phosphor-icons/react'
import { Dialog, DialogContent, DialogFooter, DialogTitle } from '@/components/ui/Dialog'
import { Button } from '@/components/ui/button'
import { Pressable } from '@/components/ui/Pressable'
import { TextBackButton } from '../../../layout/TextBackButton'
import { useRelativeAgo } from '@/hooks/useRelativeAgo'
import type { Decision, DecisionAnalysis } from '@/lib/api'
import { cn } from '@/lib/utils'
import { formatDecisionDate, formatShortDate } from './decisionMarkers'

const METRIC_LABEL: Record<DecisionAnalysis['changes'][number]['metric'], string> = {
  visitors: 'Visitors',
  revenue: 'Revenue',
  conversions: 'Conversions',
}

const MARKDOWN = {
  p: ({ children }: { children?: React.ReactNode }) => <p className="leading-relaxed">{children}</p>,
  ul: ({ children }: { children?: React.ReactNode }) => (
    <ul className="my-2 list-disc space-y-1 pl-5">{children}</ul>
  ),
  li: ({ children }: { children?: React.ReactNode }) => <li className="leading-relaxed">{children}</li>,
  strong: ({ children }: { children?: React.ReactNode }) => (
    <strong className="font-semibold text-foreground">{children}</strong>
  ),
}

export function DecisionDetailDialog({
  decisions,
  onClose,
  onEdit,
  onDelete,
  onAnalyze,
  readOnly = false,
}: {
  /** The decisions behind the clicked flag; empty = closed. */
  decisions: Decision[]
  onClose: () => void
  onEdit?: (d: Decision) => void
  onDelete?: (d: Decision) => Promise<void>
  onAnalyze?: (d: Decision) => Promise<void>
  /** Demo: no editing, no new analyses. */
  readOnly?: boolean
}) {
  const open = decisions.length > 0
  const [selectedId, setSelectedId] = useState<string | null>(null)
  // Keyed on the ids, not the array: an edit or a fresh analysis must not
  // send the user back to the list.
  const idsKey = decisions.map(d => d.id).join(',')
  useEffect(() => {
    const ids = idsKey ? idsKey.split(',') : []
    setSelectedId(ids.length === 1 ? ids[0] : null)
  }, [idsKey])

  const selected = decisions.find(d => d.id === selectedId) ?? null

  return (
    <Dialog open={open} onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-lg">
        {selected ? (
          <DecisionView
            decision={selected}
            onBack={decisions.length > 1 ? () => setSelectedId(null) : undefined}
            onEdit={onEdit}
            onDelete={onDelete}
            onAnalyze={onAnalyze}
            readOnly={readOnly}
          />
        ) : (
          <>
            <DialogTitle className="text-base font-medium">
              {decisions.length} decisions around this time
            </DialogTitle>
            <ul className="-mx-2">
              {decisions.map(d => (
                <li key={d.id}>
                  <Pressable
                    press="subtle"
                    onClick={() => setSelectedId(d.id)}
                    className="flex w-full items-baseline gap-3 rounded-lg px-2 py-2 text-left hover:bg-surface"
                  >
                    <span className="w-24 shrink-0 text-xs text-subtle">{formatDecisionDate(d.happenedOn)}</span>
                    <span className="min-w-0 flex-1 truncate font-medium text-foreground">{d.title}</span>
                  </Pressable>
                </li>
              ))}
            </ul>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

function DecisionView({
  decision,
  onBack,
  onEdit,
  onDelete,
  onAnalyze,
  readOnly,
}: {
  decision: Decision
  onBack?: () => void
  onEdit?: (d: Decision) => void
  onDelete?: (d: Decision) => Promise<void>
  onAnalyze?: (d: Decision) => Promise<void>
  readOnly: boolean
}) {
  const [analyzing, setAnalyzing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  useEffect(() => {
    setConfirmDelete(false)
    setError(null)
  }, [decision.id])

  const analyze = async () => {
    if (!onAnalyze) return
    setAnalyzing(true)
    setError(null)
    try {
      await onAnalyze(decision)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Couldn’t compare. Try again in a moment.')
    } finally {
      setAnalyzing(false)
    }
  }

  const a = decision.analysis

  return (
    <>
      <div className="space-y-1 pr-8">
        {onBack && (
          <TextBackButton onClick={onBack} className="mb-1">
            All decisions
          </TextBackButton>
        )}
        <p className="text-xs text-subtle">{formatDecisionDate(decision.happenedOn)}</p>
        <DialogTitle className="text-lg font-semibold leading-snug tracking-tight">{decision.title}</DialogTitle>
        {decision.note && <p className="whitespace-pre-line text-sm text-muted-foreground">{decision.note}</p>}
      </div>

      <section className="space-y-3 border-t border-stroke pt-4">
        <h3 className="text-sm font-semibold text-foreground">What happened after</h3>

        {!a ? (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Compare the days since this decision with the same number of days before it — visitors,
              revenue and where people came from — with a short AI read of what it means.
            </p>
            {!readOnly && (
              <Button size="sm" onClick={analyze} disabled={analyzing}>
                <Sparkle weight="fill" />
                {analyzing ? 'Comparing…' : 'Compare before and after'}
              </Button>
            )}
          </div>
        ) : a.status === 'too_early' ? (
          <TooEarly days={a.days} />
        ) : (
          <AnalysisView analysis={a} />
        )}

        {error && <p className="text-xs text-red-700">{error}</p>}
      </section>

      {!readOnly && (
        <DialogFooter className="sm:justify-between">
          <div className="flex gap-2">
            {onDelete &&
              (confirmDelete ? (
                <Button variant="destructive" size="sm" onClick={() => void onDelete(decision)}>
                  Delete for good
                </Button>
              ) : (
                <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(true)}>
                  Delete
                </Button>
              ))}
          </div>
          <div className="flex gap-2">
            {a && (
              <Button variant="outline" size="sm" onClick={analyze} disabled={analyzing}>
                <ArrowsClockwise className={cn(analyzing && 'animate-spin')} />
                {analyzing ? 'Comparing…' : 'Refresh'}
              </Button>
            )}
            {onEdit && (
              <Button variant="outline" size="sm" onClick={() => onEdit(decision)}>
                Edit
              </Button>
            )}
          </div>
        </DialogFooter>
      )}
    </>
  )
}

function TooEarly({ days }: { days: number }) {
  const left = Math.max(1, 3 - days)
  return (
    <p className="rounded-lg bg-surface px-3 py-2.5 text-sm text-muted-foreground">
      Too early to tell. Check back in {left} {left === 1 ? 'day' : 'days'} — we compare at least 3 full days
      after a decision.
    </p>
  )
}

function AnalysisView({ analysis: a }: { analysis: DecisionAnalysis }) {
  const ago = useRelativeAgo(a.generatedAt)
  return (
    <div className="space-y-4">
      {a.before && a.after && (
        <p className="text-xs text-subtle">
          {a.days} days after ({formatShortDate(a.after.from)} – {formatShortDate(a.after.to)}) vs the {a.days}{' '}
          days before ({formatShortDate(a.before.from)} – {formatShortDate(a.before.to)})
        </p>
      )}

      {a.changes.length > 0 ? (
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {a.changes.map(c => (
            <div key={c.metric} className="rounded-lg border border-stroke px-3 py-2">
              <dt className="text-xs text-subtle">{METRIC_LABEL[c.metric]}</dt>
              <dd className="mt-0.5 flex items-baseline gap-1.5">
                <span className="font-heading text-lg font-semibold tabular-nums text-foreground">
                  {formatValue(c.metric, c.after)}
                </span>
                <Change pct={c.changePct} />
              </dd>
              <dd className="text-xs tabular-nums text-subtle">was {formatValue(c.metric, c.before)}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="text-sm text-muted-foreground">
          No numbers to compare yet. Connect an analytics tool or Stripe to this project.
        </p>
      )}

      {a.summary && (
        <div className="rounded-lg bg-surface px-3.5 py-3 text-sm text-foreground">
          <p className="mb-1.5 inline-flex items-center gap-1 text-xs font-medium text-subtle">
            <Sparkle size={12} weight="fill" className="text-primary" /> AI read
          </p>
          <ReactMarkdown components={MARKDOWN}>{a.summary}</ReactMarkdown>
        </div>
      )}

      {a.sourceShifts.length > 0 && (
        <div>
          <p className="mb-1 text-xs font-medium text-subtle">Where visitors came from</p>
          <ul className="divide-y divide-stroke text-sm">
            {a.sourceShifts.map(s => (
              <li key={s.source} className="flex items-baseline gap-3 py-1.5">
                <span className="min-w-0 flex-1 truncate text-foreground">{s.label}</span>
                <span className="tabular-nums text-subtle">
                  {s.before.toLocaleString()} → {s.after.toLocaleString()}
                </span>
                <span
                  className={cn(
                    'w-14 text-right font-medium tabular-nums',
                    s.change > 0 ? 'text-emerald-700' : 'text-red-700',
                  )}
                >
                  {s.change > 0 ? '+' : ''}
                  {s.change.toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {a.overlapping.length > 0 && (
        <p className="text-xs text-muted-foreground">
          Also changed in this period:{' '}
          {a.overlapping.map((o, i) => (
            <span key={`${o.happenedOn}-${o.title}`}>
              {i > 0 && ', '}
              <span className="font-medium text-foreground">{o.title}</span> ({formatShortDate(o.happenedOn)})
            </span>
          ))}
          . It may explain part of the change.
        </p>
      )}

      {ago && <p className="text-xs text-subtle">Compared {ago}</p>}
    </div>
  )
}

function Change({ pct }: { pct: number | null }) {
  if (pct == null) return <span className="text-xs font-medium text-emerald-700">new</span>
  if (pct === 0) return <span className="text-xs font-medium text-subtle">same</span>
  return (
    <span className={cn('text-xs font-semibold tabular-nums', pct > 0 ? 'text-emerald-700' : 'text-red-700')}>
      {pct > 0 ? '+' : ''}
      {pct}%
    </span>
  )
}

function formatValue(metric: DecisionAnalysis['changes'][number]['metric'], v: number): string {
  if (metric === 'revenue') {
    return `$${v.toLocaleString('en-US', { maximumFractionDigits: v >= 1000 ? 0 : 2 })}`
  }
  return Math.round(v).toLocaleString()
}
