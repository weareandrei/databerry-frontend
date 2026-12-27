'use client'

// ── Step 4: Add views ───────────────────────────────────────────────────────

import { ConnectionIcon } from '@/app/hub/(components)/connections/(components)/ConnectionIcon'
import { TOOL_LABELS, type ViewSection } from '../constants'
import { Button } from '@/components/ui/button'
import {
  OptionGrid,
  OptionPanel,
  OptionsLoading,
  PrimaryCta,
  SelectableRow,
  SkipLink,
  StepHeading,
} from './OnboardingControls'

export function ViewsStep({
  loading,
  sections,
  missingTools,
  onConnect,
  selectedViews,
  pickedEventName,
  onToggleView,
  submitting,
  onFinish,
  onSkip,
}: {
  /** While it's checked which tools really connected. */
  loading: boolean
  /** Sections to offer, only for tools that connected. */
  sections: ViewSection[]
  /** Tools picked earlier that didn't connect: offered here again. */
  missingTools: string[]
  onConnect: (tool: string) => void
  selectedViews: Set<string>
  pickedEventName: string | null
  onToggleView: (optId: string) => void
  submitting: boolean
  onFinish: () => void
  onSkip: () => void
}) {
  const missing = !loading && missingTools.length > 0
  return (
    <div className="flex w-full flex-col items-center text-center">
      <StepHeading
        title="Add a few views"
        note="They go on your project's page, under its overview. You can change or remove them any time."
      />

      {missing && (
        <OptionPanel className="mt-8 flex flex-col gap-2">
          <p className="px-2 pt-1 text-xs font-medium text-muted-foreground">
            Not connected yet. Connect to add their views.
          </p>
          {missingTools.map(tool => (
            <div
              key={tool}
              className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3 ring-1 ring-stroke"
            >
              <ConnectionIcon type={tool} size={20} />
              <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
                {TOOL_LABELS[tool] ?? tool}
              </span>
              <Button
                variant="dark"
                pill
                onClick={() => onConnect(tool)}
                disabled={submitting}
                className="px-3.5 text-xs"
              >
                Connect
              </Button>
            </div>
          ))}
        </OptionPanel>
      )}

      {/* With tools to connect and nothing connected, the panel above says it all. */}
      <div className={missing && sections.length === 0 ? 'hidden' : `${missing ? 'mt-3' : 'mt-8'} flex w-full justify-center`}>
        {loading ? (
          <OptionsLoading />
        ) : sections.length === 0 ? (
          // Nothing connected: the overview still comes with the project.
          <OptionPanel className="max-w-sm px-5 py-6 text-center">
            <p className="text-sm text-muted-foreground">
              Views unlock as you connect tools. Your project starts with its overview.
            </p>
          </OptionPanel>
        ) : (
          <OptionPanel className="flex flex-col gap-3">
            {sections.map(section => (
              <section key={section.section} aria-label={section.section}>
                <p className="px-2 pt-1 pb-2 text-xs font-medium text-muted-foreground">{section.section}</p>
                <OptionGrid>
                  {section.options.map(opt => (
                    <SelectableRow
                      key={opt.id}
                      iconType={opt.iconType}
                      label={opt.label}
                      // Once picked, it says which event it follows.
                      desc={
                        opt.id === 'daily_counter' && selectedViews.has(opt.id) && pickedEventName
                          ? `Tracking “${pickedEventName}”`
                          : opt.desc
                      }
                      selected={selectedViews.has(opt.id)}
                      onToggle={() => onToggleView(opt.id)}
                    />
                  ))}
                </OptionGrid>
              </section>
            ))}
          </OptionPanel>
        )}
      </div>

      <PrimaryCta
        label={submitting ? 'Finishing…' : 'Finish'}
        onClick={onFinish}
        disabled={submitting}
        className="mt-10"
      />
      <SkipLink label="Skip" onClick={onSkip} disabled={submitting} />
    </div>
  )
}
