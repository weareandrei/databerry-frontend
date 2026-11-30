'use client'

import { X } from '@phosphor-icons/react'
import { BottomDialog, type BottomDialogPageSlotContext } from '@/components/ui/Dialog'
import { HeaderSaveCancel } from '../(components)/HeaderSaveCancel'
import { DisplayModePicker } from '../(components)/DisplayModePicker'
import { ViewScopePicker } from '../(components)/ViewScopePicker'
import { useCreateViewFlow } from './useCreateViewFlow'
import { EventsStepBody } from './EventsStepBody'
import { WebhookStepBody } from './WebhookStepBody'
import { FunnelStepBody } from './FunnelStepBody'
import { RetentionStepBody } from './RetentionStepBody'
import { ConnectionPickerBody } from './ConnectionPickerBody'
import { IntegrationPickerBody } from './IntegrationPickerBody'

// ── The modal ───────────────────────────────────────────────────────────────

export function CreateViewModal() {
  const {
    widgets,
    connections,
    projects,
    eventsStep,
    setEventsStep,
    webhookStep,
    setWebhookStep,
    funnelStep,
    setFunnelStep,
    retentionStep,
    setRetentionStep,
    displayModeStep,
    setDisplayModeStep,
    connectionPickerStep,
    setConnectionPickerStep,
    selectedEvents,
    setSelectedEvents,
    tracking,
    scope,
    setScope,
    resetSubPages,
    handleOpenChange,
    connectionsByIntegration,
    overviewAlreadyExists,
    handlePickViewOption,
    handlePickConnection,
    handlePickDisplayMode,
    toggleEvent,
    handleTrackEvents,
    updateFunnelStep,
    addFunnelStep,
    removeFunnelStep,
    handleCreateFunnel,
    handleCreateRetention,
    handleCreateWebhookWithField,
    integrationKeys,
    dirty,
    canCreate,
  } = useCreateViewFlow()

  return (
    <BottomDialog open={widgets.isModalOpen} onOpenChange={handleOpenChange} dirty={dirty}>
      {/* Page priority: deepest sub-page wins. Display-mode picker sits
          above the events page so a user mid-pick of a daily_counter
          mode can back out without losing the events context. */}

      {eventsStep && (
        <BottomDialog.Page
          title={`${eventsStep.connectionName} — Event types`}
          pageKey={`events:${eventsStep.connectionId}:${eventsStep.displayMode}`}
          onBack={() => {
            setEventsStep(null)
            setSelectedEvents(new Set())
          }}
          headerRight={(ctx: BottomDialogPageSlotContext) => (
            <HeaderSaveCancel
              onSave={handleTrackEvents}
              onCancel={() => {
                setEventsStep(null)
                setSelectedEvents(new Set())
              }}
              saving={tracking}
              disabled={selectedEvents.size === 0}
              bounce={ctx.bounce}
              saveLabel={
                selectedEvents.size === 0
                  ? 'Track events'
                  : `Track ${selectedEvents.size} event${selectedEvents.size > 1 ? 's' : ''}`
              }
              savingLabel="Tracking…"
            />
          )}
        >
          <EventsStepBody
            eventsStep={eventsStep}
            selectedEvents={selectedEvents}
            toggleEvent={toggleEvent}
          />
        </BottomDialog.Page>
      )}

      {!eventsStep && webhookStep && (
        <BottomDialog.Page
          title={`${webhookStep.connectionName} — ${webhookStep.viewType === 'webhook_gauge' ? 'Gauge' : 'Timeline'}`}
          pageKey={`webhook:${webhookStep.connectionId}:${webhookStep.viewType}`}
          onBack={() => setWebhookStep(null)}
          headerRight={(ctx: BottomDialogPageSlotContext) => (
            <HeaderSaveCancel
              onSave={handleCreateWebhookWithField}
              onCancel={() => setWebhookStep(null)}
              saving={tracking}
              disabled={!webhookStep.field.trim()}
              bounce={ctx.bounce}
              saveLabel="Create view"
              savingLabel="Creating…"
            />
          )}
        >
          <WebhookStepBody webhookStep={webhookStep} setWebhookStep={setWebhookStep} />
        </BottomDialog.Page>
      )}

      {!eventsStep && !webhookStep && funnelStep && (
        <BottomDialog.Page
          title={`${funnelStep.connectionName} — Funnel`}
          pageKey={`funnel:${funnelStep.connectionId}`}
          onBack={() => setFunnelStep(null)}
          headerRight={(ctx: BottomDialogPageSlotContext) => (
            <HeaderSaveCancel
              onSave={handleCreateFunnel}
              onCancel={() => setFunnelStep(null)}
              saving={tracking}
              disabled={funnelStep.steps.filter(s => s.trim().length > 0).length < 2}
              bounce={ctx.bounce}
              saveLabel="Create funnel"
              savingLabel="Creating…"
            />
          )}
        >
          <FunnelStepBody
            funnelStep={funnelStep}
            setFunnelStep={setFunnelStep}
            updateFunnelStep={updateFunnelStep}
            addFunnelStep={addFunnelStep}
            removeFunnelStep={removeFunnelStep}
          />
        </BottomDialog.Page>
      )}

      {!eventsStep && !webhookStep && !funnelStep && retentionStep && (
        <BottomDialog.Page
          title={`${retentionStep.connectionName} — Retention`}
          pageKey={`retention:${retentionStep.connectionId}`}
          onBack={() => setRetentionStep(null)}
          headerRight={(ctx: BottomDialogPageSlotContext) => (
            <HeaderSaveCancel
              onSave={handleCreateRetention}
              onCancel={() => setRetentionStep(null)}
              saving={tracking}
              disabled={!retentionStep.startEvent || !retentionStep.returnEvent}
              bounce={ctx.bounce}
              saveLabel="Create retention view"
              savingLabel="Creating…"
            />
          )}
        >
          <RetentionStepBody retentionStep={retentionStep} setRetentionStep={setRetentionStep} />
        </BottomDialog.Page>
      )}

      {!eventsStep && !webhookStep && !funnelStep && !retentionStep && displayModeStep && (
        <BottomDialog.Page
          title="Pick display mode"
          pageKey={`displayMode:${displayModeStep.viewName}`}
          onBack={() => setDisplayModeStep(null)}
        >
          <DisplayModePicker
            viewName={displayModeStep.viewName}
            modes={displayModeStep.modes}
            onSelect={handlePickDisplayMode}
          />
        </BottomDialog.Page>
      )}

      {/* Connection picker — pushed when the clicked view type has
          2+ matching connections under the current scope. Sits between
          the main picker and the next per-option step (display mode,
          events, etc.) so the user resolves the connection-of-record
          BEFORE answering option-specific questions. Per `BottomDialog`
          page priority, sub-pages above this (events / webhook / funnel
          / retention / displayMode) win — but in practice they never
          co-exist with the connection picker, because once a connection
          is picked `handlePickConnection` clears this state before
          pushing whichever next step is appropriate. */}
      {!eventsStep &&
        !webhookStep &&
        !funnelStep &&
        !retentionStep &&
        !displayModeStep &&
        connectionPickerStep && (
          <BottomDialog.Page
            title="Pick a connection"
            pageKey={`connectionPicker:${connectionPickerStep.integration}:${connectionPickerStep.option.type}`}
            onBack={() => setConnectionPickerStep(null)}
          >
            <ConnectionPickerBody
              connectionPickerStep={connectionPickerStep}
              projects={projects.projects}
              handlePickConnection={handlePickConnection}
            />
          </BottomDialog.Page>
        )}

      {!eventsStep &&
        !webhookStep &&
        !funnelStep &&
        !retentionStep &&
        !displayModeStep &&
        !connectionPickerStep && (
          <BottomDialog.Page
            // Title slot is replaced by the headerLeft cluster (title +
            // subheader stack). Rendering both would put the title in
            // the centered fallback slot, which doesn't compose with our
            // left-aligned header design.
            headerLeft={
              <div className="flex flex-col gap-0.5">
                <h2 className="text-base font-semibold leading-tight">Add data view</h2>
                <p className="text-[12px] leading-snug text-muted-foreground">
                  Pick what data to track. You can change this any time.
                </p>
              </div>
            }
            // The right cluster pairs the scope picker (filter + save
            // target) with a close button. Replacing `headerRight`
            // means we lose the BottomDialog default close, so we
            // render our own — same visual treatment (round white pill
            // with X) — and route it through `widgets.closeModal()` so
            // the BottomDialog `onOpenChange(false)` codepath fires.
            headerRight={
              <div className="flex shrink-0 items-center gap-2">
                <ViewScopePicker
                  scope={scope}
                  onScopeChange={setScope}
                  projects={projects.projects}
                  defaultProjectId={widgets.createViewProjectId}
                />
                <button
                  type="button"
                  onClick={() => {
                    widgets.closeModal()
                    resetSubPages()
                  }}
                  className="inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-stroke bg-white text-foreground shadow-pill transition-colors hover:bg-hover-fill"
                  aria-label="Close"
                >
                  <X size={14} weight="bold" />
                </button>
              </div>
            }
          >
            <IntegrationPickerBody
              integrationKeys={integrationKeys}
              connectionsByIntegration={connectionsByIntegration}
              tracking={tracking}
              canCreate={canCreate}
              overviewAlreadyExists={overviewAlreadyExists}
              handlePickViewOption={handlePickViewOption}
              onNewConnection={() => {
                widgets.closeModal()
                connections.openModal(widgets.createViewFolderId, widgets.createViewProjectId)
              }}
            />
          </BottomDialog.Page>
        )}
    </BottomDialog>
  )
}
