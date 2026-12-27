'use client'

/**
 * The chat, the same on Home and on a project's chat page. Empty, it's a
 * heading, the box and questions to pick; once something is asked the
 * messages take over and the box moves to the bottom. It fills whatever
 * holds it. The conversation itself is in `useAgentChat`.
 */

import { useEffect, useLayoutEffect, useRef } from 'react'
import { ArrowLeft } from '@phosphor-icons/react'
import { cn } from '@/lib/utils'
import { ChatBox } from './(components)/ChatBox'
import { ChatMessage } from './(components)/ChatMessage'
import { ChatTypingIndicator } from './(components)/ChatTypingIndicator'
import { McpButton } from './(components)/McpButton'
import { QuestionPills } from './(components)/QuestionPills'
import { CHAT_STARTERS } from './agentChatLinks'
import { useAgentChat, useRecentChats } from './useAgentChat'
import { Button } from '@/components/ui/button'

/** As wide as the box, centred. */
const COLUMN = 'mx-auto w-full max-w-[720px]'

export function AgentChat({
  projectId,
  initialQuery,
  fresh,
  chatId,
  onActive,
  onBack,
  className,
}: {
  /** Only this project, with its own conversations. */
  projectId?: string
  /** Asked right away. */
  initialQuery?: string
  /** A new conversation, not the one open last. */
  fresh?: boolean
  /** Open this saved chat. */
  chatId?: string
  /** Called once there's a conversation to show. */
  onActive?: () => void
  /** Home only: back to everything else. */
  onBack?: () => void
  className?: string
}) {
  const chat = useAgentChat({ initialQuery, fresh, chatId, projectId })
  const { messages, input, setInput, sending, send, retry, openChat, hydrated } = chat
  const recent = useRecentChats(projectId ?? null)
  const empty = messages.length === 0 && !sending

  const list = useRef<HTMLDivElement | null>(null)
  useEffect(() => {
    const el = list.current
    el?.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  }, [messages, sending])

  // Before the conversation is painted, so whatever holds it can make room first.
  useLayoutEffect(() => {
    if (!empty) onActive?.()
  }, [empty, onActive])

  const box = (rows: number) => (
    <ChatBox
      value={input}
      onChange={setInput}
      onAsk={() => void send(input)}
      rows={rows}
      busy={sending}
      footer={<McpButton />}
    />
  )
  const note = (
    <p className="text-center text-xs text-muted-foreground">
      Answers come from your connected tools and can be wrong. Double-check anything important.
    </p>
  )

  return (
    <div
      // `empty`: the heading, box and questions are showing; Home measures its block then.
      data-chat-state={empty ? (hydrated && !initialQuery ? 'empty' : 'waiting') : 'conversation'}
      className={cn('relative flex min-h-0 flex-1 flex-col', className)}
    >
      {onBack && (
        // Beside the messages when there's room in the margin; above them when not.
        <div className="flex shrink-0 items-center pb-2 @min-[920px]:absolute @min-[920px]:top-0 @min-[920px]:left-0 @min-[920px]:z-10 @min-[920px]:pb-0">
          <Button variant="ghost" size="lg" pill onClick={onBack} className="-ml-2 text-muted-foreground">
            <ArrowLeft size={16} weight="bold" aria-hidden />
            Back
          </Button>
        </div>
      )}

      {empty ? (
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
          {/* Nothing until it's known whether there's an earlier conversation. */}
          {hydrated && !initialQuery && (
            <div className={cn(COLUMN, 'm-auto flex flex-col items-center gap-4')}>
              <h2 className="text-center text-[22px] leading-8 font-semibold tracking-[-0.02em] text-foreground md:text-[26px] md:leading-9">
                {projectId ? 'Ask anything about this project' : 'Ask anything about your projects'}
              </h2>
              {box(5)}
              {note}
              {recent.length > 0 ? (
                <QuestionPills
                  recent
                  items={recent.map(c => ({ label: c.title, onClick: () => openChat(c.id) }))}
                />
              ) : (
                <QuestionPills
                  items={CHAT_STARTERS.map(s => ({ label: s.short, onClick: () => void send(s.question) }))}
                />
              )}
            </div>
          )}
        </div>
      ) : (
        <>
          <div ref={list} className="-mx-2 min-h-0 flex-1 overflow-y-auto px-2">
            <div className={cn(COLUMN, 'space-y-3 py-2')}>
              {messages.map((m, i) => (
                <ChatMessage
                  key={m.id}
                  message={m}
                  onRetry={m.isError && i === messages.length - 1 && !sending ? retry : undefined}
                />
              ))}
              {sending && <ChatTypingIndicator />}
            </div>
          </div>
          <div className={cn(COLUMN, 'flex shrink-0 flex-col gap-2.5 pt-3')}>
            {box(3)}
            {note}
          </div>
        </>
      )}
    </div>
  )
}
