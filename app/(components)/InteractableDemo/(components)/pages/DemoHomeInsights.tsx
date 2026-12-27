'use client'

import { useMemo } from 'react'
import { useDemoContext } from '../context/DemoContext'
import { demoInsights } from './demoInsights'
import { HomeRow, HomeRows } from '@/app/hub/home/(components)/HomeRows'
import { INSIGHT_LOOKS } from '@/app/hub/home/(components)/insightLooks'

/** What moved and what we noticed: click one to ask about it. */
export function DemoHomeInsights() {
  const { projects, connections, globalDate, timeSeries, clearChat, sendChatMessage, goToPage } =
    useDemoContext()
  const loading = timeSeries.length === 0
  const insights = useMemo(
    () =>
      loading ? [] : demoInsights({ projects, connections, date: globalDate, rows: timeSeries }),
    [loading, projects, connections, globalDate, timeSeries],
  )

  if (loading)
    return (
      <div aria-hidden className="flex flex-col gap-3">
        {[0, 1, 2, 3].map(i => (
          <div key={i} className="h-14 animate-pulse rounded-xl bg-white" />
        ))}
      </div>
    )
  if (insights.length === 0)
    return <p className="text-sm text-muted-foreground">Nothing stands out in these dates.</p>
  return (
    <HomeRows>
      {insights.map(insight => (
        <HomeRow
          key={insight.id}
          {...INSIGHT_LOOKS[insight.look]}
          title={insight.title}
          detail={insight.detail}
          onClick={() => {
            clearChat()
            sendChatMessage(insight.question, insight.answer)
            goToPage('agent', insight.projectId)
          }}
        />
      ))}
    </HomeRows>
  )
}
