'use client'

/**
 * `useAgentChat` — all the agent-chat STATE: the open conversation
 * (every chat kept on its own, see `chatStore`), the send pipeline
 * (POST /chat via the shared API client → error framing → assistant
 * message),
 * and the `?q=` auto-send. `<AgentChatBody>` stays presentational.
 *
 * Scoping: `projectId` keys the stored history (workspace chat and
 * each project's chat are separate conversations) and travels in the
 * POST body so the backend can focus tools on that project.
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import { useSelector } from 'react-redux'
import { v4 as uuidv4 } from 'uuid'
import { EVENT, trackEvent, captureError } from '@/lib/posthog'
import { ALGORITHM, ApiError } from '@/lib/api'
import { onNewChat } from '@/lib/newChatBus'
import { createClient } from '@/lib/supabase/client'
import type { RootState } from '@/store'
import { findChat, loadChats, openChatId, saveChat, setOpenChat } from './chatStore'
import { rememberAskedAgent } from './useHasAskedAgent'
import type {
  ChatMessage as Msg,
  Renderable,
  ToolCallTrace,
} from './(components)/types'

/** `POST /chat` response body. */
interface ChatReply {
  reply?: string
  toolCalls?: ToolCallTrace[]
  renderables?: Renderable[]
  error?: string
  message?: string
}

interface UseAgentChatOpts {
  /** Optional first message to auto-send once hydrated — the
   *  `/hub/agent-chat?q=…` deep-link hand-off. */
  initialQuery?: string
  /** Start a new conversation instead of opening the last one. */
  fresh?: boolean
  /** Open this saved chat: `?chat=…`. */
  chatId?: string
  /** Scope the conversation (history + backend context) to a project. */
  projectId?: string
}

