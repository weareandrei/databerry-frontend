'use client'

// ── "Which Google Analytics property?" ──────────────────────────────────────
// Back from Google with more than one property. The first is picked from the
// start, so Continue always keeps one and the connection works.

import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { ConnectionIcon } from '@/app/hub/(components)/connections/(components)/ConnectionIcon'
import { ALGORITHM, type GAProperty } from '@/lib/api'
import { OptionGrid, OptionPanel, OptionsLoading, PrimaryCta, SelectableRow, StepHeading } from './OnboardingControls'

export function PropertyStep({ connectionId, onDone }: { connectionId: string; onDone: () => void }) {
  const [properties, setProperties] = useState<GAProperty[] | null>(null)
  const [pickedId, setPickedId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let cancelled = false
    ALGORITHM.getGoogleAnalyticsProperties(connectionId)
      .then(res => {
        if (cancelled) return
        setProperties(res.properties)
        setPickedId(res.properties[0]?.id ?? null)
      })
      .catch(() => {
        if (cancelled) return
        toast.error('Couldn’t load your Google Analytics properties. You can pick one later from Overview.')
        onDone()
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connectionId])

  const save = async () => {
    if (!pickedId) return onDone()
    setSaving(true)
    try {
      await ALGORITHM.saveGoogleAnalyticsProperty(connectionId, pickedId)
      onDone()
    } catch {
      toast.error('Couldn’t save that. Try again.')
      setSaving(false)
    }
  }

  return (
    <div className="flex w-full flex-col items-center text-center">
      <StepHeading
        icon={<ConnectionIcon type="google_analytics" size={32} />}
        title="Which Google Analytics property?"
        note="Your Google account has more than one. Pick the one for this project. You can change it later."
      />

      {properties === null ? (
        <div className="mt-8 w-full max-w-2xl">
          <OptionsLoading rows={2} />
        </div>
      ) : properties.length === 0 ? (
        <p className="mt-8 text-sm text-muted-foreground">This Google account has no properties yet.</p>
      ) : (
        <OptionPanel className="mt-8">
          <OptionGrid>
            {properties.map(p => (
              <SelectableRow
                key={p.id}
                iconType="google_analytics"
                label={p.displayName}
                desc={p.name.replace(/^properties\//, 'ID ')}
                selected={p.id === pickedId}
                onToggle={() => setPickedId(p.id)}
              />
            ))}
          </OptionGrid>
        </OptionPanel>
      )}

      <PrimaryCta
        label={saving ? 'Saving…' : 'Continue'}
        onClick={() => void save()}
        disabled={properties === null || saving}
        className="mt-10"
      />
    </div>
  )
}
