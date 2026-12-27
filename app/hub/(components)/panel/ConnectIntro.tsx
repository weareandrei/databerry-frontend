'use client'

import { LockSimple } from '@phosphor-icons/react'
import type { Tool } from '@/constants/tools'
import { PanelLogo, PanelRowText } from './PanelParts'

/** What a tool brings and the few steps it takes to connect it. */
export function ConnectIntro({
  tool,
  steps,
  children,
}: {
  tool: Tool
  steps: readonly React.ReactNode[]
  children?: React.ReactNode
}) {
  return (
    <>
      <div className="flex items-center gap-3.5">
        <PanelLogo type={tool.type} />
        <PanelRowText title={tool.name} note={tool.gives} />
      </div>
      <ol className="flex flex-col gap-3">
        {steps.map((step, i) => (
          <li key={i} className="flex gap-3 text-sm leading-6 text-white/75">
            <span
              aria-hidden
              className="flex size-6 shrink-0 items-center justify-center rounded-full bg-white/10 text-xs font-semibold text-white tabular-nums"
            >
              {i + 1}
            </span>
            <span className="min-w-0">{step}</span>
          </li>
        ))}
      </ol>
      {children}
      <p className="flex items-center gap-2 text-[13px] text-white/60">
        <LockSimple size={14} aria-hidden className="shrink-0" />
        Databerry only reads your data. It never changes anything.
      </p>
    </>
  )
}
