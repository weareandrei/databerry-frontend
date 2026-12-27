'use client'

import type { ViewOption } from '@/constants/viewOptions'
import type { Tool } from '@/constants/tools'
import { cn } from '@/lib/utils'
import {
  ConnectToolRow,
  PanelRow,
  PANEL_SCROLL,
  PanelHeading,
  PanelRowCaret,
  PanelRowText,
} from './PanelParts'

export interface ViewGroup {
  id: string
  title: string
  icon: React.ReactNode
  options: readonly ViewOption[]
}

/** Everything that can be added, per connected tool; then the tools still to connect. */
export function ViewPicker({
  groups,
  missing,
  hasMore,
  busy = false,
  onPick,
  onConnect,
}: {
  groups: readonly ViewGroup[]
  missing: readonly Tool[]
  /** Picking it asks something else first. */
  hasMore: (groupId: string, option: ViewOption) => boolean
  busy?: boolean
  onPick: (groupId: string, option: ViewOption) => void
  onConnect: (tool: Tool) => void
}) {
  return (
    <div className={cn(PANEL_SCROLL, 'flex flex-col gap-8 pt-2')}>
      {groups.map(({ id, title, icon, options }) => (
        <section key={id}>
          <PanelHeading icon={icon}>{title}</PanelHeading>
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {options.map(option => (
              <li key={option.type} className="flex">
                <PanelRow
                  disabled={busy}
                  onClick={() => onPick(id, option)}
                >
                  <PanelRowText title={option.name} note={option.desc} />
                  {hasMore(id, option) && <PanelRowCaret />}
                </PanelRow>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {missing.length > 0 && (
        <div className="flex flex-col gap-3">
          {missing.map(tool => (
            <ConnectToolRow key={tool.type} tool={tool} onClick={() => onConnect(tool)} />
          ))}
        </div>
      )}
    </div>
  )
}
