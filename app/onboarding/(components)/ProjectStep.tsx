'use client'

// ── Step 2: Name your project ───────────────────────────────────────────────

import { FIELD, PrimaryCta, SkipLink, StepHeading } from './OnboardingControls'

export function ProjectStep({
  name,
  websiteUrl,
  onNameChange,
  onWebsiteUrlChange,
  busy,
  submitting,
  onContinue,
  onSkip,
}: {
  name: string
  websiteUrl: string
  onNameChange: (v: string) => void
  onWebsiteUrlChange: (v: string) => void
  busy: boolean
  submitting: boolean
  onContinue: () => void
  onSkip: () => void
}) {
  const canContinue = name.trim().length > 0
  const disabled = busy || submitting

  return (
    <form
      className="flex w-full flex-col items-center text-center"
      onSubmit={e => {
        e.preventDefault()
        if (canContinue && !disabled) onContinue()
      }}
    >
      <StepHeading
        title="Name your project"
        note="Start with one. You can add more projects later, and rename this one any time."
      />

      <div className="mt-8 flex w-full max-w-sm flex-col gap-4 text-left">
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-foreground">Project name</span>
          <input
            className={FIELD}
            placeholder="My SaaS"
            value={name}
            onChange={e => onNameChange(e.target.value)}
            disabled={disabled}
            autoFocus
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-foreground">
            Website <span className="font-normal text-muted-foreground">(optional)</span>
          </span>
          <input
            className={FIELD}
            placeholder="databerry.app"
            inputMode="url"
            value={websiteUrl}
            onChange={e => onWebsiteUrlChange(e.target.value)}
            disabled={disabled}
          />
        </label>
      </div>

      <PrimaryCta
        label={busy ? 'Setting up…' : 'Continue'}
        // Submits the form, so Enter in either field continues too.
        disabled={!canContinue || disabled}
        className="mt-10"
      />
      <SkipLink label="Skip for now" onClick={onSkip} disabled={disabled} />
    </form>
  )
}
