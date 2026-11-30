'use client'

import { ConnectionIcon } from '@/app/hub/(components)/connections/(components)/ConnectionIcon'
import { IntegrationGrid } from '@/components/ui/IntegrationGrid'
import { BottomDialog, type BottomDialogPageSlotContext } from '@/components/ui/Dialog'
import { HeaderSaveCancel } from '../(components)/HeaderSaveCancel'
// Connection forms + flow logic are SHARED now (also used by the
// /onboarding sequence) — the modal renders the forms and wires
// their submit handlers to the flow lib + the Redux-aware
// `connections.createConnection`.
import {
  PostHogForm,
  PostHogProjectSelectForm,
  StripeManualForm,
  VercelTokenForm,
  VercelProjectSelectForm,
  WebhookForm,
} from '@/components/connections/ConnectionForms'
import { INTEGRATIONS } from './integrations'
import { useCreateConnectionFlow } from './useCreateConnectionFlow'
import { ProjectPicker } from './ProjectPicker'
import { WebhookCreatedView } from './WebhookCreatedView'
import { StripeChooseView } from './StripeChooseView'
import { VercelCreatedView } from './VercelCreatedView'

// Form components in this file are now CONTROLLED — they own no state
// of their own. The `CreateConnectionModal` parent holds the values
// and the submit handlers, then renders `<HeaderSaveCancel>` in the
// dialog's top-right slot. This swap is what made the create-connection
// flow visually consistent with the create-view and connection-detail
// dialogs (every form-bearing bottom dialog now uses the same top-right
// save/cancel cluster).

