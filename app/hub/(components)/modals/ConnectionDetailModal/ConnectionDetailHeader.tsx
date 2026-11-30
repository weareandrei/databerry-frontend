'use client'

/** Connection detail header parts: logo/name/created cluster and the compact project picker. */
import { CaretDown, Check, Cube } from '@phosphor-icons/react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { IconBadge } from '@/components/ui/IconBadge'
import { ConnectionIcon } from '@/app/hub/(components)/connections/(components)/ConnectionIcon'
import type { Connection } from '@/types/connection'
import type { Project } from '@/types/project'

// ───────────────────────────────────────────────────────────────────────────
// Header parts
// ───────────────────────────────────────────────────────────────────────────

/** "logo + name + created" cluster on the left of the header. */
export function ConnectionHeaderLeft({ connection }: { connection: Connection }) {
  const created = new Date(connection.createdAt)
  const createdLabel = `Created ${created.toLocaleDateString(undefined, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })}`
  return (
    <div className="flex items-center gap-3 min-w-0">
      <IconBadge size={36}>
        <ConnectionIcon type={connection.type} size={18} />
      </IconBadge>
      <div className="min-w-0">
        <p className="truncate text-base font-semibold tracking-tight">{connection.name}</p>
        <p className="truncate text-xs text-muted-foreground">{createdLabel}</p>
      </div>
    </div>
  )
}

/** Compact project picker — same shape as `CreateConnectionModal.ProjectPicker`,
 *  redesigned to fit the header right slot. Renders a dropdown of available
 *  projects + a "Common (shared)" option. */
export function HeaderProjectPicker({
  projects,
  value,
  onChange,
  disabled,
}: {
  projects: Project[]
  value: string | null
  onChange: (id: string | null) => void
  disabled?: boolean
}) {
  const selected = value ? projects.find(p => p.id === value) : null
  const label = selected?.name ?? 'Common'

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        disabled={disabled}
        className="inline-flex items-center gap-1.5 rounded-md border border-stroke bg-white px-2.5 py-1.5 text-[12px] font-medium text-foreground shadow-sm transition-colors hover:bg-hover-fill disabled:opacity-60"
      >
        <Cube size={11} weight="bold" className="shrink-0 text-muted-foreground" />
        <span className="max-w-[140px] truncate">{label}</span>
        <CaretDown size={9} weight="bold" className="shrink-0 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-[220px]">
        <DropdownMenuItem onClick={() => onChange(null)} className="gap-2 text-sm">
          <span className="w-4 shrink-0">
            {value === null && <Check size={12} weight="bold" />}
          </span>
          <span className="flex-1">Common (shared)</span>
        </DropdownMenuItem>
        {projects.length === 0 ? (
          <DropdownMenuItem disabled className="text-xs text-subtle">
            No projects yet.
          </DropdownMenuItem>
        ) : (
          projects.map(p => (
            <DropdownMenuItem key={p.id} onClick={() => onChange(p.id)} className="gap-2 text-sm">
              <span className="w-4 shrink-0">
                {value === p.id && <Check size={12} weight="bold" />}
              </span>
              <Cube size={11} weight="bold" className="shrink-0 text-muted-foreground" />
              <span className="flex-1 truncate">{p.name}</span>
            </DropdownMenuItem>
          ))
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
