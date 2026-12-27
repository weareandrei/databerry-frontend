'use client'

// ── Step 1: Welcome ─────────────────────────────────────────────────────────

import Image from 'next/image'
import { DATABERRY_LOGO_PATH } from '@/constants/brand'
import { PrimaryCta, SkipLink, StepHeading } from './OnboardingControls'

export function WelcomeStep({
  onStart,
  onSkip,
  submitting,
}: {
  onStart: () => void
  onSkip: () => void
  submitting: boolean
}) {
  return (
    <div className="flex flex-col items-center text-center">
      <Image src={DATABERRY_LOGO_PATH} alt="" width={56} height={56} className="mb-6 rounded-2xl" />
      <StepHeading
        title="Welcome to Databerry"
        note="Make your first project and connect the tools you use. It takes a few minutes."
      />
      <PrimaryCta label="Start" onClick={onStart} disabled={submitting} className="mt-10" />
      <SkipLink label="Skip for now" onClick={onSkip} disabled={submitting} />
    </div>
  )
}
