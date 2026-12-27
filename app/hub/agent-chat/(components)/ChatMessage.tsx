'use client'

/**
 * Per-message bubble. Two variants:
 *
 *  - `role === 'user'`     — right-aligned, brand-coloured pill.
 *  - `role === 'assistant'` — left-aligned plain text with markdown
 *                             rendering. Tool calls (if any) appear
 *                             below as a row of connection chips
 *                             (icon + name) — one chip per distinct
 *                             connection the assistant touched. Click
 *                             a chip to expand and see the params
 *                             that were passed.
 *
 * The markdown component map is deliberately small — no GFM, no
 * syntax highlighter, no math. We're optimising for the actual
 * shapes the assistant emits: bold totals, lists, inline code, and
 * the occasional link.
 */

import ReactMarkdown from 'react-markdown'
import { Warning, ArrowClockwise } from '@phosphor-icons/react'
import type { ChatMessage as Msg } from './types'
import { Renderables } from './Renderables'
import { Pressable } from '@/components/ui/Pressable'

const MARKDOWN_COMPONENTS = {
  p: ({ children }: { children?: React.ReactNode }) => (
    <p className="leading-relaxed">{children}</p>
  ),
  ul: ({ children }: { children?: React.ReactNode }) => (
    <ul className="list-disc pl-5 space-y-1 my-2">{children}</ul>
  ),
  ol: ({ children }: { children?: React.ReactNode }) => (
    <ol className="list-decimal pl-5 space-y-1 my-2">{children}</ol>
  ),
  li: ({ children }: { children?: React.ReactNode }) => (
    <li className="leading-relaxed">{children}</li>
  ),
  code: ({ children }: { children?: React.ReactNode }) => (
    <code className="font-mono text-xs px-1 py-0.5 bg-black/[0.04] rounded text-foreground">
      {children}
    </code>
  ),
  pre: ({ children }: { children?: React.ReactNode }) => (
    <pre className="font-mono text-xs p-3 bg-black/[0.04] rounded overflow-x-auto my-2">
      {children}
    </pre>
  ),
  strong: ({ children }: { children?: React.ReactNode }) => (
    <strong className="font-semibold text-foreground">{children}</strong>
  ),
  a: ({ children, href }: { children?: React.ReactNode; href?: string }) => (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="text-primary underline underline-offset-2 hover:opacity-80"
    >
      {children}
    </a>
  ),
  h1: ({ children }: { children?: React.ReactNode }) => (
    <h3 className="text-base font-semibold text-foreground mt-3 mb-1">{children}</h3>
  ),
  h2: ({ children }: { children?: React.ReactNode }) => (
    <h3 className="text-sm font-semibold text-foreground mt-3 mb-1">{children}</h3>
  ),
  h3: ({ children }: { children?: React.ReactNode }) => (
    <h4 className="text-sm font-semibold text-foreground mt-2 mb-1">{children}</h4>
  ),
}

/** `onRetry`: given to the last message only, when it's a failure. */
export function ChatMessage({ message, onRetry }: { message: Msg; onRetry?: () => void }) {
  if (message.role === 'user') {
    return (
      <div className="flex justify-end">
        <div className="max-w-[75%] bg-primary text-white rounded-2xl rounded-tr-sm px-4 py-2.5 text-sm leading-relaxed shadow-sm whitespace-pre-wrap">
          {message.content}
        </div>
      </div>
    )
  }

  // ── Error variant ─────────────────────────────────────────────
  // Backend reported a failure (Gemini outage, missing API key,
  // network timeout). We render a red bubble + warning icon so
  // the user can't mistake it for the agent's normal output. No
  // tool-trace row, no renderables — error frames carry only the
  // text. Content goes through markdown still so any inline `code`
  // (e.g. an error code) renders sensibly.
  if (message.isError) {
    return (
      <div className="flex justify-start">
        <div
          className="max-w-[85%] flex items-start gap-2 bg-red-50 border border-red-200 text-red-900 rounded-2xl rounded-tl-sm px-4 py-3 shadow-sm text-sm leading-relaxed"
          role="alert"
          aria-live="polite"
        >
          <Warning
            size={16}
            weight="fill"
            className="shrink-0 mt-0.5 text-red-500"
          />
          <div className="flex min-w-0 flex-col items-start gap-2.5">
            <ReactMarkdown components={MARKDOWN_COMPONENTS}>
              {message.content || 'Something went wrong.'}
            </ReactMarkdown>
            {/* Red, like the error it sits in. */}
            {onRetry && (
              <Pressable
                onClick={onRetry}
                className="flex h-8 items-center gap-1.5 rounded-full border border-red-200 bg-white px-3 text-xs font-semibold text-red-900 hover:bg-red-50 focus-visible:ring-red-400"
              >
                <ArrowClockwise size={14} weight="bold" aria-hidden />
                Try again
              </Pressable>
            )}
          </div>
        </div>
      </div>
    )
  }

  // Assistant messages stack three things vertically:
  //   1. Text bubble (capped at 85% to leave room for breathing).
  //   3. Renderable cards (charts, stats, top lists).
  //
  // The renderables column is WIDER than the bubble (`max-w-[640px]`)
  // — small numbers/lists still feel inline, but the line chart gets
  // enough horizontal room to actually read. Pinned to the left edge
  // so it visually anchors to the same side as the bubble.
  return (
    <div className="flex flex-col items-start gap-2">
      <div className="max-w-[85%] text-sm text-foreground space-y-2">
        {/* Assistant bubble — soft grey so it reads as the
            counterweight to the user's brand-coloured pill, with a
            slightly more pronounced rounded shape on the bottom-left
            (mirror of the user bubble's top-right). */}
        <div className="bg-surface border border-stroke rounded-2xl rounded-tl-sm px-4 py-3">
          <ReactMarkdown components={MARKDOWN_COMPONENTS}>
            {message.content || '(no response)'}
          </ReactMarkdown>
        </div>
      </div>
      {message.renderables && message.renderables.length > 0 && (
        <div className="w-full max-w-[640px]">
          <Renderables items={message.renderables} />
        </div>
      )}
    </div>
  )
}

// ── Tool calls ─────────────────────────────────────────────────────
