'use client'

/**
 * "General → Campaigns" tile — per campaign: visitors, customers, what it
 * cost, what it brought in, and the return. Ads only: a link someone tagged
 * with `utm_campaign` isn't a campaign unless it was paid for. Connection-less: the backend
 * joins the project's Google Analytics (ad spend), PostHog (visitors) and
 * Stripe (payments).
 *
 * A column whose source is missing shows dashes, and one line under the
 * table says how to fix it (`campaignHint`).
 */

import { MegaphoneSimple } from '@phosphor-icons/react'
import { toast } from 'sonner'
import { useHubPanel } from '@/hooks/useHubPanel'
import { cn } from '@/lib/utils'
import { Pressable } from '@/components/ui/Pressable'
import type { OverviewCampaign, OverviewCampaignsResponse } from '@/lib/api'
import type { Widget } from '@/types/widget'
import { BaseWidget } from '../(components)/BaseWidget'
import { WidgetBody } from '../(components)/WidgetBody'
import { SkeletonRows } from '../(components)/WidgetSkeleton'
import { WidgetTileHeader } from '../(components)/WidgetTileHeader'
import { useCampaignsData } from '../data/useCampaignsData'
import { FetchErrorBadge } from '../(components)/FetchErrorBadge'
import {
  AnalyticsNotice,
  ProviderIssueNotice,
  useNoAnalyticsNotice,
} from '../overview/AnalyticsNotice'
import { providerIssueCopy, useProviderIssueAction } from '../overview/OverviewProviderIssue'
import { campaignHint, GOOGLE_ADS_URL_SUFFIX, type CampaignHint } from './campaignHints'

const DASH = '—'

function formatMoney(amount: number | null, currency: string | null): string {
  if (amount === null) return DASH
  // Cents only where they matter — keeps the columns narrow.
  const digits = Math.abs(amount) >= 100 || Number.isInteger(amount) ? 0 : 2
  const options = { minimumFractionDigits: digits, maximumFractionDigits: digits }
  if (!currency) return amount.toLocaleString('en-US', options)
  return amount.toLocaleString('en-US', { style: 'currency', currency, ...options })
}

const formatCount = (n: number | null) => (n === null ? DASH : n.toLocaleString('en-US'))

function ReturnValue({ spend, revenue }: { spend: number | null; revenue: number | null }) {
  if (!spend || revenue === null) return <>{DASH}</>
  const ratio = revenue / spend
  return (
    <span
      className={cn('font-medium', ratio >= 1 ? 'text-emerald-700' : 'text-red-700')}
      title={ratio >= 1 ? 'Brought in more than it cost' : 'Cost more than it brought in'}
    >
      {ratio >= 100 ? Math.round(ratio) : ratio.toFixed(1)}x
    </span>
  )
}

const NUM = 'whitespace-nowrap py-2 pl-3 text-right tabular-nums @lg:pl-4'
/** Columns that step aside when the tile is narrow (its own width). */
const WIDE_ONLY = 'hidden @lg:table-cell'

