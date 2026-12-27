'use client'

import { ChatsTeardrop, FlagBanner, PlugsConnected, SquaresFour } from '@phosphor-icons/react'
import { DEMO_SCRIPT, useDemoContext } from '../context/DemoContext'
import { FirstStepRow } from '@/app/hub/home/(components)/FirstStepRow'
import { HomeRows } from '@/app/hub/home/(components)/HomeRows'

/** The first things to do. Each one ticks itself off once it has really been done. */
export function DemoGettingStarted() {
  const { projects, connections, doneSteps, clearChat, sendChatMessage, goToPage, openPanel } =
    useDemoContext()
  const tools = new Set(connections.map(c => c.type)).size
  const project = projects[0]
  const question = DEMO_SCRIPT[0]!.q

  const steps = [
    {
      id: 'connect',
      icon: PlugsConnected,
      title: 'Connect your tools',
      detail: tools > 0 ? `${tools} connected` : 'Stripe, Google Analytics and more',
      done: tools > 0,
      run: () => openPanel({ kind: 'connections' }),
    },
    {
      id: 'ask',
      icon: ChatsTeardrop,
      title: 'Ask your first question',
      detail: `“${question}”`,
      done: doneSteps.has('ask'),
      run: () => {
        clearChat()
        sendChatMessage(question)
        goToPage('agent')
      },
    },
    // These two happen inside a project.
    ...(project
      ? [
          {
            id: 'view',
            icon: SquaresFour,
            title: 'Create your own view',
            detail: 'Keep an eye on any number',
            done: doneSteps.has('view'),
            run: () => {
              goToPage('overview', project.id)
              openPanel({ kind: 'view' })
            },
          },
          {
            id: 'decision',
            icon: FlagBanner,
            title: 'Mark a decision',
            detail: 'On the graph, press + above a day',
            done: doneSteps.has('decision'),
            run: () => goToPage('overview', project.id),
          },
        ]
      : []),
  ]

  return (
    <HomeRows>
      {steps.map(({ id, run, ...step }) => (
        <FirstStepRow key={id} {...step} onClick={run} />
      ))}
    </HomeRows>
  )
}
