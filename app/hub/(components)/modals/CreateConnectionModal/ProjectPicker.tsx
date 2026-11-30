'use client'

/** Project scope dropdown shown at the top of each Create Connection step. */
import { Check, CaretDown, Stack } from '@phosphor-icons/react'
import { ProjectIcon } from '@/app/hub/(components)/icons/ProjectIcon'
import type { Project } from '@/types/project'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

// ── Project picker ─────────────────────────────────────────────────────────

// Shows up at the top of the modal across every view. The chosen value is
// threaded into every createConnection(...) call below. Default is "Common"
// (projectId = null) — shared across every project this user owns. OAuth
// integrations (Calendly / GA / Stripe Connect) always land in Common for now
// because the OAuth redirect flow doesn't carry this value; the user can
// reassign via the always-visible button on the connection row afterwards.
export function ProjectPicker({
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
  const label = selected?.name ?? 'Common (shared across projects)'

  return (
    <div className="inline-flex flex-col gap-1.5">
      <label className="text-xs font-medium text-muted-foreground">Project</label>
      <DropdownMenu>
        <DropdownMenuTrigger
          disabled={disabled}
          // Compact, content-sized trigger — full-width felt like a form
          // field; this is just a project switcher and should sit small in
          // the corner.
          className="inline-flex w-auto max-w-[280px] items-center gap-2 rounded-md bg-muted/40 px-2.5 py-1.5 text-left text-[12px] font-medium text-foreground transition-colors hover:bg-muted disabled:opacity-60"
        >
          {selected ? (
            <ProjectIcon websiteUrl={selected.websiteUrl} size={12} pill={false} className="text-muted-foreground" />
          ) : (
            <Stack size={12} weight="bold" className="shrink-0 text-muted-foreground" />
          )}
          <span className="flex-1 truncate">{label}</span>
          <CaretDown size={9} weight="bold" className="shrink-0 text-muted-foreground" />
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="start"
          className="w-[var(--radix-dropdown-menu-trigger-width,260px)] min-w-[260px]"
        >
          <DropdownMenuItem onClick={() => onChange(null)} className="gap-2 text-sm">
            <span className="w-4 shrink-0">
              {value === null && <Check size={12} weight="bold" />}
            </span>
            <Stack size={14} weight="bold" className="shrink-0 text-muted-foreground" />
            <span className="flex-1">Common (shared across projects)</span>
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
                <ProjectIcon websiteUrl={p.websiteUrl} size={14} pill={false} className="text-muted-foreground" />
                <span className="flex-1 truncate">{p.name}</span>
              </DropdownMenuItem>
            ))
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
