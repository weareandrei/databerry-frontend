'use client'

/**
 * The one notice every overview surface shows when its data can't be
 * counted — the project overview chart, its Sources / Countries / Pages
 * panels, the home mini cards and the People table. One component and one
 * set of wording rules, so two panels on the same page never disagree
 * ("not connected" next to "not linked").
 *
 * Variants:
 *   - `overlay`: veils whatever sits behind it (a chart, placeholder rows)
 *     and floats the notice in the middle. The parent must be `relative`.
 *   - `caption`: the same veil with a quiet one-line caption and no button —
 *     for a panel next to a chart that already carries the action.
 *   - `plain`: the notice row alone, centred, for an empty section that is
 *     already a card (no card inside a card).
 */
import { useRouter } from 'next/navigation'
import {
  ArrowsClockwise,
  Pause,
  Plugs,
  UsersThree,
  Warning,
  type Icon as PhosphorIcon,
} from '@phosphor-icons/react'
import { pausedLine } from '@/app/hub/(components)/billing/billingCopy'
import { useDashboardOptional } from '@/contexts/DashboardContext'
import { useAccount } from '@/hooks/useAccount'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  providerIssueCopy,
  useProviderIssueAction,
  type OverviewProviderIssueInfo,
} from './OverviewProviderIssue'

export interface AnalyticsNoticeContent {
  /**
   * `paused`: the account's data is paused (no subscription or trial).
   * Callers don't pick it — a `problem` notice turns into it on its own
   * while data is paused, since that's why the request failed.
   */
  tone: 'setup' | 'problem' | 'paused'
  /** Overrides the tone's default icon. */
  icon?: PhosphorIcon
  title: string
  detail: string
  action: { label: string; busy: boolean; run: () => void } | null
}

/**
 * What to say when no traffic tool serves this project. If the user
 * already has Google Analytics or PostHog connected, the fix is only to
 * link it here — "connect" would read as if their connection were broken.
 * (Optional context: the landing demo renders these widgets without a
 * dashboard provider.)
 */
export function useNoAnalyticsNotice(onOpenPicker: () => void): AnalyticsNoticeContent {
  const dashboard = useDashboardOptional()
  const hasAnalytics =
    dashboard?.connections.connections.some(
      c => c.type === 'google_analytics' || c.type === 'posthog',
    ) ?? false

  return hasAnalytics
    ? {
        tone: 'setup',
        title: 'Analytics not linked',
        detail: 'Link Google Analytics or PostHog to count this project’s visitors.',
        action: { label: 'Link analytics', busy: false, run: onOpenPicker },
      }
    : {
        tone: 'setup',
        title: 'No analytics connected',
        detail: 'Connect Google Analytics or PostHog to count this project’s visitors.',
        action: { label: 'Connect analytics', busy: false, run: onOpenPicker },
      }
}

const PEOPLE_SOURCE_TYPES: readonly string[] = ['posthog', 'stripe', 'stripe_manual']

/**
 * Whether this project has its own PostHog or Stripe connection — where
 * people and their activity come from. Outside the dashboard (no
 * connection list) it assumes one exists.
 */
export function useHasPeopleSource(projectId: string): boolean {
  const dashboard = useDashboardOptional()
  return (
    dashboard == null ||
    dashboard.connections.connections.some(
      c => PEOPLE_SOURCE_TYPES.includes(c.type) && c.projectId === projectId,
    )
  )
}

/**
 * The People table / Users tile with nobody in it. People only come from
 * this project's own PostHog and Stripe connections (Common ones don't
 * count — the backend's `PURPOSE_INCLUDES_COMMON.people`), so without one
 * a "Sync people" button would pull nothing: point at connections instead.
 */
export function usePeopleEmptyNotice(
  projectId: string,
  sync: () => void,
  syncing: boolean,
): AnalyticsNoticeContent {
  const router = useRouter()
  const hasSource = useHasPeopleSource(projectId)

  return hasSource
    ? {
        tone: 'setup',
        icon: UsersThree,
        title: 'No people yet',
        detail: 'Pull users from this project’s PostHog and Stripe.',
        action: { label: syncing ? 'Syncing…' : 'Sync people', busy: syncing, run: sync },
      }
    : {
        tone: 'setup',
        title: 'No people sources linked',
        detail: 'Link PostHog or Stripe to this project to see your users.',
        action: {
          label: 'Open connections',
          busy: false,
          run: () => router.push(`/hub/project/${projectId}/connections`),
        },
      }
}

/** What to say when the linked tool is connected but failing. */
export function useIssueNotice(
  issue: OverviewProviderIssueInfo | null,
  onRetry: () => void,
): AnalyticsNoticeContent | null {
  const action = useProviderIssueAction(issue, onRetry)
  if (!issue) return null
  const copy = providerIssueCopy(issue)
  return {
    tone: 'problem',
    title: copy.title,
    detail: copy.description,
    action: action ? { label: action.label, busy: action.busy, run: action.run } : null,
  }
}

type Variant = 'overlay' | 'caption' | 'plain'

/** Strong ease-out: instant response, soft landing. */
const ENTER =
  'transition-[opacity,scale] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] starting:opacity-0 starting:scale-[0.97] motion-reduce:starting:scale-100'

