'use client'

/**
 * Shared connection-setup forms — extracted from
 * connections panel so the SAME instruction cards + inputs render
 * in every surface that creates connections (the dashboard modal,
 * /onboarding's "Connecting <tool>" sequence, anything future).
 *
 * All components are CONTROLLED — they own no fetch/submit logic.
 * Values + errors come in as props; changes go out via callbacks.
 * The actual flows (validate key, create connection, OAuth URLs)
 * live in `lib/connections/connectionFlows.ts`; hosts of these forms
 * wire the two together however their UI demands (modal header
 * Save/Cancel cluster vs onboarding's bottom Done button).
 *
 * The guide card (`SetupGuide`) exists because session replays showed users connecting correctly
 * but with nothing to show (no events flowing yet), or stumbling on
 * silent failure modes (PostHog personal-vs-project key, wrong
 * region). Each form leads with "what you need" and then walks the
 * key-creation steps — beside the inputs when there's room, above
 * them when there isn't (see `SetupLayout`).
 */

import { useState } from 'react'
import { Check } from '@phosphor-icons/react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Pressable } from '@/components/ui/Pressable'
import { InlineErrorBanner } from '@/app/hub/(components)/modals/(components)/InlineErrorBanner'
import { cn } from '@/lib/utils'
import {
  POSTHOG_HOSTS,
  type PosthogProjectOption,
  type VercelProjectOption,
} from '@/lib/connections/connectionFlows'

// ── Layout primitives ───────────────────────────────────────────────────────
//
// Every setup form is the same two parts: the fields the user fills in,
// and a guide card telling them how to get what goes in those fields. When
// there's room (≥48rem — the dashboard modal) the guide sits right beside
// the fields, top-aligned with the first of them (the host's `leading`
// controls, e.g. the project picker, belong to the fields column so the two
// columns start together). In narrow hosts (phones, onboarding's centred
// column) it stacks above them, since you need the key before you can
// paste it.

export function SetupLayout({
  guide,
  leading,
  children,
}: {
  guide: React.ReactNode
  /** Host controls shown above the fields, inside the fields column. */
  leading?: React.ReactNode
  children: React.ReactNode
}) {
  // One render of each part; order (stacked) and grid placement (side by
  // side) move them: stacked = leading → guide → fields; wide = leading and
  // fields in the left column, the guide spanning both rows on the right.
  return (
    <div className="@container">
      <div className="flex flex-col gap-6 @3xl:grid @3xl:grid-cols-[minmax(0,28rem)_minmax(0,26rem)] @3xl:grid-rows-[auto_1fr] @3xl:items-start @3xl:gap-x-14 @3xl:gap-y-5">
        {leading ? <div className="@3xl:col-start-1 @3xl:row-start-1">{leading}</div> : null}
        <div
          className={cn(
            'order-2 space-y-5 @3xl:order-none @3xl:col-start-1',
            leading && '@3xl:row-start-2',
          )}
        >
          {children}
        </div>
        <aside
          className={cn(
            'order-1 @3xl:order-none @3xl:col-start-2 @3xl:row-start-1',
            leading && '@3xl:row-span-2',
          )}
        >
          {guide}
        </aside>
      </div>
    </div>
  )
}

/** A labelled input (or group of controls) on the fields side. */
export function SetupField({
  label,
  hint,
  children,
}: {
  label: string
  hint?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <div>
      <p className="mb-1.5 text-sm font-semibold text-foreground">{label}</p>
      {children}
      {hint ? <p className="mt-1.5 text-xs text-subtle">{hint}</p> : null}
    </div>
  )
}

/**
 * The side card: what you need before starting (a list you can tick off),
 * then the numbered steps to get the key, then an optional reassurance.
 */
export function SetupGuide({
  prerequisites,
  steps,
  note,
}: {
  prerequisites: React.ReactNode[]
  steps?: React.ReactNode[]
  note?: React.ReactNode
}) {
  return (
    <div className="rounded-2xl border border-stroke bg-surface p-5">
      <p className="text-xs font-semibold text-muted-foreground">Before you start</p>
      <div className="mt-2.5 space-y-1.5">
        {prerequisites.map((item, i) => (
          <PrerequisiteItem key={i}>{item}</PrerequisiteItem>
        ))}
      </div>

      {steps && steps.length > 0 && (
        <>
          <p className="mt-5 text-xs font-semibold text-muted-foreground">How to set it up</p>
          <ol className="mt-2.5 space-y-3.5">
            {steps.map((step, i) => (
              <li key={i} className="flex gap-2.5 text-sm leading-snug text-foreground">
                <span className="mt-px flex size-5 shrink-0 items-center justify-center rounded-full bg-white text-[11px] font-semibold text-muted-foreground shadow-control">
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1">{step}</div>
              </li>
            ))}
          </ol>
        </>
      )}

      {note ? (
        <p className="mt-5 border-t border-stroke pt-4 text-xs leading-relaxed text-muted-foreground">
          {note}
        </p>
      ) : null}
    </div>
  )
}

