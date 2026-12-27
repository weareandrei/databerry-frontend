'use client'

import { useState } from 'react'
import { useDemoContext } from '../context/DemoContext'
import { ChatBox } from '@/app/hub/agent-chat/(components)/ChatBox'
import { CHAT_STARTERS } from '@/app/hub/agent-chat/agentChatLinks'
import { QuestionPills } from '@/app/hub/home/(components)/HomeChat'

/** Ask about any project from here; the answer opens in the agent page. */
export function DemoHomeChat() {
  const { goToPage, clearChat, sendChatMessage } = useDemoContext()
  const [question, setQuestion] = useState('')

  const ask = () => {
    clearChat()
    sendChatMessage(question)
    goToPage('agent')
  }

  return <ChatBox value={question} onChange={setQuestion} onAsk={ask} rows={4} />
}

/** Questions to start with; one asks it right away. */
export function DemoHomeQuestions() {
  const { goToPage, clearChat, sendChatMessage } = useDemoContext()
  return (
    <QuestionPills
      items={CHAT_STARTERS.map(s => ({
        label: s.short,
        onClick: () => {
          clearChat()
          sendChatMessage(s.question)
          goToPage('agent')
        },
      }))}
    />
  )
}
