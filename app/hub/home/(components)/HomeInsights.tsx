'use client'

/**
 * What the AI noticed this morning, most important first; click one to ask
 * about it. Where the AI read isn't on yet, what moved in these dates.
 */

import { useRouter } from 'next/navigation'
import { useSelector } from 'react-redux'
import { CheckCircle, PlugsConnected } from '@phosphor-icons/react'
import { agentChatPath } from '@/app/hub/agent-chat/agentChatLinks'
import type { AiInsight, OverviewInsight } from '@/lib/api'
import { useAiInsights, useInsights } from '@/lib/queries/overview'
import { useHubPanel } from '@/hooks/useHubPanel'
import type { RootState } from '@/store'
import { HomeRow, HomeRows } from './HomeRows'
import { INSIGHT_LOOKS } from './insightLooks'
import { Button } from '@/components/ui/button'

const MAX_INSIGHTS = 4

function lookOf({ kind, direction }: OverviewInsight) {
  if (kind === 'campaign') return INSIGHT_LOOKS.ads
  if (kind === 'error') return INSIGHT_LOOKS.error
  return INSIGHT_LOOKS[direction ?? 'up']
}

/** Green or red by whether it's good news, the arrow by which way it went. */
function aiLook({ direction, tone }: AiInsight) {
  const arrow = direction === 'down' ? INSIGHT_LOOKS.down : INSIGHT_LOOKS.up
  if (tone === 'good') return { ...arrow, iconClassName: INSIGHT_LOOKS.up.iconClassName }
  if (tone === 'bad') return { ...arrow, iconClassName: INSIGHT_LOOKS.down.iconClassName }
  return { icon: arrow.icon }
}

const checkedAt = new Intl.DateTimeFormat('en-US', { weekday: 'long', hour: 'numeric', minute: '2-digit' })

function Loading({ label }: { label?: string }) {
  return (
    <div className="flex flex-col gap-3">
      {label && <p className="text-sm text-muted-foreground">{label}</p>}
      <div aria-hidden className="flex flex-col gap-3">
        {[0, 1, 2].map(i => (
          <div key={i} className="h-14 animate-pulse rounded-xl bg-white" />
        ))}
      </div>
    </div>
  )
}

export function HomeInsights() {
  const ai = useAiInsights()
  // The AI read isn't on for everyone: the others get what moved in these dates.
  const useOld = ai.isError || ai.data?.status === 'off' || ai.data?.status === 'none'
  if (ai.isPending) return <Loading />
  if (useOld) return <DateInsights />
  return <AiInsights data={ai.data!} />
}

function AiInsights({ data }: { data: NonNullable<ReturnType<typeof useAiInsights>['data']> }) {
  const router = useRouter()
  if (data.status === 'running' && data.items.length === 0 && !data.generatedAt)
    return <Loading label="Looking at what changed lately…" />
  // Nothing to read isn't the same as nothing changed.
  if (data.reason === 'no_data') return <NoData />

  const when = data.generatedAt ? `Checked ${checkedAt.format(new Date(data.generatedAt))}` : null
  if (data.stable || data.items.length === 0)
    return (
      <div className="flex flex-col items-start gap-2 rounded-xl bg-white p-4">
        <CheckCircle size={20} weight="fill" aria-hidden className="text-emerald-600" />
        <p className="text-sm font-medium text-foreground">Everything is as stable as it can be.</p>
        <p className="text-[13px] text-muted-foreground">
          Nothing in your numbers needs you today.{when && ` ${when}.`}
        </p>
      </div>
    )

  return (
    <div className="flex flex-col gap-2">
      <HomeRows>
        {data.items.slice(0, MAX_INSIGHTS).map(item => (
          <HomeRow
            key={`${item.projectId}:${item.title}`}
            {...aiLook(item)}
            title={item.title}
            detail={`${item.project} · ${item.detail}`}
            onClick={() =>
              router.push(
                agentChatPath(item.projectId, `${item.title}. ${item.detail} Why did this happen, and what should I do?`, { fresh: true }),
              )
            }
          />
        ))}
      </HomeRows>
      {when && <p className="px-2 text-xs text-subtle">{when}</p>}
    </div>
  )
}

/** No tool has numbers yet: say how to get a morning read instead of "all stable". */
function NoData() {
  const panel = useHubPanel()
  return (
    <div className="flex flex-col items-start gap-2 rounded-xl bg-white p-4">
      <PlugsConnected size={20} aria-hidden className="text-muted-foreground" />
      <p className="text-sm font-medium text-foreground">Nothing to read yet.</p>
      <p className="text-[13px] text-muted-foreground">
        Connect PostHog, Google Analytics or Stripe. Each morning you’ll get what changed and what needs you.
      </p>
      <Button
        variant="dark"
        pill
        onClick={() => panel.open({ kind: 'connections', projectId: null })}
        className="mt-1"
      >
        Open connections
      </Button>
    </div>
  )
}

function DateInsights() {
  const router = useRouter()
  const { globalDateFrom, globalDateTo } = useSelector((s: RootState) => s.ui)
  const { data, isPending, isError } = useInsights(globalDateFrom, globalDateTo)

  if (isPending) return <Loading />
  if (isError)
    return <p className="text-sm text-muted-foreground">Couldn’t look for changes right now.</p>
  if (data.insights.length === 0)
    return <p className="text-sm text-muted-foreground">Nothing stands out in these dates.</p>

  return (
    <HomeRows>
      {data.insights.slice(0, MAX_INSIGHTS).map(insight => (
        <HomeRow
          key={insight.id}
          {...lookOf(insight)}
          title={insight.title}
          detail={insight.detail}
          onClick={() => router.push(agentChatPath(insight.projectId, insight.question, { fresh: true }))}
        />
      ))}
    </HomeRows>
  )
}