export function CreateConnectionModal() {
  const {
    connections,
    projectsCtx,
    view,
    setView,
    projectId,
    setProjectId,
    webhookCreated,
    posthogApiKey,
    setPosthogApiKey,
    posthogHost,
    setPosthogHost,
    posthogProjects,
    posthogSelectedProjectId,
    setPosthogSelectedProjectId,
    posthogError,
    webhookName,
    setWebhookName,
    webhookError,
    stripeManualName,
    setStripeManualName,
    stripeManualKey,
    setStripeManualKey,
    stripeManualError,
    vercelToken,
    setVercelToken,
    vercelProjects,
    vercelSelectedId,
    setVercelSelectedId,
    vercelError,
    vercelDrainUrl,
    submitting,
    handleOpenChange,
    handleConnect,
    handleVercelFetchProjects,
    handleVercelConnect,
    handleStripeOAuth,
    handleStripeManualConnect,
    handlePostHogFetchProjects,
    handlePostHogConnect,
    handleWebhookConnect,
    backToList,
    backToStripeChoose,
    backToVercelToken,
    dirty,
  } = useCreateConnectionFlow()

  // Project picker shows on every step where the connection hasn't been
  // created yet — i.e. everything except the final "credentials shown once"
  // pages. Pulled out so each Page can include or exclude it cleanly.
  // Setup forms take it as `leading` (top of their fields column, level
  // with the guide); other pages render `projectPickerEl` above themselves.
  const projectPicker = (
    <ProjectPicker projects={projectsCtx.projects} value={projectId} onChange={setProjectId} />
  )
  const projectPickerEl =
    view !== 'webhook-created' && view !== 'vercel-created' ? (
      <div className="mb-4">{projectPicker}</div>
    ) : null

  return (
    <BottomDialog open={connections.isModalOpen} onOpenChange={handleOpenChange} dirty={dirty}>
      {view === 'list' && (
        <BottomDialog.Page title="Add a connection">
          {projectPickerEl}
          <IntegrationGrid items={INTEGRATIONS} onSelect={handleConnect} />
        </BottomDialog.Page>
      )}

      {view === 'posthog-form' && (
        <BottomDialog.Page
          title="PostHog"
          titleIcon={<ConnectionIcon type="posthog" size={22} />}
          pageKey="posthog-form"
          onBack={backToList}
          headerRight={(ctx: BottomDialogPageSlotContext) => (
            // Step 1 → "Continue" (not "Connect"): we still have to
            // fetch the project list before the connection is real.
            // Mirror the Vercel two-step flow (`vercel-token` → fetch
            // → `vercel-project-select`).
            <HeaderSaveCancel
              onSave={handlePostHogFetchProjects}
              onCancel={backToList}
              saving={submitting}
              disabled={!posthogApiKey.trim() || !posthogHost}
              bounce={ctx.bounce}
              saveLabel="Continue"
              savingLabel="Loading…"
            />
          )}
        >
          <PostHogForm
            leading={projectPicker}
            apiKey={posthogApiKey}
            host={posthogHost}
            error={posthogError}
            onApiKeyChange={setPosthogApiKey}
            onHostChange={setPosthogHost}
          />
        </BottomDialog.Page>
      )}

      {view === 'posthog-project-select' && (
        <BottomDialog.Page
          title="Pick a PostHog project"
          titleIcon={<ConnectionIcon type="posthog" size={22} />}
          pageKey="posthog-project-select"
          onBack={() => setView('posthog-form')}
          headerRight={(ctx: BottomDialogPageSlotContext) => (
            <HeaderSaveCancel
              onSave={handlePostHogConnect}
              onCancel={backToList}
              saving={submitting}
              disabled={!posthogSelectedProjectId}
              bounce={ctx.bounce}
              saveLabel="Connect"
              savingLabel="Connecting…"
            />
          )}
        >
          {projectPickerEl}
          <PostHogProjectSelectForm
            projects={posthogProjects}
            selectedId={posthogSelectedProjectId}
            onSelect={setPosthogSelectedProjectId}
            error={posthogError}
          />
        </BottomDialog.Page>
      )}

      {view === 'stripe-choose' && (
        <BottomDialog.Page
          title="Stripe"
          titleIcon={<ConnectionIcon type="stripe" size={22} />}
          onBack={backToList}
        >
          {projectPickerEl}
          <StripeChooseView
            onOAuth={handleStripeOAuth}
            onManual={() => setView('stripe-manual-form')}
          />
        </BottomDialog.Page>
      )}

      {view === 'stripe-manual-form' && (
        <BottomDialog.Page
          title="Stripe (API key)"
          titleIcon={<ConnectionIcon type="stripe" size={22} />}
          pageKey="stripe-manual-form"
          onBack={backToStripeChoose}
          headerRight={(ctx: BottomDialogPageSlotContext) => (
            <HeaderSaveCancel
              onSave={handleStripeManualConnect}
              onCancel={backToStripeChoose}
              saving={submitting}
              disabled={!stripeManualKey.trim()}
              bounce={ctx.bounce}
              saveLabel="Connect"
              savingLabel="Connecting…"
            />
          )}
        >
          <StripeManualForm
            leading={projectPicker}
            name={stripeManualName}
            apiKey={stripeManualKey}
            error={stripeManualError}
            onNameChange={setStripeManualName}
            onApiKeyChange={setStripeManualKey}
          />
        </BottomDialog.Page>
      )}

      {view === 'calendly-connecting' && (
        <BottomDialog.Page
          title="Calendly"
          titleIcon={<ConnectionIcon type="calendly" size={22} />}
          onBack={backToList}
        >
          <div className="flex items-center justify-center py-8">
            <p className="text-sm text-muted-foreground">Opening Calendly authorization…</p>
          </div>
        </BottomDialog.Page>
      )}

      {view === 'google-analytics-connecting' && (
        <BottomDialog.Page
          title="Google Analytics"
          titleIcon={<ConnectionIcon type="google_analytics" size={22} />}
          onBack={backToList}
        >
          <div className="flex items-center justify-center py-8">
            <p className="text-sm text-muted-foreground">Opening Google authorization…</p>
          </div>
        </BottomDialog.Page>
      )}

      {view === 'sentry-connecting' && (
        <BottomDialog.Page
          title="Sentry"
          titleIcon={<ConnectionIcon type="sentry" size={22} />}
          onBack={backToList}
        >
          <div className="flex items-center justify-center py-8">
            <p className="text-sm text-muted-foreground">Opening Sentry authorization…</p>
          </div>
        </BottomDialog.Page>
      )}

      {view === 'webhook-form' && (
        <BottomDialog.Page
          title="Custom Webhook"
          titleIcon={<ConnectionIcon type="webhook" size={22} />}
          onBack={backToList}
          headerRight={(ctx: BottomDialogPageSlotContext) => (
            <HeaderSaveCancel
              onSave={handleWebhookConnect}
              onCancel={backToList}
              saving={submitting}
              // Webhook name has a sensible default ("Custom Webhook"),
              // so the form is always submittable.
              bounce={ctx.bounce}
              saveLabel="Create"
              savingLabel="Creating…"
            />
          )}
        >
          <WebhookForm
            leading={projectPicker}
            name={webhookName}
            error={webhookError}
            onNameChange={setWebhookName}
          />
        </BottomDialog.Page>
      )}

      {view === 'webhook-created' && webhookCreated && (
        <BottomDialog.Page title="Webhook ready">
          <p className="-mt-1 mb-3 text-xs text-muted-foreground">
            Save these credentials — shown once.
          </p>
          <WebhookCreatedView info={webhookCreated} onDone={() => handleOpenChange(false)} />
        </BottomDialog.Page>
      )}

      {view === 'vercel-token' && (
        <BottomDialog.Page
          title="Vercel"
          titleIcon={<ConnectionIcon type="vercel" size={22} />}
          onBack={backToList}
          headerRight={(ctx: BottomDialogPageSlotContext) => (
            <HeaderSaveCancel
              onSave={handleVercelFetchProjects}
              onCancel={backToList}
              saving={submitting}
              disabled={!vercelToken.trim()}
              bounce={ctx.bounce}
              saveLabel="Fetch projects"
              savingLabel="Fetching…"
            />
          )}
        >
          <VercelTokenForm
            leading={projectPicker}
            token={vercelToken}
            error={vercelError}
            onTokenChange={setVercelToken}
          />
        </BottomDialog.Page>
      )}

      {view === 'vercel-project-select' && (
        <BottomDialog.Page
          title="Vercel"
          titleIcon={<ConnectionIcon type="vercel" size={22} />}
          pageKey="vercel-project-select"
          onBack={backToVercelToken}
          headerRight={(ctx: BottomDialogPageSlotContext) => (
            <HeaderSaveCancel
              onSave={handleVercelConnect}
              onCancel={backToVercelToken}
              saving={submitting}
              disabled={!vercelSelectedId}
              bounce={ctx.bounce}
              saveLabel="Connect"
              savingLabel="Connecting…"
            />
          )}
        >
          {projectPickerEl}
          <VercelProjectSelectForm
            projects={vercelProjects}
            selectedId={vercelSelectedId}
            error={vercelError}
            onSelect={setVercelSelectedId}
          />
        </BottomDialog.Page>
      )}

      {view === 'vercel-created' && (
        <BottomDialog.Page
          title="Vercel"
          titleIcon={<ConnectionIcon type="vercel" size={22} />}
          pageKey="vercel-created"
        >
          <p className="-mt-1 mb-3 text-xs text-muted-foreground">Set up your log drain.</p>
          <VercelCreatedView drainUrl={vercelDrainUrl} onDone={() => handleOpenChange(false)} />
        </BottomDialog.Page>
      )}
    </BottomDialog>
  )
}
