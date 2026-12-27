'use client'

import { Check, Globe } from '@phosphor-icons/react'
import { ConnectionIcon } from '@/app/hub/(components)/connections/(components)/ConnectionIcon'
import { KeyTile, type KeyTileGroup } from '@/app/hub/(components)/widgets/overview/KeyTile'
import { Pressable } from '@/components/ui/Pressable'
import { toolOf, type Tool } from '@/constants/tools'
import { cn } from '@/lib/utils'
import { ConnectToolRow, PANEL_SCROLL, PanelButton, PanelFooter, PanelHeading } from './PanelParts'

/** Every tile as it will look, so picking one is choosing by eye. Changes show right away. */
export function KeyTilePicker({
  groups,
  missing,
  picked,
  onToggle,
  onConnect,
  onDone,
  extra,
}: {
  groups: readonly KeyTileGroup[]
  missing: readonly Tool[]
  picked: readonly string[]
  onToggle: (tileId: string) => void
  onConnect: (tool: Tool) => void
  onDone: () => void
  /** More to pick from, after the tiles. */
  extra?: React.ReactNode
}) {
  return (
    <>
      <div className={cn(PANEL_SCROLL, 'flex flex-col gap-8 pt-2')}>
        {groups
          .filter(g => g.tiles.length > 0)
          .map(({ tool, tiles }) => (
            <section key={tool ?? 'website'}>
              <PanelHeading
                icon={tool ? <ConnectionIcon type={tool} size={16} /> : <Globe size={16} aria-hidden />}
              >
                {(tool && toolOf(tool)?.name) ?? 'Your website'}
              </PanelHeading>
              <ul className="flex flex-wrap gap-4">
                {tiles.map(t => {
                  const on = picked.includes(t.id)
                  return (
                    <li key={t.id}>
                      <Pressable
                        aria-pressed={on}
                        aria-label={t.label}
                        onClick={() => onToggle(t.id)}
                        className={cn(
                          'relative block rounded-2xl ring-offset-2 ring-offset-[#2d2d2d]',
                          on ? 'ring-2 ring-primary' : 'ring-1 ring-transparent hover:ring-white/35',
                          'focus-visible:ring-white/70',
                        )}
                      >
                        <KeyTile tile={t} preview />
                        <span
                          aria-hidden
                          className={cn(
                            'absolute -top-2 -right-2 flex size-5 items-center justify-center rounded-full bg-primary text-white',
                            'transition-[opacity,scale] duration-150 ease-out',
                            !on && 'scale-90 opacity-0',
                          )}
                        >
                          <Check size={11} weight="bold" />
                        </span>
                      </Pressable>
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
        {extra}
        {missing.length > 0 && (
          <div className="flex flex-col gap-3">
            {missing.map(tool => (
              <ConnectToolRow key={tool.type} tool={tool} onClick={() => onConnect(tool)} />
            ))}
          </div>
        )}
      </div>
      <PanelFooter note="Revenue and visitors are always shown.">
        <PanelButton onClick={onDone}>Done</PanelButton>
      </PanelFooter>
    </>
  )
}