export function CampaignsTable({ data }: { data: OverviewCampaignsResponse }) {
  const { spendCurrency, totals } = data
  // No payments in the period means no currency from Stripe — a bare "0" next
  // to "$0" reads like a count.
  const revenueCurrency = data.revenueCurrency ?? spendCurrency
  // Spend is requested in Stripe's currency. If Google didn't honour that,
  // dividing one by the other would be nonsense.
  const comparable = !spendCurrency || !revenueCurrency || spendCurrency === revenueCurrency

  const row = (c: OverviewCampaign) => (
    <tr key={c.key} className="border-b border-stroke last:border-b-0">
      <td className="max-w-0 py-2 font-medium" title={c.name}>
        <span className="line-clamp-2 break-words leading-snug @lg:line-clamp-1">{c.name}</span>
      </td>
      <td className={cn(NUM, WIDE_ONLY)}>{formatCount(c.visitors)}</td>
      <td className={cn(NUM, WIDE_ONLY)}>{formatCount(c.customers)}</td>
      <td className={NUM}>{formatMoney(c.spend, spendCurrency)}</td>
      <td className={NUM}>{formatMoney(c.revenue, revenueCurrency)}</td>
      <td className={NUM}>
        <ReturnValue spend={c.spend} revenue={comparable ? c.revenue : null} />
      </td>
    </tr>
  )

  /** Payments outside any campaign — kept visible so no money goes missing. */
  const otherRow = (label: string, title: string, group: OverviewCampaignsResponse['unlinked']) =>
    group && group.customers > 0 ? (
      <tr className="text-muted-foreground">
        <td className="max-w-0 truncate py-1.5" title={title}>
          {label}
        </td>
        <td className={cn(NUM, WIDE_ONLY, 'py-1.5')}>{DASH}</td>
        <td className={cn(NUM, WIDE_ONLY, 'py-1.5')}>{formatCount(group.customers)}</td>
        <td className={cn(NUM, 'py-1.5')}>{DASH}</td>
        <td className={cn(NUM, 'py-1.5')}>{formatMoney(group.revenue, revenueCurrency)}</td>
        <td className={cn(NUM, 'py-1.5')}>{DASH}</td>
      </tr>
    ) : null

  return (
    <table className="w-full text-sm">
      <thead className="sticky top-0 z-[1] bg-white text-xs text-subtle">
        <tr className="border-b border-stroke [&>th]:pb-2 [&>th]:font-medium">
          <th scope="col" className="w-full text-left">
            Campaign
          </th>
          <th scope="col" className={cn(NUM, WIDE_ONLY, 'pt-0')}>
            Visitors
          </th>
          <th scope="col" className={cn(NUM, WIDE_ONLY, 'pt-0')}>
            Customers
          </th>
          <th scope="col" className={cn(NUM, 'pt-0')}>
            Spent
          </th>
          <th
            scope="col"
            className={cn(NUM, 'pt-0')}
            title="Payments in this period from people the ad brought"
          >
            Brought in
          </th>
          <th scope="col" className={cn(NUM, 'pt-0')} title="Brought in ÷ spent">
            Return
          </th>
        </tr>
      </thead>
      <tbody>{data.campaigns.map(row)}</tbody>
      <tfoot>
        <tr className="border-t border-stroke font-medium text-foreground">
          <td className="py-2 text-muted-foreground">Total</td>
          <td className={cn(NUM, WIDE_ONLY)} />
          <td className={cn(NUM, WIDE_ONLY)} />
          <td className={NUM}>{formatMoney(totals.spend, spendCurrency)}</td>
          <td className={NUM}>{formatMoney(totals.revenue, revenueCurrency)}</td>
          <td className={NUM}>
            <ReturnValue spend={totals.spend} revenue={comparable ? totals.adRevenue : null} />
          </td>
        </tr>
        {otherRow('No campaign', 'Customers who didn’t come from an ad', data.noCampaign)}
        {otherRow(
          'Unknown',
          'Customers we couldn’t match to a visitor: their Stripe email isn’t in PostHog',
          data.unlinked,
        )}
      </tfoot>
    </table>
  )
}

function HintLine({
  hint,
  onRetry,
  onConnect,
}: {
  hint: CampaignHint
  onRetry: () => void
  onConnect: () => void
}) {
  const issue = hint.kind === 'issue' ? hint.issue : null
  const fix = useProviderIssueAction(issue, onRetry)

  const copySuffix = async () => {
    try {
      await navigator.clipboard.writeText(GOOGLE_ADS_URL_SUFFIX)
      toast.success('Tag copied')
    } catch {
      toast.error('Couldn’t copy the tag')
    }
  }

  const action = fix
    ? { label: fix.label, busy: fix.busy, run: fix.run }
    : hint.kind === 'connect'
      ? { label: 'Connect', busy: false, run: onConnect }
      : hint.kind === 'suffix'
        ? { label: 'Copy tag', busy: false, run: () => void copySuffix() }
        : null

  return (
    <div className="mt-2 flex items-start justify-between gap-3 rounded-lg bg-surface px-3 py-2 text-xs text-muted-foreground">
      <p className="text-pretty">
        {hint.kind === 'issue' ? providerIssueCopy(hint.issue).title : hint.text}
      </p>
      {action && (
        <Pressable
          press="none"
          onClick={action.run}
          disabled={action.busy}
          className="shrink-0 font-medium text-foreground underline-offset-2 hover:underline"
        >
          {action.label}
        </Pressable>
      )}
    </div>
  )
}