/**
 * One prerequisite. The circle is a real toggle the user can tick — purely
 * for them ("let me check these off"); it gates nothing and isn't read.
 */
function PrerequisiteItem({ children }: { children: React.ReactNode }) {
  const [checked, setChecked] = useState(false)
  return (
    <Pressable
      press="subtle"
      onClick={() => setChecked(c => !c)}
      aria-pressed={checked}
      className="flex w-full items-start gap-2.5 rounded-lg bg-white px-2.5 py-2 text-left shadow-control hover:bg-hover-fill"
    >
      <span
        className={cn(
          'mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border-2 transition-colors',
          checked ? 'border-primary bg-primary text-white' : 'border-stroke',
        )}
      >
        {checked && <Check size={10} weight="bold" />}
      </span>
      <span className="text-[13px] font-medium leading-snug text-foreground">{children}</span>
    </Pressable>
  )
}

const GuideLink = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <a
    href={href}
    target="_blank"
    rel="noopener noreferrer"
    className="font-semibold underline underline-offset-2 transition-colors hover:text-primary"
  >
    {children}
  </a>
)

const Code = ({ children }: { children: React.ReactNode }) => (
  <code className="rounded bg-white px-1 text-[12px]">{children}</code>
)

// ── PostHog ─────────────────────────────────────────────────────────────────

export function PostHogForm({
  leading,
  apiKey,
  host,
  error,
  onApiKeyChange,
  onHostChange,
}: {
  /** Host controls above the fields (the modal's project picker). */
  leading?: React.ReactNode
  apiKey: string
  host: string
  /**
   * Inline error from the most recent fetch attempt. Stays visible
   * while the user edits the form so they can re-read the hint
   * (typo? wrong region?). Cleared by the parent on the next attempt.
   */
  error: string | null
  onApiKeyChange: (v: string) => void
  onHostChange: (v: string) => void
}) {
  return (
    <SetupLayout
      leading={leading}
      guide={
        <SetupGuide
          prerequisites={[
            'You have a PostHog account with a project set up',
            "You've added PostHog to your code and it's capturing events",
          ]}
          steps={[
            <>
              Open{' '}
              <GuideLink href="https://app.posthog.com/settings/user-api-keys">
                Personal API keys
              </GuideLink>{' '}
              in PostHog and create a key. It starts with <Code>phx_</Code> — not the project key (
              <Code>phc_</Code>).
            </>,
            <>
              Give it <span className="font-semibold">Read</span> access to Project, Query, Event
              definition and Person. Project access can be all projects or just the ones you
              want here — both work.
            </>,
            <>
              Optionally, <span className="font-semibold">Write</span> access to Hog function, so
              your views update live.
            </>,
            'Paste the key here and pick the region from your PostHog URL.',
          ]}
          note="We only add a destination that forwards matching events to your dashboard — your events and other PostHog data are never modified."
        />
      }
    >
      <SetupField label="Personal API key" hint="Starts with phx_">
        <Input
          type="password"
          placeholder="phx_xxxxxxxxxxxxxxxxxxxx"
          value={apiKey}
          onChange={e => onApiKeyChange(e.target.value)}
          autoFocus
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
        />
      </SetupField>

      <SetupField
        label="Region"
        hint={
          <>
            In your PostHog URL — <Code>us.posthog.com</Code> or <Code>eu.posthog.com</Code>.
          </>
        }
      >
        <div className="flex flex-wrap gap-2">
          {POSTHOG_HOSTS.map(h => (
            <Button
              key={h.id}
              type="button"
              variant="outline"
              onClick={() => onHostChange(h.id)}
              className={`h-auto py-2 px-4 text-sm ${
                host === h.id ? 'border-foreground bg-muted' : ''
              }`}
            >
              {h.label}
            </Button>
          ))}
        </div>
      </SetupField>

      <InlineErrorBanner message={error} />
    </SetupLayout>
  )
}

export function PostHogProjectSelectForm({
  projects,
  selectedId,
  onSelect,
  error = null,
}: {
  projects: PosthogProjectOption[]
  selectedId: string
  onSelect: (id: string) => void
  /** Inline error from the most recent connect attempt (the server's
   *  validation message, e.g. PostHog unreachable / key rejected). */
  error?: string | null
}) {
  if (projects.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No projects on this PostHog account. Create one in PostHog and try again.
      </p>
    )
  }
  return (
    <div className="space-y-3">
      <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
        {projects.map(p => (
          <Button
            key={p.id}
            variant="outline"
            onClick={() => onSelect(p.id)}
            className={`w-full justify-start h-auto px-3 py-2.5 text-sm ${
              selectedId === p.id ? 'border-foreground bg-muted' : ''
            }`}
          >
            <div className="flex flex-col items-start gap-0.5 text-left">
              <span className="font-medium">{p.name}</span>
              {p.organization && (
                <span className="text-xs text-muted-foreground">{p.organization}</span>
              )}
            </div>
          </Button>
        ))}
      </div>
      <InlineErrorBanner message={error} />
    </div>
  )
}

