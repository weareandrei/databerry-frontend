'use client'

import { useRouter } from 'next/navigation'
import { ChatsTeardrop, FlagBanner, PlugsConnected, SquaresFour } from '@phosphor-icons/react'
import { useQuery } from '@tanstack/react-query'
import { CHAT_STARTERS, agentChatPath } from '@/app/hub/agent-chat/agentChatLinks'
import { useHasAskedAgent } from '@/app/hub/agent-chat/useHasAskedAgent'
import { useDashboard } from '@/contexts/DashboardContext'
import { useHubPanel } from '@/hooks/useHubPanel'
import { ALGORITHM, withSignal } from '@/lib/api'
import type { Project } from '@/types/project'
import { FirstStepRow } from './FirstStepRow'
import { HomeRows } from './HomeRows'

/** The first things to do. */
export function GettingStarted({ project }: { project: Project | undefined }) {
  const router = useRouter()
  const panel = useHubPanel()
  const { connections } = useDashboard()
  const { data: steps } = useQuery({
    queryKey: ['first-steps'],
    queryFn: ({ signal }) => withSignal(signal, () => ALGORITHM.getFirstSteps()),
  })
  const asked = useHasAskedAgent()
  const tools = new Set(connections.connections.map(c => c.type)).size
  const question = CHAT_STARTERS[0]!.question

  return (
    <HomeRows>
      <FirstStepRow
        icon={PlugsConnected}
        title="Connect your tools"
        detail={tools > 0 ? `${tools} connected` : 'Stripe, Google Analytics and more'}
        done={tools > 0}
        onClick={() => panel.open({ kind: 'connections', projectId: null })}
      />
      <FirstStepRow
        icon={ChatsTeardrop}
        title="Ask your first question"
        detail={`“${question}”`}
        done={asked}
        onClick={() => router.push(agentChatPath(null, question, { fresh: true }))}
      />
      {/* These two happen inside a project. */}
      {project && (
        <>
          <FirstStepRow
            icon={SquaresFour}
            title="Create your own view"
            detail="Keep an eye on any number"
            done={steps?.createdView ?? false}
            onClick={() => {
              router.push(`/hub/project/${project.id}`)
              panel.open({ kind: 'view', projectId: project.id, folderId: null })
            }}
          />
          <FirstStepRow
            icon={FlagBanner}
            title="Mark a decision"
            detail="On the graph, press + above a day"
            done={steps?.markedDecision ?? false}
            onClick={() => router.push(`/hub/project/${project.id}`)}
          />
        </>
      )}
    </HomeRows>
  )
}
