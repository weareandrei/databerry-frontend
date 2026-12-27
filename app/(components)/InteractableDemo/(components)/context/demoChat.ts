/** Demo agent chat: preconfigured Q&A, the scripted conversation, and the chat state hook. */
import { useCallback, useState } from 'react'
import type { DemoChatMessage } from './demoContextTypes'
import { uid } from './demoHelpers'

export function useDemoChat() {
  const [chat, setChat] = useState<DemoChatMessage[]>([])

  // ─── Chat — resolved to a preconfigured Q&A list ──────────────────────
  const sendChatMessage = useCallback((content: string, answer?: string) => {
    const trimmed = content.trim()
    if (!trimmed) return
    const userMsg: DemoChatMessage = { id: uid('msg'), role: 'user', content: trimmed }
    setChat(prev => [...prev, userMsg])
    // Mock latency so the typing indicator gets a moment.
    setTimeout(() => {
      const reply = answer ?? answerFor(trimmed)
      const assistantMsg: DemoChatMessage = { id: uid('msg'), role: 'assistant', content: reply }
      setChat(prev => [...prev, assistantMsg])
    }, 600)
  }, [])
  const clearChat = useCallback(() => setChat([]), [])

  // Drop a single message into the chat directly. Used by the
  // scripted-conversation auto-play in `<DemoAgentBody>` — the
  // typing animation runs locally inside that component, then this
  // pushes the result. We don't reuse `sendChatMessage` for the
  // scripted side because that one always pairs the user message
  // with a `PRECONFIGURED_QA`-matched assistant reply on its own
  // timeline, which would race the scripted reply.
  const pushChatMessage = useCallback((role: 'user' | 'assistant', content: string) => {
    setChat(prev => [...prev, { id: uid('msg'), role, content }])
  }, [])

  return { chat, sendChatMessage, clearChat, pushChatMessage }
}

// ─── Preconfigured Q&A — caller will fill in the list ────────────────────
//
// The user said "you'll provide the Q&A list later". Until then, the
// list is empty: typing anything yields the fallback. The plumbing
// (typing → user bubble → 600 ms → assistant reply) works either way,
// and adding pairs is just dropping `{ q, a }` entries here.
//
// Match is case-insensitive, exact (after `.trim()`). A fuzzier match
// (substring etc.) would surprise users when their typo "matches"
// something unrelated — exact string is simpler + more predictable.

export interface DemoQA {
  q: string
  a: string
}

export const PRECONFIGURED_QA: DemoQA[] = [
  // TODO — author Q&A pairs here.
]

/**
 * Two-turn scripted conversation the `playDemo` action drops into
 * the chat. Chosen to showcase what the Agent does in the smallest
 * possible thread: a revenue question that exercises Stripe-style
 * data, then a follow-up that hops to a different connected tool
 * (PostHog / Google Analytics) — so the visitor sees ONE agent
 * routing to MULTIPLE underlying sources, which is the actual
 * value prop. Replies are markdown-friendly (the real `ChatMessage`
 * renderer handles bold + bullets).
 */
export const DEMO_SCRIPT: (DemoQA & { /** For a button. */ short: string })[] = [
  {
    q: "How's my revenue this week?",
    short: "How's my revenue?",
    a: '**$21,340 this week** (Apr 20 – Apr 26), up **2.2%** from the week before.\n\nThe best day was Friday at **$3,815**. Source: Stripe on acme.app.',
  },
  {
    q: 'And what about traffic — any spike worth knowing about?',
    short: 'Any spike in traffic?',
    a: '**25,602 page views** this week (Google Analytics), up **4.1%** from the week before.\n\nNo single spike: weekdays were steady and the weekend was quiet. Wednesday was the busiest.',
  },
]

/** The same questions, for the buttons under an empty chat box. */
export const DEMO_STARTERS = DEMO_SCRIPT.map(({ q, short }) => ({ question: q, short }))

function answerFor(content: string): string {
  const match = [...PRECONFIGURED_QA, ...DEMO_SCRIPT].find(pair => pair.q.toLowerCase() === content.toLowerCase().trim())
  if (match) return match.a
  return `This is a demo, so I only know a few answers. Try “${DEMO_SCRIPT[0]!.q}”`
}
