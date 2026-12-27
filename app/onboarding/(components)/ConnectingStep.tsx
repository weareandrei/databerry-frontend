'use client'

// ── "Connecting <tool>" step ────────────────────────────────────────────────

import { ConnectionIcon } from '@/app/hub/(components)/connections/(components)/ConnectionIcon'
import {
  PostHogForm,
  PostHogProjectSelectForm,
  StripeManualForm,
} from '@/components/connections/ConnectionForms'
import type {
  OAuthConnectionType,
  PosthogProjectOption,
} from '@/lib/connections/connectionFlows'
import { TOOLS, TOOL_LABELS } from '../constants'
import { BackButton, PrimaryCta, SkipLink, StepHeading, ToolParts } from './OnboardingControls'

/** Tools that open their own sign-in rather than a form. */
const OAUTH_TOOLS: readonly string[] = ['google_analytics', 'calendly', 'sentry']

/**
 * One tool in the connect sequence: "Back", brand icon +
 * "Connecting <Tool>" heading, position counter, the per-tool form
 * (PostHog key → project picker, Stripe key, or an OAuth hand-off),
 * and a per-tool skip escape hatch (a stuck user — key they can't
 * find, account they don't own — must never be trapped).
 *
 * Form state + submit handlers live in the page (the orchestrator);
 * this component is presentational, grouping its inputs by tool.
 */
export function ConnectingStep({
  tool,
  position,
  total,
  busy,
  onBack,
  onSkipTool,
  posthog,
  stripe,
  onOAuthConnect,
}: {
  tool: string
  position: number
  total: number
  busy: boolean
  onBack: () => void
  onSkipTool: () => void
  posthog: {
    projects: PosthogProjectOption[] | null
    selectedId: string
    onSelect: (id: string) => void
    apiKey: string
    host: string
    error: string | null
    onApiKeyChange: (value: string) => void
    onHostChange: (value: string) => void
    onDone: () => void
  }
  stripe: {
    name: string
    apiKey: string
    error: string | null
    onNameChange: (value: string) => void
    onApiKeyChange: (value: string) => void
    onDone: () => void
  }
  onOAuthConnect: (type: OAuthConnectionType) => void
}) {
  const parts = TOOLS.find(t => t.type === tool)?.parts
  return (
    <div className="flex flex-col items-center text-center w-full">
      <BackButton onClick={onBack} disabled={busy} />

      <StepHeading
        icon={<ConnectionIcon type={tool} size={32} />}
        title={`Connect ${TOOL_LABELS[tool] ?? tool}`}
      />
      {parts && <ToolParts parts={parts} className="mt-6 justify-center" />}
      {total > 1 && (
        <p className="mt-3 text-xs text-muted-foreground">
          {position} of {total}
        </p>
      )}

      {/* `text-left` undoes the wrapper's `text-center` for the form
          content — per the design, ONLY the heading + bottom CTA are
          centered; the prerequisites card, steps and inputs read as a
          left-aligned column (centered as a block via items-center). */}
      <div className="mt-5 w-full flex flex-col items-center text-left">
        {tool === 'posthog' &&
          (posthog.projects ? (
            <div className="w-full max-w-md text-left">
              <p className="mb-2 text-sm font-semibold text-foreground">
                Which PostHog project is this?
              </p>
              <PostHogProjectSelectForm
                projects={posthog.projects}
                selectedId={posthog.selectedId}
                onSelect={posthog.onSelect}
                error={posthog.error}
              />
            </div>
          ) : (
            <PostHogForm
              apiKey={posthog.apiKey}
              host={posthog.host}
              error={posthog.error}
              onApiKeyChange={posthog.onApiKeyChange}
              onHostChange={posthog.onHostChange}
            />
          ))}

        {tool === 'stripe' && (
          <StripeManualForm
            name={stripe.name}
            apiKey={stripe.apiKey}
            error={stripe.error}
            onNameChange={stripe.onNameChange}
            onApiKeyChange={stripe.onApiKeyChange}
          />
        )}

        {OAUTH_TOOLS.includes(tool) && (
          <p className="max-w-sm text-center text-sm leading-relaxed text-balance text-muted-foreground">
            You&apos;ll sign in to {tool === 'google_analytics' ? 'Google' : TOOL_LABELS[tool]} to let
            Databerry read your numbers, then come right back here. It can only read, never change
            anything.
          </p>
        )}

        {/* Done / Connect CTA per tool */}
        {tool === 'posthog' && (
          <PrimaryCta
            label={
              busy
                ? 'Working…'
                : posthog.projects
                  ? 'Done'
                  : 'Continue'
            }
            onClick={posthog.onDone}
            disabled={
              busy ||
              (posthog.projects ? !posthog.selectedId : !posthog.apiKey.trim())
            }
            className="mt-4"
          />
        )}
        {tool === 'stripe' && (
          <PrimaryCta
            label={busy ? 'Working…' : 'Done'}
            onClick={stripe.onDone}
            disabled={busy || !stripe.apiKey.trim()}
            className="mt-4"
          />
        )}
        {OAUTH_TOOLS.includes(tool) && (
          <PrimaryCta
            label={busy ? 'Opening…' : `Continue to ${TOOL_LABELS[tool]}`}
            onClick={() => onOAuthConnect(tool as OAuthConnectionType)}
            disabled={busy}
            className="mt-4"
          />
        )}
      </div>

      <SkipLink label="Skip this tool" onClick={onSkipTool} disabled={busy} />
    </div>
  )
}
