/** Body of the connection-picker sub-page shown when a view type has 2+ matching connections. */
import { Cube } from '@phosphor-icons/react'
import { ConnectionIcon } from '@/app/hub/(components)/connections/(components)/ConnectionIcon'
import { CONNECTION_DISPLAY_NAMES } from '@/constants/connectionLabels'
import type { Connection } from '@/types/connection'
import type { Project } from '@/types/project'
import type { ConnectionPickerStep } from './types'

export function ConnectionPickerBody({
  connectionPickerStep,
  projects,
  handlePickConnection,
}: {
  connectionPickerStep: ConnectionPickerStep
  projects: Project[]
  handlePickConnection: (conn: Connection) => void
}) {
  return (
    <>
      <p className="-mt-1 mb-3 text-xs text-muted-foreground">
        You have {connectionPickerStep.candidates.length}{' '}
        {CONNECTION_DISPLAY_NAMES[connectionPickerStep.integration] ??
          connectionPickerStep.integration}{' '}
        connections. Pick which one this{' '}
        <span className="font-medium text-foreground">{connectionPickerStep.option.name}</span> view
        should read from.
      </p>
      <div className="space-y-1.5">
        {connectionPickerStep.candidates.map(c => {
          // Scope chip mirrors the `TrafficConnectionPicker` row:
          // "Common" for project-unscoped connections, the
          // project's name otherwise. Lets the user tell two
          // PostHogs apart when their `name`s are similar.
          const scopeLabel =
            c.projectId == null
              ? 'Common'
              : (projects.find(p => p.id === c.projectId)?.name ?? 'Other project')
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => handlePickConnection(c)}
              className="flex w-full items-center gap-3 rounded-md border border-stroke bg-card px-3 py-2.5 text-left transition-colors hover:border-foreground/30 cursor-pointer"
            >
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted/60">
                <ConnectionIcon type={c.type} size={22} className="text-muted-foreground/85" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{c.name}</p>
                <p className="mt-0.5 inline-flex items-center gap-1 text-[10px] text-muted-foreground">
                  <Cube size={9} weight="bold" />
                  {scopeLabel}
                </p>
              </div>
            </button>
          )
        })}
      </div>
    </>
  )
}
