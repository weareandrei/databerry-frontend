'use client'

import { useState } from 'react'
import { ArrowDown, ArrowUp, Plus, X } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { Pressable } from '@/components/ui/Pressable'
import { cn } from '@/lib/utils'
import { PANEL_SCROLL, PanelButton, PanelCard, PanelFooter } from '../PanelParts'
import { useUnsaved } from '../useUnsaved'
import { EventSelect, FORM_FIELD, FormField } from './formParts'

const HOUR = 60 * 60
const WINDOWS: readonly { label: string; seconds: number }[] = [
  { label: '1 hour', seconds: HOUR },
  { label: '24 hours', seconds: 24 * HOUR },
  { label: '7 days', seconds: 7 * 24 * HOUR },
  { label: '30 days', seconds: 30 * 24 * HOUR },
]
export const DEFAULT_FUNNEL_WINDOW = 7 * 24 * HOUR
export const MIN_FUNNEL_STEPS = 2
const MAX_STEPS = 5

export interface FunnelConfig {
  steps: { eventName: string }[]
  conversionWindowSeconds: number
}

/** Moves or removes a step. */
function StepButton(props: React.ComponentProps<typeof Button>) {
  return (
    <Button
      variant="ghost"
      size="icon"
      pill
      className="text-muted-foreground hover:bg-hover-fill"
      {...props}
    />
  )
}

export function FunnelForm({
  connectionId,
  initial,
  saving,
  onSave,
  onUnsavedChange,
}: {
  connectionId: string
  /** Editing a funnel that's already there: it starts from this and saves over it. */
  initial?: FunnelConfig
  saving: boolean
  onSave: (config: FunnelConfig) => void
  onUnsavedChange: (unsaved: boolean) => void
}) {
  const startSteps = initial?.steps.map(s => s.eventName) ?? ['', '']
  const startSeconds = initial?.conversionWindowSeconds ?? DEFAULT_FUNNEL_WINDOW
  const [steps, setSteps] = useState<readonly string[]>(startSteps)
  const [seconds, setSeconds] = useState(startSeconds)
  const filled = steps.filter(Boolean)
  const changed =
    seconds !== startSeconds || steps.join('\n') !== startSteps.join('\n')
  useUnsaved(initial ? changed : filled.length > 0, onUnsavedChange)

  const move = (from: number, to: number) =>
    setSteps(s => {
      const next = [...s]
      ;[next[from], next[to]] = [next[to]!, next[from]!]
      return next
    })

  return (
    <>
      <div className={cn(PANEL_SCROLL, 'pt-2')}>
        <PanelCard>
          <div className="flex flex-col gap-5">
            <ol className="flex flex-col gap-2">
              {steps.map((step, i) => (
                <li key={i} className="flex items-center gap-2.5">
                  <span className="w-3 shrink-0 text-sm text-muted-foreground tabular-nums">
                    {i + 1}
                  </span>
                  <EventSelect
                    connectionId={connectionId}
                    aria-label={`Step ${i + 1}`}
                    value={step}
                    onChange={name => setSteps(s => s.map((old, at) => (at === i ? name : old)))}
                  />
                  <span className="flex shrink-0">
                    <StepButton
                      onClick={() => move(i, i - 1)}
                      disabled={i === 0}
                      aria-label={`Move step ${i + 1} up`}
                    >
                      <ArrowUp weight="bold" className="size-3" />
                    </StepButton>
                    <StepButton
                      onClick={() => move(i, i + 1)}
                      disabled={i === steps.length - 1}
                      aria-label={`Move step ${i + 1} down`}
                    >
                      <ArrowDown weight="bold" className="size-3" />
                    </StepButton>
                    {steps.length > MIN_FUNNEL_STEPS && (
                      <StepButton
                        onClick={() => setSteps(s => s.filter((_, at) => at !== i))}
                        aria-label={`Remove step ${i + 1}`}
                      >
                        <X weight="bold" className="size-3" />
                      </StepButton>
                    )}
                  </span>
                </li>
              ))}
              {steps.length < MAX_STEPS && (
                <li className="pl-[22px]">
                  <Pressable
                    onClick={() => setSteps(s => [...s, ''])}
                    className="inline-flex items-center gap-1.5 py-1 text-[13px] font-medium text-muted-foreground hover:text-foreground"
                  >
                    <Plus size={11} weight="bold" aria-hidden />
                    Add a step
                  </Pressable>
                </li>
              )}
            </ol>
            <FormField label="Time to finish" hint="How long someone has from the first step to the last.">
              {id => (
                <select
                  id={id}
                  value={seconds}
                  onChange={e => setSeconds(Number(e.target.value))}
                  className={FORM_FIELD}
                >
                  {/* A saved time that isn't one of these still has to show. */}
                  {!WINDOWS.some(w => w.seconds === seconds) && (
                    <option value={seconds}>{Math.round(seconds / HOUR)} hours</option>
                  )}
                  {WINDOWS.map(w => (
                    <option key={w.seconds} value={w.seconds}>
                      {w.label}
                    </option>
                  ))}
                </select>
              )}
            </FormField>
          </div>
        </PanelCard>
      </div>
      <PanelFooter
        note={
          filled.length < MIN_FUNNEL_STEPS
            ? `Pick an event for at least ${MIN_FUNNEL_STEPS} steps.`
            : 'Shows how many people make it to each step.'
        }
      >
        <PanelButton
          disabled={filled.length < MIN_FUNNEL_STEPS || saving || (!!initial && !changed)}
          onClick={() =>
            onSave({
              steps: filled.map(eventName => ({ eventName })),
              conversionWindowSeconds: seconds,
            })
          }
        >
          {initial ? (saving ? 'Saving…' : 'Save') : saving ? 'Adding…' : 'Add view'}
        </PanelButton>
      </PanelFooter>
    </>
  )
}
