'use client'

/**
 * "Help us improve" feature-suggestion surface — used on the mobile
 * home page (`<MobileHomeBody>` renders `<HelpImproveCard>` directly).
 *
 * Two pieces:
 *   - `HelpImproveCard` — the presentational promo card (brand-coloured chip
 *     → heading → blurb → brand "Suggest feature" CTA). Caller wires
 *     `onSuggest` to open the dialog.
 *   - `SuggestFeatureDialog` — the modal: textarea → POST
 *     `/suggestions` (mails the founder via Resend). Owns its own
 *     text + in-flight state; parent controls open/close only.
 */

import { useState } from 'react'
import { ChatCircleDots } from '@phosphor-icons/react'
import { toast } from 'sonner'
import {
  CenterDialog,
  CenterDialogContent,
  CenterDialogTitle,
  CenterDialogDescription,
  CenterDialogHeader,
} from '@/components/ui/Dialog/CenterDialog'
import { ALGORITHM } from '@/lib/api'
import { Button } from '@/components/ui/button'

export function HelpImproveCard({ onSuggest }: { onSuggest: () => void }) {
  return (
    <div className="rounded-xl border border-stroke bg-white p-4 flex flex-col items-center text-center">
      {/* Brand-coloured chip — the visual the rail button mirrors. */}
      <div className="w-11 h-11 rounded-full bg-primary flex items-center justify-center mb-3">
        <ChatCircleDots size={22} weight="fill" className="text-white" />
      </div>
      <h3 className="text-base font-bold text-foreground mb-1">Help us improve</h3>
      <p className="text-xs text-muted-foreground leading-relaxed mb-4">
        Tell us the feature you need. We will add it to our todo list!
      </p>
      <Button size="lg" onClick={onSuggest} className="h-10 w-full font-semibold">
        Suggest feature
      </Button>
    </div>
  )
}

export function SuggestFeatureDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const [text, setText] = useState('')
  const [submitting, setSubmitting] = useState(false)

  /**
   * Trim, refuse empty payloads client-side (friendlier than a 400
   * round-trip), POST, toast the outcome. On success: clear + close
   * so the next open is a clean form. On error: keep it open so the
   * user doesn't lose their typing.
   */
  const submit = async () => {
    const trimmed = text.trim()
    if (trimmed.length === 0 || submitting) return
    setSubmitting(true)
    try {
      await ALGORITHM.submitSuggestion(trimmed)
      toast.success('Thanks for feedback!')
      setText('')
      onOpenChange(false)
    } catch (err) {
      toast.error(
        err instanceof Error
          ? `Couldn't send suggestion — ${err.message}`
          : "Couldn't send suggestion",
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <CenterDialog
      open={open}
      onOpenChange={next => {
        // Block close while a submit is in-flight — losing the
        // textarea content mid-network would be confusing.
        if (!next && submitting) return
        onOpenChange(next)
      }}
    >
      <CenterDialogContent className="sm:max-w-md">
        <CenterDialogHeader>
          <CenterDialogTitle className="text-base md:text-lg font-semibold tracking-tight">
            Suggest a feature
          </CenterDialogTitle>
          <CenterDialogDescription className="text-sm leading-relaxed">
            What would make Databerry better for you? Let us know and we&apos;ll
            build it!
          </CenterDialogDescription>
        </CenterDialogHeader>

        <textarea
          value={text}
          onChange={e => setText(e.target.value)}
          placeholder="e.g. Add a Notion connection so I can pull database rows alongside Stripe revenue."
          rows={5}
          maxLength={5000}
          disabled={submitting}
          className="w-full text-sm border border-stroke rounded-md px-3 py-2.5 bg-white outline-none focus:ring-1 focus:ring-primary/30 focus:border-primary/40 resize-none placeholder:text-subtle disabled:opacity-60"
          autoFocus
        />

        <div className="flex items-center justify-end gap-2">
          <Button
            variant="ghost"
            size="lg"
            pill
            onClick={() => onOpenChange(false)}
            disabled={submitting}
            className="text-xs text-subtle"
          >
            Cancel
          </Button>
          <Button
            size="lg"
            pill
            onClick={submit}
            disabled={submitting || text.trim().length === 0}
            className="px-4 text-xs"
          >
            {submitting ? 'Sending…' : 'Send suggestion'}
          </Button>
        </div>
      </CenterDialogContent>
    </CenterDialog>
  )
}
