'use client'

/**
 * The agent page. Empty, it's the top of the home page: the numbers, the
 * chat box, questions to start with. Once something is asked the messages
 * take over and the box moves to the bottom.
 *
 * Opened from the menu it plays a short scripted conversation by itself,
 * until the visitor clicks a question or the box. Opened by asking something
 * on Home, it answers that.
 *
 * Scrolling stays inside the message list: `scrollIntoView` would pull the
 * landing page around with it, where this demo is embedded.
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import { ChatMessage } from '@/app/hub/agent-chat/(components)/ChatMessage'
import { ChatTypingIndicator } from '@/app/hub/agent-chat/(components)/ChatTypingIndicator'
import { ChatBox, ChatStarters } from '@/app/hub/agent-chat/(components)/ChatBox'
import { DemoTotals } from './DemoTotals'
import { DEMO_SCRIPT, DEMO_STARTERS, useDemoContext } from './context/DemoContext'

// The same pace as the landing page's agent showcase.
const START_MS = 500
const TYPING_CHAR_MS = 45
const POST_TYPE_PAUSE_MS = 400
const REPLY_TYPING_MS = 1500
const POST_REPLY_PAUSE_MS = 2200

export const DemoAgentBody = () => {
  const { chat, sendChatMessage, pushChatMessage, clearChat, currentProjectId, goToPage } = useDemoContext()
  const [question, setQuestion] = useState('')
  // Came here by asking something on Home: answer that, don't play the script over it.
  const asked = useRef(chat.at(-1)?.role === 'user')
  const [playing, setPlaying] = useState(!asked.current)
  const [tookOver, setTookOver] = useState(false)
  /** Between a scripted question and its answer. */
  const [waiting, setWaiting] = useState(false)
  const list = useRef<HTMLDivElement | null>(null)
  const stopScript = useRef<() => void>(() => {})

  useEffect(() => {
    const el = list.current
    el?.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  }, [chat, waiting])

  useEffect(() => {
    if (asked.current) return
    let timer: ReturnType<typeof setTimeout>
    const after = (ms: number, run: () => void) => {
      timer = setTimeout(run, ms)
    }

    clearChat()
    setQuestion('')
    setWaiting(false)
    setPlaying(true)

    const type = (i: number, chars: number) => {
      const line = DEMO_SCRIPT[i]
      if (!line) {
        setPlaying(false)
        setQuestion('')
        return
      }
      if (chars <= line.q.length) {
        setQuestion(line.q.slice(0, chars))
        after(TYPING_CHAR_MS, () => type(i, chars + 1))
        return
      }
      after(POST_TYPE_PAUSE_MS, () => {
        pushChatMessage('user', line.q)
        setQuestion('')
        setWaiting(true)
        after(REPLY_TYPING_MS, () => {
          setWaiting(false)
          pushChatMessage('assistant', line.a)
          after(POST_REPLY_PAUSE_MS, () => type(i + 1, 0))
        })
      })
    }
    after(START_MS, () => type(0, 0))

    stopScript.current = () => clearTimeout(timer)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- plays once per visit
  }, [])

  const takeOver = useCallback(() => {
    stopScript.current()
    setPlaying(false)
    setWaiting(false)
    setQuestion('')
    setTookOver(true)
  }, [])

  // A question without its answer yet, scripted or not.
  const busy = waiting || (!playing && chat.at(-1)?.role === 'user')

  const ask = (text: string) => {
    if (playing) takeOver()
    sendChatMessage(text)
    setQuestion('')
  }

  const box = (rows: number) => (
    <ChatBox
      value={question}
      onChange={setQuestion}
      onAsk={() => ask(question)}
      rows={rows}
      busy={busy}
      playing={playing}
      // Mid-answer there's nothing to take over yet: the answer comes first.
      onTakeOver={waiting ? undefined : takeOver}
      autoFocus={tookOver}
    />
  )

  if (chat.length === 0)
    return (
      <div className="@container flex min-h-0 flex-1 flex-col overflow-y-auto px-4">
        <div className="m-auto flex w-full max-w-[680px] flex-col items-center gap-6 py-6 lg:gap-8">
          <DemoTotals projectId={currentProjectId} />
          <div className="flex w-full flex-col items-center gap-4">
            {box(4)}
            <ChatStarters questions={DEMO_STARTERS} onAsk={ask} onConnections={() => goToPage('connections')} />
          </div>
        </div>
      </div>
    )

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div ref={list} className="min-h-0 flex-1 overflow-y-auto px-4">
        {/* As wide as the chat box. */}
        <div className="mx-auto max-w-[680px] space-y-3 py-4">
          {chat.map(m => (
            <ChatMessage key={m.id} message={m} />
          ))}
          {busy && <ChatTypingIndicator />}
        </div>
      </div>
      <div className="shrink-0 px-4 pt-2 pb-4">
        <div className="mx-auto max-w-[680px]">{box(2)}</div>
      </div>
    </div>
  )
}
