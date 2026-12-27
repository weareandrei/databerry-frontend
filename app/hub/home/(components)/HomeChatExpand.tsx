'use client'

/**
 * Opening a conversation on Home: the chat block grows a little to hold it;
 * the rest of the page stays where it is.
 */

import { useEffect, useLayoutEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'

/** iOS-like ease for things moving in place. */
export const EXPAND_EASE = [0.32, 0.72, 0, 1] as const
export const EXPAND_SECONDS = 0.4

/**
 * The block's height with an empty chat in it, which it grows from. Measured
 * only then: not grown, and the chat showing its heading, box and questions.
 */
export function useRestingHeight(el: HTMLElement | null, grown: boolean): number {
  const [height, setHeight] = useState(0)
  useLayoutEffect(() => {
    if (!el || grown) return
    const measure = () => {
      if (el.querySelector('[data-chat-state="empty"]')) setHeight(el.offsetHeight)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [el, grown])
  return height
}

/** What to open, from a link to the chat on Home (`agentChatPath`). */
export interface HomeChatLink {
  initialQuery?: string
  chatId?: string
  fresh: boolean
}

/** Reads `?ask=1&q=…`, `&chat=…`, `&new=1` once, then tidies the address. */
export function HomeChatLinks({ onOpen }: { onOpen: (link: HomeChatLink) => void }) {
  const params = useSearchParams()
  const ask = params.get('ask') === '1'
  const q = params.get('q')
  const chat = params.get('chat')
  const fresh = params.get('new') === '1'
  useEffect(() => {
    if (!ask) return
    onOpen({ initialQuery: q ?? undefined, chatId: chat ?? undefined, fresh })
    window.history.replaceState(null, '', window.location.pathname)
  }, [ask, q, chat, fresh, onOpen])
  return null
}
