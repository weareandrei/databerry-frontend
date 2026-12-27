'use client'

/**
 * The landing page's "Agent mode" showcase: today's hub chat, playing a
 * short conversation by itself.
 *
 * Everything on screen is the real chat: `ChatBox`, `ChatMessage` (with its
 * number and graph cards), `ChatTypingIndicator` and `QuestionPills`, laid
 * out the way `AgentChat` lays them out on Home. The questions and answers
 * are the interactive demo's `DEMO_SCRIPT`; the cards under the answers are
 * worked out from the demo's own numbers (`public/demo/timeseries.csv`), so
 * they agree with the text.
 *
 * It starts empty, the way Home's chat does, and the first question is typed
 * into that box. Once it's sent the block grows and the box moves to the
 * bottom, as on Home; at the end it goes back to empty and starts again.
 * Its height only changes while it's on screen: off screen the story waits,
 * so nothing below it moves while someone reads further down.
 *
 * It's to watch, not to use: the whole block is `inert`.
 */

import { useEffect, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { cn } from '@/lib/utils'
import { ChatBox } from '@/app/hub/agent-chat/(components)/ChatBox'
import { ChatMessage } from '@/app/hub/agent-chat/(components)/ChatMessage'
import { ChatTypingIndicator } from '@/app/hub/agent-chat/(components)/ChatTypingIndicator'
import { McpButtonLook } from '@/app/hub/agent-chat/(components)/McpButton'
import { QuestionPills } from '@/app/hub/agent-chat/(components)/QuestionPills'
import type { ChatMessage as Msg, Renderable } from '@/app/hub/agent-chat/(components)/types'
import { DEMO_SCRIPT, DEMO_STARTERS } from '@/app/(components)/InteractableDemo/(components)/context/demoChat'
import { TODAY_ISO, WEEK_AGO_ISO } from '@/app/(components)/InteractableDemo/(components)/context/demoDate'
import { demoTotal } from '@/app/(components)/InteractableDemo/(components)/context/demoOverviewChart'
import {
  loadDemoTimeSeries,
  sumColumn,
  type DemoTimeSeriesRow,
} from '@/app/(components)/InteractableDemo/(components)/context/demoTimeSeries'

// The same pace as the interactive demo's agent page.
const START_MS = 600
const TYPING_CHAR_MS = 45
const POST_TYPE_PAUSE_MS = 400
const REPLY_TYPING_MS = 1500
const POST_REPLY_PAUSE_MS = 2200
const END_PAUSE_MS = 4500

/** How tall the block is once there's a conversation, as Home's grows. */
const CONVERSATION_PX = { narrow: 680, wide: 620 }
// Home's own grow: `EXPAND_EASE` / `EXPAND_SECONDS` in `HomeChatExpand`.
const EXPAND = { duration: 0.4, ease: [0.32, 0.72, 0, 1] as const }

/** As wide as the box, centred: `AgentChat`'s column. */
const COLUMN = 'mx-auto w-full max-w-[720px]'

const PROJECT = 'proj-acme'
const PROJECT_NAME = 'Acme'
const RANGE = `${shortDay(WEEK_AGO_ISO)} – ${shortDay(TODAY_ISO)}, ${TODAY_ISO.slice(0, 4)}`

function shortDay(iso: string) {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
}

function daysOfWeek(): string[] {
  const days: string[] = []
  for (let t = Date.parse(WEEK_AGO_ISO); t <= Date.parse(TODAY_ISO); t += 86_400_000)
    days.push(new Date(t).toISOString().slice(0, 10))
  return days
}

/** The cards the backend would send with each answer, from the demo's numbers. */
function cardsFor(rows: DemoTimeSeriesRow[]): Renderable[][] {
  if (rows.length === 0) return []
  const day = (iso: string, metric: 'revenue') => demoTotal(PROJECT, { from: iso, to: iso }, rows, metric) ?? 0
  const week = { from: WEEK_AGO_ISO, to: TODAY_ISO }
  return [
    // Revenue: Stripe's graph of the week.
    [
      {
        kind: 'chart',
        title: `Revenue · ${PROJECT_NAME}`,
        sublabel: RANGE,
        unit: 'currency',
        series: daysOfWeek().map(iso => ({ label: shortDay(iso), value: day(iso, 'revenue') })),
      },
    ],
    // Traffic: Google Analytics' numbers, side by side.
    [
      {
        kind: 'stat',
        label: `Page views · ${PROJECT_NAME}`,
        value: (demoTotal(PROJECT, week, rows, 'pageviews') ?? 0).toLocaleString('en-US'),
        sublabel: RANGE,
      },
      {
        kind: 'stat',
        label: `Sessions · ${PROJECT_NAME}`,
        value: sumColumn(rows, WEEK_AGO_ISO, TODAY_ISO, 'acme_ga_sessions').toLocaleString('en-US'),
        sublabel: RANGE,
      },
    ],
  ]
}

/** The whole conversation, finished: what shows when motion is reduced. */
function finished(cards: Renderable[][]): Msg[] {
  return DEMO_SCRIPT.flatMap((line, i) => [
    { id: `q${i}`, role: 'user' as const, content: line.q },
    { id: `a${i}`, role: 'assistant' as const, content: line.a, renderables: cards[i] },
  ])
}

export function AgentModeShowcase() {
  const reduceMotion = useReducedMotion()
  const root = useRef<HTMLDivElement | null>(null)
  const list = useRef<HTMLDivElement | null>(null)
  const visible = useRef(false)

  const [rows, setRows] = useState<DemoTimeSeriesRow[]>([])
  const [seen, setSeen] = useState(false)
  const [messages, setMessages] = useState<Msg[]>([])
  const [question, setQuestion] = useState('')
  const [waiting, setWaiting] = useState(false)
  const [narrow, setNarrow] = useState(false)

  useEffect(() => {
    let alive = true
    void loadDemoTimeSeries().then(r => {
      if (alive) setRows(r)
    })
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    const query = window.matchMedia('(max-width: 767px)')
    const update = () => setNarrow(query.matches)
    update()
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])

  // Plays while a good part of it is on screen, waits while it isn't.
  useEffect(() => {
    const el = root.current
    if (!el) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        visible.current = !!entry?.isIntersecting
        if (entry?.isIntersecting) setSeen(true)
      },
      { threshold: 0.3 },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // Scrolling stays inside the message list: `scrollIntoView` would move the page.
  useEffect(() => {
    const el = list.current
    el?.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  }, [messages, waiting])

  const cards = rows.length > 0 ? cardsFor(rows) : null
  const ready = seen && cards !== null && reduceMotion === false

  useEffect(() => {
    if (!ready) return
    let cancelled = false
    const STEP = 40
    // Counts time only while on screen.
    const wait = async (ms: number) => {
      let left = ms
      while (left > 0) {
        await new Promise(r => setTimeout(r, STEP))
        if (cancelled) throw new Error('stopped')
        if (visible.current) left -= STEP
      }
    }

    const play = async () => {
      for (;;) {
        setMessages([])
        setQuestion('')
        setWaiting(false)
        await wait(START_MS)
        for (const [i, line] of DEMO_SCRIPT.entries()) {
          for (let chars = 1; chars <= line.q.length; chars++) {
            setQuestion(line.q.slice(0, chars))
            await wait(TYPING_CHAR_MS)
          }
          await wait(POST_TYPE_PAUSE_MS)
          setQuestion('')
          setMessages(prev => [...prev, { id: `q${i}`, role: 'user', content: line.q }])
          setWaiting(true)
          await wait(REPLY_TYPING_MS)
          setWaiting(false)
          setMessages(prev => [
            ...prev,
            { id: `a${i}`, role: 'assistant', content: line.a, renderables: cards[i] },
          ])
          await wait(POST_REPLY_PAUSE_MS)
        }
        await wait(END_PAUSE_MS - POST_REPLY_PAUSE_MS)
      }
    }
    play().catch(() => {})
    return () => {
      cancelled = true
    }
    // `cards` follows `rows`, which only arrive once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready])

  const shown = reduceMotion && cards ? finished(cards) : messages
  const empty = shown.length === 0
  const conversationPx = narrow ? CONVERSATION_PX.narrow : CONVERSATION_PX.wide

  const box = (rows: number) => (
    <ChatBox value={question} onChange={() => {}} onAsk={() => {}} rows={rows} playing footer={<McpServers />} />
  )
  const note = (
    <p className="text-center text-xs text-muted-foreground">
      Answers come from your connected tools and can be wrong. Double-check anything important.
    </p>
  )

  return (
    <motion.div
      ref={root}
      inert
      initial={false}
      animate={{ height: empty ? 'auto' : conversationPx }}
      transition={reduceMotion ? { duration: 0 } : EXPAND}
      className={cn(
        '@container flex flex-col overflow-hidden p-4 md:p-6 lg:p-8',
        // The conversation starts near the top, as on Home.
        !empty && 'pt-3 md:pt-4 lg:pt-5',
      )}
    >
      {empty ? (
        <div className={cn(COLUMN, 'flex flex-col items-center gap-4 py-2 md:py-4')}>
          <h3 className="text-center text-[22px] leading-8 font-semibold tracking-[-0.02em] text-foreground md:text-[26px] md:leading-9">
            Ask anything about your projects
          </h3>
          {box(5)}
          {note}
          <QuestionPills items={DEMO_STARTERS.map(s => ({ label: s.short, onClick: () => {} }))} />
        </div>
      ) : (
        <>
          <div ref={list} className="-mx-2 min-h-0 flex-1 overflow-y-auto px-2">
            <div className={cn(COLUMN, 'space-y-3 py-2')}>
              {shown.map(m => (
                <ChatMessage key={m.id} message={m} />
              ))}
              {waiting && <ChatTypingIndicator />}
            </div>
          </div>
          <div className={cn(COLUMN, 'flex shrink-0 flex-col gap-2.5 pt-3')}>
            {box(3)}
            {note}
          </div>
        </>
      )}
    </motion.div>
  )
}

/**
 * How the chat's `McpButton` looks with two servers added. That one reads the
 * dashboard's connections and opens its panel, neither of which exists here.
 */
function McpServers() {
  return <McpButtonLook count={2} tabIndex={-1} />
}
