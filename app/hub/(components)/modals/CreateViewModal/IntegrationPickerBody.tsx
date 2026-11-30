/** Body of the Create View root page: one section of view bars per available integration. */
import { Plus } from '@phosphor-icons/react'
import type { ViewOption } from '@/constants/viewOptions'
import { CONNECTION_DISPLAY_NAMES } from '@/constants/connectionLabels'
import type { Connection } from '@/types/connection'
import { ViewPickerBar } from '../(components)/ViewPickerBar'
import { iconTypeForIntegration, viewOptionsForIntegration } from './integrations'

export function IntegrationPickerBody({
  integrationKeys,
  connectionsByIntegration,
  tracking,
  canCreate,
  overviewAlreadyExists,
  handlePickViewOption,
  onNewConnection,
}: {
  integrationKeys: string[]
  connectionsByIntegration: Map<string, Connection[]>
  tracking: boolean
  canCreate: boolean
  overviewAlreadyExists: boolean
  handlePickViewOption: (integration: string, option: ViewOption) => void
  onNewConnection: () => void
}) {
  return (
    <div className="space-y-5">
      {integrationKeys.map(integration => {
        const opts = viewOptionsForIntegration(integration)
        if (opts.length === 0) return null

        const connList =
          integration === 'composite' ? [] : (connectionsByIntegration.get(integration) ?? [])
        // Composite is connection-less; everything else needs a
        // connection of the right type.
        const integrationAvailable = integration === 'composite' || connList.length > 0
        if (!integrationAvailable) return null

        const sectionLabel = CONNECTION_DISPLAY_NAMES[integration] ?? integration

        return (
          <section key={integration}>
            <p className="mb-2 text-[11.5px] font-medium uppercase tracking-wide text-muted-foreground">
              {sectionLabel}
              {integration !== 'composite' && connList.length > 1 && (
                // We used to hint "saves to {first connection name}"
                // here as a band-aid for the silent connList[0]
                // binding. Now that clicking a bar with 2+
                // matching connections opens the picker sub-page,
                // the hint shifts from "FYI it'll go to X" to a
                // promise that the user will get to choose.
                <span className="ml-2 normal-case font-normal text-foreground/60">
                  {connList.length} connections — pick one when you add a view
                </span>
              )}
            </p>
            {/* Bar grid — column count scales with viewport so the
                        bars stay short and scannable instead of stretching
                        full-width on a 16-inch MacBook:
                          base  (mobile)        → 1 col
                          sm    (≥640 px)       → 2
                          lg    (≥1024 px)      → 3
                          xl    (≥1280 px)      → 4   ← typical 16" MacBook
                          2xl   (≥1536 px)      → 5   ← larger desktops
                        Tighter than the previous `lg:grid-cols-3` cap which
                        left every bar uncomfortably long on big screens. */}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
              {opts.map(opt => {
                const isOverview = integration === 'composite' && opt.type === 'project_overview'
                const disabled = tracking || !canCreate || (isOverview && overviewAlreadyExists)
                const badge = isOverview && overviewAlreadyExists ? 'Added' : undefined
                return (
                  <ViewPickerBar
                    key={`${integration}:${opt.type}`}
                    id={`${integration}:${opt.type}`}
                    iconType={iconTypeForIntegration(integration)}
                    name={opt.name}
                    description={opt.desc}
                    modes={opt.modes}
                    disabled={disabled}
                    disabledReason={
                      isOverview && overviewAlreadyExists
                        ? 'Already added to this project'
                        : undefined
                    }
                    badge={badge}
                    onSelect={() => handlePickViewOption(integration, opt)}
                  />
                )
              })}
            </div>
          </section>
        )
      })}

      {/* Empty state — no integrations match the current scope.
                  Render a soft prompt to connect a tool from inside this
                  picker. Always-rendered "+ New connection" CTA below
                  duplicates this; we surface BOTH so the empty state
                  has something to read besides the heading. */}
      {integrationKeys.length === 1 && integrationKeys[0] === 'composite' && (
        <p className="rounded-lg border border-dashed border-foreground/15 bg-card/40 px-4 py-6 text-center text-[12px] text-muted-foreground">
          No integrations connected under this scope.
          <br />
          Connect one to start adding views.
        </p>
      )}

      <div className="rounded-xl border border-dashed border-foreground/15 bg-card/40 px-4 py-4 text-center transition-colors hover:border-foreground/30 hover:bg-card">
        <p className="text-[12.5px] font-medium text-foreground">
          Don&apos;t see what you&apos;re looking for?
        </p>
        <p className="mt-1 text-[11.5px] text-muted-foreground">
          Each integration unlocks its own set of views. Connect another tool to expand the picker.
        </p>
        <button
          type="button"
          onClick={onNewConnection}
          className="mt-3 inline-flex items-center gap-1.5 rounded-md border border-stroke bg-white px-3 py-1.5 text-[12px] font-medium text-foreground shadow-sm transition-colors hover:bg-hover-fill"
        >
          <Plus size={12} weight="bold" />
          New connection
        </button>
      </div>
    </div>
  )
}
