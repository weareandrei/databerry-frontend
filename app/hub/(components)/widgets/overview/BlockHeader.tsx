import type { ReactNode } from 'react'
import { ConnectionIcon } from '@/app/hub/(components)/connections/(components)/ConnectionIcon'

/** Name of a main block, and which tools its numbers come from. */
export function BlockHeader({
  title,
  sources,
  menu,
}: {
  title: string
  sources: readonly { type: string; name: string }[]
  /** A ⋮ menu, after the tools' icons. */
  menu?: ReactNode
}) {
  const from = `From ${sources.map(s => s.name).join(' and ')}`
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="text-base font-semibold text-foreground">{title}</h2>
      <span className="flex shrink-0 items-center gap-1.5" title={from}>
        {sources.map(s => (
          <ConnectionIcon key={s.type} type={s.type} size={16} />
        ))}
        <span className="sr-only">{from}</span>
        {menu && <span className="ml-1.5 flex">{menu}</span>}
      </span>
    </div>
  )
}
