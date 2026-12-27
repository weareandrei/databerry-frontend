'use client'

/**
 * Add or edit a decision: the day it took effect, a short title (what
 * shows on the graph), and an optional note for the details.
 */

import { useEffect, useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/Dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { Decision, DecisionInput } from '@/lib/api'
import { localToday } from './decisionMarkers'

const TITLE_MAX = 120
const NOTE_MAX = 1000

export function DecisionFormDialog({
  open,
  onOpenChange,
  decision,
  onSubmit,
  defaultDate,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Editing this one; omit to add a new decision. */
  decision?: Decision | null
  onSubmit: (input: DecisionInput) => Promise<void>
  /** Date for a new decision; today when omitted (the demo passes its own "today"). */
  defaultDate?: string
}) {
  const [happenedOn, setHappenedOn] = useState(localToday())
  const [title, setTitle] = useState('')
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setHappenedOn(decision?.happenedOn ?? defaultDate ?? localToday())
    setTitle(decision?.title ?? '')
    setNote(decision?.note ?? '')
    setError(null)
  }, [open, decision, defaultDate])

  const canSave = title.trim().length > 0 && /^\d{4}-\d{2}-\d{2}$/.test(happenedOn) && !saving

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!canSave) return
    setSaving(true)
    setError(null)
    try {
      await onSubmit({ happenedOn, title: title.trim(), note: note.trim() || null })
      onOpenChange(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Couldn’t save. Try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-base font-medium">
            {decision ? 'Edit decision' : 'Mark a decision'}
          </DialogTitle>
          {!decision && (
            <DialogDescription>
              Pin a change you made to the graph, then see what happened after it.
            </DialogDescription>
          )}
        </DialogHeader>

        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="decision-title" className="block text-sm font-medium">
              What did you change?
            </label>
            <Input
              id="decision-title"
              autoFocus
              value={title}
              maxLength={TITLE_MAX}
              onChange={e => setTitle(e.target.value)}
              placeholder="Switched from Google Ads to Facebook Ads"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="decision-date" className="block text-sm font-medium">
              When did it start?
            </label>
            <Input
              id="decision-date"
              type="date"
              value={happenedOn}
              onChange={e => setHappenedOn(e.target.value)}
              className="w-auto"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="decision-note" className="block text-sm font-medium">
              Details <span className="text-xs font-normal text-muted-foreground">(optional)</span>
            </label>
            <textarea
              id="decision-note"
              value={note}
              maxLength={NOTE_MAX}
              rows={3}
              onChange={e => setNote(e.target.value)}
              placeholder="Budget, audience, what you expect to happen…"
              className="w-full resize-none rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            />
            <p className="text-xs text-subtle">The AI reads this too when it looks at what changed.</p>
          </div>

          {error && <p className="text-xs text-red-700">{error}</p>}

          <DialogFooter>
            <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={!canSave}>
              {saving ? 'Saving…' : decision ? 'Save' : 'Add to graph'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
