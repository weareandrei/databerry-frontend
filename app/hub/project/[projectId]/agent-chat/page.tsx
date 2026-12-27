'use client'

/** The agent for one project: its own conversations, about that project's numbers. */

import { Suspense } from 'react'
import { useParams, useSearchParams } from 'next/navigation'
import { PAGE_SHEET } from '@/app/hub/(components)/layout/PageBody'
import { AgentChat } from '@/app/hub/agent-chat/AgentChat'
import { cn } from '@/lib/utils'

function ProjectAgentChatRoute() {
  const { projectId } = useParams<{ projectId: string }>()
  const params = useSearchParams()
  return (
    <AgentChat
      key={`${projectId}:${params.get('chat') ?? 'open'}`}
      projectId={projectId}
      chatId={params.get('chat') ?? undefined}
      initialQuery={params.get('q') ?? undefined}
      fresh={params.get('new') === '1'}
    />
  )
}

export default function ProjectAgentChatPage() {
  return (
    // The space under the sheet is the bottom bar's.
    <div className="flex min-h-0 flex-1 flex-col bg-surface p-2 pb-24 md:p-3 md:pb-24 lg:px-[88px] lg:pt-4 lg:pb-28">
      <h1 className="sr-only">Ask agent</h1>
      <div className={cn(PAGE_SHEET, 'flex min-h-0 flex-1 flex-col p-4 md:p-6 lg:p-8')}>
        <Suspense>
          <ProjectAgentChatRoute />
        </Suspense>
      </div>
    </div>
  )
}