interface Props {
  view: Widget
  dateFrom: string
  dateTo: string
  onUntrack?: (id: string) => void
  onPin?: (id: string) => void
  isPinned?: boolean
  projectName?: string
  /** No border: it sits straight on the page. */
  chromeless?: boolean
}

export function ProjectCampaignsWidget({
  view,
  dateFrom,
  dateTo,
  onUntrack,
  onPin,
  isPinned,
  projectName,
  chromeless = false,
}: Props) {
  const query = useCampaignsData(view.projectId, dateFrom, dateTo)
  const refresh = () => void query.refetch()

  return (
    <BaseWidget
      variant={chromeless ? 'borderless' : 'default'}
      header={
        <WidgetTileHeader
          name={view.name}
          connectionType={view.connectionType}
          connectionLabel="Spend and revenue"
          icon={MegaphoneSimple}
          onUntrack={onUntrack}
          viewId={view.id}
          projectName={projectName}
          onRefresh={refresh}
          refreshing={query.isFetching}
          onPin={onPin ? () => onPin(view.id) : undefined}
          isPinned={isPinned ?? view.isPinned}
        />
      }
      body={
        <WidgetBody className="mt-2 pb-3">
          <CampaignsPanel projectId={view.projectId} dateFrom={dateFrom} dateTo={dateTo} />
        </WidgetBody>
      }
    />
  )
}

/** The table, or why there isn't one. */
export function CampaignsPanel({
  projectId,
  dateFrom,
  dateTo,
}: {
  projectId: string
  dateFrom: string
  dateTo: string
}) {
  const query = useCampaignsData(projectId, dateFrom, dateTo)
  if (query.isPending) return <SkeletonRows count={5} rowClassName="h-9" />
  if (query.isError)
    return (
      <div className="py-2">
        <FetchErrorBadge message="Couldn't load campaigns" />
      </div>
    )
  return (
    <CampaignsBody projectId={projectId} data={query.data} onRetry={() => void query.refetch()} />
  )
}

function CampaignsBody({
  projectId,
  data,
  onRetry,
}: {
  projectId: string
  data: OverviewCampaignsResponse
  onRetry: () => void
}) {
  const panel = useHubPanel()
  const openConnections = () => panel.open({ kind: 'connections', projectId })
  const noAnalytics = useNoAnalyticsNotice(openConnections)
  const hint = campaignHint(data)

  if (data.campaigns.length === 0) {
    if (data.sources.visitors.status === 'not_connected') {
      return (
        <AnalyticsNotice
          variant="plain"
          className="py-4"
          content={{
            ...noAnalytics,
            detail: 'Ad campaigns come from Google Analytics and PostHog.',
          }}
        />
      )
    }
    if (hint?.kind === 'issue') {
      return (
        <ProviderIssueNotice
          issue={hint.issue}
          onRetry={onRetry}
          variant="plain"
          className="py-4"
        />
      )
    }
    return (
      <AnalyticsNotice
        variant="plain"
        className="py-4"
        content={{
          tone: 'setup',
          icon: MegaphoneSimple,
          title: 'No ads in this period',
          detail:
            data.sources.spend.status === 'restricted' && hint?.kind === 'text'
              ? hint.text
              : 'When you run ads, you’ll see what each campaign cost and how much it brought in.',
          action: null,
        }}
      />
    )
  }

  return (
    <>
      <div className="@container min-h-0 flex-1 overflow-y-auto">
        <CampaignsTable data={data} />
      </div>
      {hint && <HintLine hint={hint} onRetry={onRetry} onConnect={openConnections} />}
    </>
  )
}
