'use client'

/**
 * "Agent mode" landing section: the heading and subhead, then today's hub
 * chat playing a short conversation by itself (`<AgentModeShowcase>`).
 *
 * The chat sits in one white sheet, the way it sits on the hub's Home
 * (`PAGE_SHEET` in `app/hub/(components)/layout/PageBody.tsx`, with the
 * landing's border and card shadow so it lifts off the section). No fixed
 * height: the sheet is as tall as the chat, which grows once a question is
 * sent, as Home's does.
 */

import { AgentModeShowcase } from '@/app/(components)/AgentModeShowcase'
import { RevealOnScroll } from '@/app/(components)/RevealOnScroll'

export default function AgentModeSection() {
  return (
    // `px-[10vw] py-32` matches FAQ + Features (the calm
    // mid-page sections). `overflow-x-clip` guards against any
    // wide content inside accidentally widening the page.
    //
    // A soft white → light grey → white wash, so the white sheet
    // below reads as a sheet.
    <section
      id="agent-mode"
      className="relative px-4 md:px-[10vw] py-32 bg-gradient-to-b from-white via-surface to-white overflow-x-clip"
    >
      {/* Header cluster — H2 + subhead, centred. */}
      <div className="flex flex-col items-center text-center max-w-3xl mx-auto">
        <RevealOnScroll delay={0} y={16}>
          <h2
            className="text-4xl md:text-5xl font-semibold tracking-tight text-foreground"
            style={{ fontFamily: 'var(--font-bricolage)' }}
          >
            Agent mode
          </h2>
        </RevealOnScroll>

        <RevealOnScroll delay={0.05} y={16}>
          <p
            className="mt-5 text-base leading-relaxed text-muted-foreground max-w-xl"
            style={{ fontFamily: 'var(--font-inter)' }}
          >
            Ask anything about your business in plain English. Agent mode
            routes to the right tool — Stripe, Google Analytics, PostHog,
            or any MCP server you connect — and answers with real data, not
            paragraphs.
          </p>
        </RevealOnScroll>
      </div>

      {/* One white sheet, like the chat's block on Home. */}
      <RevealOnScroll delay={0.1} y={20}>
        <div className="mx-auto mt-14 w-full max-w-4xl rounded-[20px] border border-stroke bg-white shadow-card lg:rounded-[28px]">
          <AgentModeShowcase />
        </div>
      </RevealOnScroll>
    </section>
  )
}