export function AnalyticsNotice({
  content,
  variant = 'overlay',
  compact = false,
  className,
}: {
  content: AnalyticsNoticeContent
  variant?: Variant
  /** Title only — for small cards where the button already says it all. */
  compact?: boolean
  className?: string
}) {
  const { dataAccess } = useAccount()
  // A failed load while data is paused is the pause (402), not a fault:
  // say so calmly. The page's paused notice carries the way to fix it.
  if (content.tone === 'problem' && !dataAccess.active) {
    content = { tone: 'paused', title: 'Data paused', detail: pausedLine(dataAccess), action: null }
  }
  const Icon =
    content.icon ??
    (content.tone === 'problem' ? Warning : content.tone === 'paused' ? Pause : Plugs)

  if (variant === 'caption') {
    return (
      <Veil className={className}>
        <p className={cn('flex items-center gap-2 text-xs text-muted-foreground', ENTER)}>
          <Icon
            size={14}
            weight="bold"
            className={content.tone === 'problem' ? 'text-amber-600' : undefined}
          />
          {content.title}
        </p>
      </Veil>
    )
  }

  // Icon · text · button in one row when there's room; in a narrow panel
  // the button drops under the text instead of squeezing it to a word
  // per line. Sized by its own width (container query), not the viewport.
  const row = (
    <div className={cn('@container w-full max-w-[460px]', ENTER)}>
      <div
        className={cn(
          'grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-2.5 @sm:grid-cols-[auto_minmax(0,1fr)_auto]',
          variant === 'overlay' &&
            'rounded-2xl border border-stroke bg-white p-3 shadow-[0_12px_32px_-10px_rgba(27,27,27,0.2),0_2px_6px_-2px_rgba(27,27,27,0.06)]',
        )}
      >
        <span
          className={cn(
            'flex size-9 shrink-0 items-center justify-center self-start rounded-xl @sm:self-center',
            content.tone === 'problem'
              ? 'bg-amber-50 text-amber-600'
              : 'bg-surface text-foreground',
          )}
        >
          <Icon size={16} weight="bold" />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-medium leading-snug text-foreground text-balance">
            {content.title}
          </p>
          {!compact && (
            <p className="mt-0.5 text-xs leading-snug text-muted-foreground text-pretty">
              {content.detail}
            </p>
          )}
        </div>
        {content.action && (
          <div className="col-start-2 @sm:col-start-auto">
            <NoticeButton action={content.action} />
          </div>
        )}
      </div>
    </div>
  )

  if (variant === 'plain') {
    // `grow`: cards stretch to match their neighbours, so take the whole
    // body and sit in its middle instead of under its top edge.
    return (
      <div className={cn('flex grow items-center justify-center px-4 py-10', className)}>{row}</div>
    )
  }
  return <Veil className={className}>{row}</Veil>
}

/**
 * Washes out what's behind (lightly blurred, so a chart's grid stops
 * competing) and centres its child. Fills the nearest `relative` parent.
 */
function Veil({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        'absolute inset-0 z-10 flex items-center justify-center rounded-[inherit] p-4',
        'bg-white/45 backdrop-blur-[1.5px]',
        'transition-opacity duration-200 ease-out starting:opacity-0',
        className,
      )}
    >
      {children}
    </div>
  )
}

function NoticeButton({ action }: { action: NonNullable<AnalyticsNoticeContent['action']> }) {
  return (
    <Button variant="dark" onClick={action.run} disabled={action.busy} className="px-3 text-xs">
      {action.busy && <ArrowsClockwise size={12} weight="bold" className="animate-spin" />}
      {action.label}
    </Button>
  )
}

/**
 * Static placeholder rows for a list panel that has nothing to list —
 * the shape of what will be here, under the veil. Not animated, so it
 * never reads as loading.
 */
export function GhostRows({ count = 6 }: { count?: number }) {
  const widths = ['w-[62%]', 'w-[48%]', 'w-[71%]', 'w-[40%]', 'w-[55%]', 'w-[33%]', 'w-[46%]']
  return (
    <div aria-hidden className="space-y-1">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="flex h-9 items-center gap-3 px-1">
          <span className="size-4 shrink-0 rounded bg-black/[0.06]" />
          <span className={cn('h-2.5 rounded-full bg-black/[0.06]', widths[i % widths.length])} />
          <span className="ml-auto h-2.5 w-8 rounded-full bg-black/[0.06]" />
        </div>
      ))}
    </div>
  )
}

/** Ready-made notice: no traffic tool serves this project. */
export function NoAnalyticsNotice({
  onOpenPicker,
  variant,
  className,
}: {
  onOpenPicker: () => void
  variant?: Variant
  className?: string
}) {
  const content = useNoAnalyticsNotice(onOpenPicker)
  return <AnalyticsNotice content={content} variant={variant} className={className} />
}

/** Ready-made notice: the linked traffic tool is failing. */
export function ProviderIssueNotice({
  issue,
  onRetry,
  variant,
  className,
}: {
  issue: OverviewProviderIssueInfo
  onRetry: () => void
  variant?: Variant
  className?: string
}) {
  const content = useIssueNotice(issue, onRetry)
  if (!content) return null
  return <AnalyticsNotice content={content} variant={variant} className={className} />
}
