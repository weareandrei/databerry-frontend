'use client'

// ── Step 3: Connect your tools ──────────────────────────────────────────────

import { TOOLS } from '../constants'
import { OptionGrid, OptionPanel, PrimaryCta, SelectableRow, SkipLink, StepHeading } from './OnboardingControls'

export function ToolsStep({
  selectedTools,
  onToggleTool,
  busy,
  submitting,
  onContinue,
  onSkip,
}: {
  selectedTools: Set<string>
  onToggleTool: (type: string) => void
  busy: boolean
  submitting: boolean
  onContinue: () => void
  onSkip: () => void
}) {
  return (
    <div className="flex w-full flex-col items-center text-center">
      <StepHeading
        title="Connect the tools you use"
        note="Pick them here, then connect each one in turn. You can add more later."
      />

      <OptionPanel className="mt-8">
        <OptionGrid>
          {/* Tools with parts (Google) last: their rows are taller. */}
          {[...TOOLS].sort((a, b) => Number(!!a.parts) - Number(!!b.parts)).map(tool => (
            <SelectableRow
              key={tool.type}
              iconType={tool.type}
              label={tool.label}
              desc={tool.gives}
              parts={tool.parts}
              selected={selectedTools.has(tool.type)}
              onToggle={() => onToggleTool(tool.type)}
            />
          ))}
        </OptionGrid>
      </OptionPanel>

      <PrimaryCta
        label={busy ? 'Setting up…' : 'Continue'}
        onClick={onContinue}
        disabled={submitting || busy}
        className="mt-10"
      />
      <SkipLink label="Skip for now" onClick={onSkip} disabled={submitting} />
    </div>
  )
}