export function useAgentChat({ initialQuery, fresh = false, chatId, projectId }: UseAgentChatOpts) {
  const tz = useSelector((s: RootState) => s.ui.globalTimeZone)

  const [userId, setUserId] = useState<string | null>(null)
  const [messages, setMessages] = useState<Msg[]>([])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const didSendInitial = useRef(false)

  // The conversation on screen; a new one gets its id here and is kept once something is asked.
  const [conversationId, setConversationId] = useState<string>(() => uuidv4())
  const scope = projectId ?? null
  // What the page was opened with: read once, so tidying the address later changes nothing.
  const opened = useRef({ chatId, startsNew: fresh })

  // Who's signed in (only then can the saved chats be read), then which chat to show:
  // the one asked for, a new one for a question from Home, or the one open last here.
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const { data } = await createClient().auth.getSession()
      const uid = data.session?.user.id ?? null
      if (cancelled) return
      setUserId(uid)
      if (!uid) return
      const { chatId: wanted, startsNew } = opened.current
      const asked = wanted ? findChat(uid, wanted) : null
      const last = !asked && !startsNew ? openChatId(uid, scope) : null
      const chat = asked ?? (last ? findChat(uid, last) : null)
      if (chat) {
        setConversationId(chat.id)
        setMessages(chat.messages)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [scope])

  // Keep the conversation, and remember it as the one open on this page.
  useEffect(() => {
    if (!userId || messages.length === 0) return
    saveChat(userId, { id: conversationId, projectId: scope, messages })
    setOpenChat(userId, scope, conversationId)
  }, [messages, userId, conversationId, scope])

  const send = useCallback(
    async (
      rawContent: string,
      { newChat = false, before }: { newChat?: boolean; before?: Msg[] } = {},
    ) => {
      const content = rawContent.trim()
      if (!content || sending) return

      const userMsg: Msg = { id: uuidv4(), role: 'user', content }
      // `before`: the conversation up to this question, when it's asked again.
      const next = [...(newChat ? [] : (before ?? messages)), userMsg]
      setMessages(next)
      setInput('')
      setSending(true)
      if (userId) rememberAskedAgent(userId)

      // Submit-side props that travel on BOTH the submit event and
      // (if it happens) the error event — same name on both by
      // design, see the `EVENT.ASK_AI_MESSAGE_SENT` docstring. The
      // prompt is captured so the PostHog inbox shows what users ask.
      const submitProps = {
        prompt: content,
        promptLength: content.length,
        messageIndex: messages.length,
      }
      trackEvent(EVENT.ASK_AI_MESSAGE_SENT, submitProps)

      try {
        // Shared request pipeline (`apiRequest` via `ALGORITHM.sendChat`):
        // same bearer token, session-refresh / sign-out handling and
        // error parsing as every other API call. Non-2xx rejects with
        // `ApiError` (handled in the catch below).
        const data: ChatReply =
          (await ALGORITHM.sendChat<ChatReply>({
            messages: next.map(m => ({ role: m.role, content: m.content })),
            tz,
            // Project-scoped chat surfaces send their project id so
            // the backend can narrow tool calls to that project.
            // Undefined (workspace chat) serialises away entirely.
            projectId,
          })) ?? {}

        // Framed backend failure — a 2xx without a `reply` but with an
        // `error` (the controller's own framed failures).
        const isBackendError = data.reply == null && data.error != null
        if (isBackendError) {
          // `captureError` files BOTH a PostHog exception AND a
          // same-named funnel event (joining the success-side
          // `ask_ai_message_sent` stream). Synthesising an Error
          // because the response was structurally fine — the backend
          // just framed a failure; the stack should point HERE.
          captureError(
            EVENT.ASK_AI_MESSAGE_SENT,
            new Error(`Chat backend error: ${data.error}`),
            {
              ...submitProps,
              errorSource: 'backend',
              httpStatus: 200,
            },
          )
        }

        const reply =
          data.reply ?? data.message ?? data.error ?? 'Something went wrong.'
        setMessages(prev => [
          ...prev,
          {
            id: uuidv4(),
            role: 'assistant',
            content: reply,
            toolCalls: data.toolCalls,
            renderables: data.renderables,
            // Backend-error replies render as a red bubble so the
            // user can't mistake an upstream failure for the agent's
            // actual answer.
            isError: isBackendError,
          },
        ])
      } catch (err) {
        // `ApiError` = the backend answered with a non-2xx (its message
        // is the NestJS `message` / controller `error`). Anything else is
        // a network failure — fetch threw before any response (offline,
        // DNS, CORS preflight), so no HTTP status exists. Pass the
        // original `err` so PostHog gets the real stack frame.
        const message =
          err instanceof Error ? err.message : 'Something went wrong.'
        captureError(
          EVENT.ASK_AI_MESSAGE_SENT,
          err,
          err instanceof ApiError
            ? { ...submitProps, errorSource: 'backend', httpStatus: err.status }
            : { ...submitProps, errorSource: 'network' },
        )
        setMessages(prev => [
          ...prev,
          {
            id: uuidv4(),
            role: 'assistant',
            content: message,
            isError: true,
          },
        ])
      } finally {
        setSending(false)
      }
    },
    [messages, sending, tz, projectId, userId],
  )

  // Auto-send the deep-link `?q=` prompt once we've hydrated.
  useEffect(() => {
    if (initialQuery && !didSendInitial.current && userId) {
      didSendInitial.current = true
      // Or reloading the page would ask it again.
      const url = new URL(window.location.href)
      url.searchParams.delete('q')
      url.searchParams.delete('new')
      window.history.replaceState(null, '', url)
      send(initialQuery, { newChat: fresh })
    }
  }, [initialQuery, fresh, userId, send])

  // A new chat; the one before stays saved.
  const clear = useCallback(() => {
    const id = uuidv4()
    setConversationId(id)
    setMessages([])
    if (userId) setOpenChat(userId, scope, id)
  }, [userId, scope])

  useEffect(() => onNewChat(clear), [clear])

  /** Show a saved chat of this page instead. */
  const openChat = useCallback(
    (id: string) => {
      const chat = userId ? findChat(userId, id) : null
      if (!userId || !chat || sending) return
      setConversationId(chat.id)
      setMessages(chat.messages)
      setOpenChat(userId, scope, chat.id)
    },
    [userId, scope, sending],
  )

  /** Ask the last question again, in place of the answer that failed. */
  const retry = useCallback(() => {
    const last = messages.findLastIndex(m => m.role === 'user')
    if (last < 0) return
    void send(messages[last]!.content, { before: messages.slice(0, last) })
  }, [messages, send])

  return { messages, input, setInput, sending, send, retry, openChat, hydrated: userId !== null }
}

/** A page's last chats, newest first, to open again. Empty until the user is known. */
export function useRecentChats(
  projectId: string | null,
  limit = 3,
): { id: string; title: string; projectId: string | null }[] {
  const [chats, setChats] = useState<{ id: string; title: string; projectId: string | null }[]>([])
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const { data } = await createClient().auth.getSession()
      const uid = data.session?.user.id
      if (cancelled || !uid) return
      setChats(
        loadChats(uid)
          .filter(c => c.title && c.projectId === projectId)
          .slice(0, limit)
          .map(({ id, title, projectId }) => ({ id, title, projectId })),
      )
    })()
    return () => {
      cancelled = true
    }
  }, [projectId, limit])
  return chats
}
