'use client'

import type { Tool } from '@/constants/tools'
import { PanelRow, PanelHeading, PanelLogo, PanelRowText } from './PanelParts'

/** The tools that can still be connected. */
export function ToolGrid({
  title,
  tools,
  onPick,
}: {
  title: string
  tools: readonly Tool[]
  onPick: (tool: Tool) => void
}) {
  if (tools.length === 0) return null
  return (
    <section>
      <PanelHeading>{title}</PanelHeading>
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {tools.map(tool => (
          <li key={tool.type} className="flex">
            <PanelRow onClick={() => onPick(tool)}>
              <PanelLogo type={tool.type} />
              <PanelRowText title={tool.name} note={tool.gives} />
            </PanelRow>
          </li>
        ))}
      </ul>
    </section>
  )
}