// ── Stripe (manual API key) ─────────────────────────────────────────────────

export function StripeManualForm({
  leading,
  name,
  apiKey,
  error,
  onNameChange,
  onApiKeyChange,
}: {
  /** Host controls above the fields (the modal's project picker). */
  leading?: React.ReactNode
  name: string
  apiKey: string
  /** Inline error from the most recent save attempt. */
  error: string | null
  onNameChange: (v: string) => void
  onApiKeyChange: (v: string) => void
}) {
  return (
    <SetupLayout
      leading={leading}
      guide={
        <SetupGuide
          prerequisites={[
            'You have a Stripe account with charges or customers',
            "You're an admin who can create API keys on it",
          ]}
          steps={[
            <>
              Create a{' '}
              <GuideLink href="https://dashboard.stripe.com/apikeys/create">
                Restricted key
              </GuideLink>{' '}
              in Stripe.
            </>,
            <>
              Give it <span className="font-semibold">Read</span> access to Charges, Customers,
              Subscriptions, Products, Invoices and Checkout Sessions. The last two tell which
              product each payment was for.
            </>,
            'Paste it here and give the connection a name.',
          ]}
          note="It's read-only. We never write anything to your Stripe account."
        />
      }
    >
      <SetupField label="Restricted key" hint="Starts with rk_live_">
        <Input
          type="password"
          placeholder="rk_live_xxxxxxxxxxxxxxxxxxxx"
          value={apiKey}
          onChange={e => onApiKeyChange(e.target.value)}
          autoFocus
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
        />
      </SetupField>

      <SetupField label="Name" hint="Helps you tell multiple Stripe accounts apart later.">
        <Input placeholder="Stripe" value={name} onChange={e => onNameChange(e.target.value)} />
      </SetupField>

      <InlineErrorBanner message={error} />
    </SetupLayout>
  )
}

// ── Vercel ──────────────────────────────────────────────────────────────────

export function VercelTokenForm({
  leading,
  token,
  error,
  onTokenChange,
}: {
  /** Host controls above the fields (the modal's project picker). */
  leading?: React.ReactNode
  token: string
  /** Inline error from the most recent fetch attempt. Cleared by
   *  the parent on the next submit so the user sees a fresh state
   *  per try. */
  error: string | null
  onTokenChange: (v: string) => void
}) {
  return (
    <SetupLayout
      leading={leading}
      guide={
        <SetupGuide
          prerequisites={['You have a Vercel account with at least one project']}
          steps={[
            <>
              Create a token at{' '}
              <GuideLink href="https://vercel.com/account/tokens">
                vercel.com/account/tokens
              </GuideLink>
              .
            </>,
            <>
              Make it a <span className="font-semibold">Personal</span> token — not Team or Project
              scope.
            </>,
            "Paste it here, then pick the project you'd like to track.",
          ]}
        />
      }
    >
      <SetupField label="Personal access token">
        <Input
          type="password"
          placeholder="xxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
          value={token}
          onChange={e => onTokenChange(e.target.value)}
          autoFocus
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
        />
      </SetupField>

      <InlineErrorBanner message={error} />
    </SetupLayout>
  )
}

export function VercelProjectSelectForm({
  projects,
  selectedId,
  error,
  onSelect,
}: {
  projects: VercelProjectOption[]
  selectedId: string
  error: string | null
  onSelect: (id: string) => void
}) {
  return (
    <div className="space-y-3">
      <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
        {projects.map(p => (
          <Button
            key={p.id}
            variant="outline"
            onClick={() => onSelect(p.id)}
            className={`w-full justify-start h-auto px-3 py-2.5 text-sm ${
              selectedId === p.id ? 'border-foreground bg-muted' : ''
            }`}
          >
            {p.name}
          </Button>
        ))}
      </div>
      <InlineErrorBanner message={error} />
    </div>
  )
}

// ── Webhook ─────────────────────────────────────────────────────────────────

export function WebhookForm({
  leading,
  name,
  error,
  onNameChange,
}: {
  /** Host controls above the fields (the modal's project picker). */
  leading?: React.ReactNode
  name: string
  /** Inline error from the most recent connect attempt. Webhooks
   *  used to fail silently — bad DB writes / failed key generation
   *  closed the modal with no surface. */
  error: string | null
  onNameChange: (v: string) => void
}) {
  return (
    <SetupLayout
      leading={leading}
      guide={
        <SetupGuide
          prerequisites={[
            'Your own product (or a tool like Zapier) can send an HTTP POST when something happens',
          ]}
          steps={[
            'Name the webhook, e.g. after the product that sends to it, and create it.',
            "You'll get a URL, an API key (shown once) and the code to paste.",
            'Send an event like "new_customer" — it shows up here and on your phone.',
          ]}
        />
      }
    >
      <SetupField label="Name">
        <Input
          placeholder="My Webhook"
          value={name}
          onChange={e => onNameChange(e.target.value)}
          autoFocus
        />
      </SetupField>

      <InlineErrorBanner message={error} />
    </SetupLayout>
  )
}
