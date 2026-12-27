'use client'

/**
 * /onboarding — the first-run flow for fresh accounts.
 *
 *   1. Welcome              — set expectations ("a few minutes").
 *   2. Your project         — name + optional website URL; creates
 *      the project everything else gets assigned to.
 *   3. Connect your tools   — multi-select, then a per-tool
 *      "Connecting <tool>" sequence using the SHARED connection
 *      forms + flows (same code as the dashboard modal).
 *   4. Add data views       — multi-select starter views.
 *
 * Lives OUTSIDE /hub on purpose: the hub layout brings the sidebar,
 * cream background and dashboard providers — none of which belong
 * here. The route relationship is enforced by `<OnboardingGate>` in
 * the hub layout: any /hub visit with `onboarding_complete = false`
 * bounces back here.
 *
 * RESUMABILITY: progress (step, selections, connect queue position)
 * persists to localStorage. Two reasons:
 *   - OAuth tools (Google Analytics, Sentry) NAVIGATE AWAY to a
 *     consent screen and land back here (`returnTo=/onboarding`),
 *     and the saved state resumes the sequence right after the
 *     OAuth tool instead of restarting at Welcome.
 *   - Closing the tab mid-flow resumes where they left off.
 * The saved state is cleared on finish/skip. Per-tool credentials
 * (API keys) are intentionally NOT persisted — only flow position.
 * See `useOnboardingProgress` for the persistence + verified-resume.
 *
 * PROJECT: created on the "Your project" step with the name +
 * website the user typed (or lazily at tools-continue / Finish for
 * older in-flight progress). EVERYTHING is assigned to it — manual
 * connections (PostHog/Stripe) are created project-scoped directly;
 * OAuth ones (GA/Sentry) pass `projectId` to the OAuth start (with
 * `returnTo=/onboarding`), and any that still landed as Common get
 * re-scoped at Finish; all created views live in it. Plan limits
 * are NOT enforced in onboarding (fresh accounts, nothing to abuse —
 * the dashboard modal still enforces for everyone after).
 *
 * Exit paths (both mark `onboarding_complete = true` in the DB):
 *   - "Skip onboarding" → ONBOARDING_SKIPPED { step } → /hub/home
 *   - "Finish"          → creates every selected view (ensuring a
 *     project exists first), then ONBOARDING_FINISHED
 *     { tools, views, viewsCreated } → /hub/home.
 *     See `handleFinish` for the failure stance: view-creation
 *     errors toast and proceed; they never trap the user here.
 */

import { SkeletonBlock } from '@/app/hub/(components)/widgets/(components)/WidgetSkeleton'
import { CanvasBackground } from '@/app/(components)/CanvasBackground'
import { PhoneBezel } from '@/app/(components)/PhoneBezel'
import { PosthogEventPickerDialog } from '@/app/hub/(components)/widgets/(components)/PosthogEventPickerDialog'
import { OAuthReturnHandler } from '@/app/hub/(components)/gates/OAuthReturnHandler'
import { useOnboardingFlow } from './useOnboardingFlow'
import { OnboardingTopBar } from './(components)/OnboardingTopBar'
import { WelcomeStep } from './(components)/WelcomeStep'
import { ProjectStep } from './(components)/ProjectStep'
import { ToolsStep } from './(components)/ToolsStep'
import { ConnectingStep } from './(components)/ConnectingStep'
import { ViewsStep } from './(components)/ViewsStep'
import { PropertyStep } from './(components)/PropertyStep'
import { OptionsLoading } from './(components)/OnboardingControls'

export default function OnboardingPage() {
  const {
    signOut,
    restoring,
    step,
    setStep,
    activeIdx,
    projectName,
    setProjectName,
    projectWebsiteUrl,
    setProjectWebsiteUrl,
    busy,
    submitting,
    handleStart,
    handleSkip,
    handleProjectContinue,
    selectedTools,
    onToggleTool,
    handleToolsContinue,
    currentTool,
    queue,
    queueIndex,
    resetToolForms,
    advanceQueue,
    phProjects,
    phSelectedId,
    setPhSelectedId,
    phKey,
    setPhKey,
    phHost,
    setPhHost,
    phError,
    handlePosthogDone,
    stripeName,
    setStripeName,
    stripeKey,
    setStripeKey,
    stripeError,
    handleStripeDone,
    handleOAuthConnect,
    connectedTypes,
    visibleSections,
    missingTools,
    connectTool,
    selectedViews,
    setSelectedViews,
    pickedEventName,
    setPickedEventName,
    onToggleView,
    handleFinish,
    eventPickerOpen,
    setEventPickerOpen,
    posthogConnId,
    propertyConnectionId,
    setPropertyConnectionId,
  } = useOnboardingFlow()

  return (
    <div className="relative min-h-screen w-full flex flex-col overflow-hidden">
      <CanvasBackground />
      <PhoneBezel />

      {/* ── Top bar — the landing page's notch, same component
            (`NotchBar` from navbar.tsx), wider to fit the step
            indicators. Content: logo · steps · sign out. ───────── */}
      <OnboardingTopBar activeIdx={activeIdx} signOut={signOut} />

      {/* ── Centered glass card ─────────────────────────────────── */}
      <div className="relative z-10 flex flex-1 items-center justify-center px-4 md:px-6 min-h-screen py-24">
        {/* Glass wrapper capped at 85vh — tall content (the PostHog
            instructions) scrolls INSIDE the white window instead of
            growing the card past the viewport. `min-h-[min(...)]`
            keeps the card pleasantly tall on short steps (Welcome)
            while still fitting small screens. */}
        <div className="rounded-2xl border-2 border-white shadow-[0_0_48px_8px_rgba(0,0,0,0.08)] overflow-hidden w-full max-w-4xl max-h-[85vh] min-h-[min(560px,85vh)] flex flex-col">
          <div className="bg-white/35 backdrop-blur-sm p-3 md:p-4 flex-1 min-h-0 flex flex-col">
            {/* The scroll container. Step content centers via the
                inner min-h-full wrapper so short steps still sit in
                the middle of the card. */}
            {/* Scroll container is a flex COLUMN so the centering
                wrapper below can `flex-1` to its full height —
                `min-h-full` (percentage min-height) resolves
                unreliably inside overflow containers and left short
                steps (Welcome) pinned to the top instead of
                vertically centered. With flex-1: short content
                stretches the wrapper → centered; tall content keeps
                its natural height → scrolls from the top, never
                clipped. */}
            <div className="bg-white rounded-xl px-5 md:px-10 py-10 md:py-14 flex-1 min-h-0 overflow-y-auto flex flex-col">
              <div className="flex-1 w-full flex flex-col items-center justify-center">
              {/* While the restore decides the real step, show a quiet
                  loading row instead of the (possibly wrong) Welcome
                  step — `step`'s initial value is just a useState
                  default, not the truth. */}
              {restoring && (
                <div aria-busy className="flex w-full flex-col items-center gap-3">
                  <span className="sr-only">Loading</span>
                  <SkeletonBlock className="h-9 w-72 max-w-full" />
                  <SkeletonBlock className="h-4 w-80 max-w-full" />
                  <div className="mt-6 w-full max-w-xl">
                    <OptionsLoading />
                  </div>
                </div>
              )}

              {/* Back from Google with several properties: which one, before
                  the flow carries on where it left off. */}
              {!restoring && propertyConnectionId ? (
                <PropertyStep
                  connectionId={propertyConnectionId}
                  onDone={() => setPropertyConnectionId(null)}
                />
              ) : (
                <>
                  {!restoring && step === 'welcome' && (
                    <WelcomeStep
                      onStart={handleStart}
                      onSkip={() => void handleSkip()}
                      submitting={submitting}
                    />
                  )}

                  {!restoring && step === 'project' && (
                    <ProjectStep
                      name={projectName}
                      websiteUrl={projectWebsiteUrl}
                      onNameChange={setProjectName}
                      onWebsiteUrlChange={setProjectWebsiteUrl}
                      busy={busy}
                      submitting={submitting}
                      onContinue={() => void handleProjectContinue()}
                      onSkip={() => void handleSkip()}
                    />
                  )}

                  {step === 'tools' && (
                    <ToolsStep
                      selectedTools={selectedTools}
                      onToggleTool={onToggleTool}
                      busy={busy}
                      submitting={submitting}
                      onContinue={() => void handleToolsContinue()}
                      onSkip={() => void handleSkip()}
                    />
                  )}

                  {step === 'connecting' && currentTool && (
                    <ConnectingStep
                      tool={currentTool}
                      position={queueIndex + 1}
                      total={queue.length}
                      busy={busy}
                      onBack={() => {
                        resetToolForms()
                        setStep('tools')
                      }}
                      onSkipTool={advanceQueue}
                      posthog={{
                        projects: phProjects,
                        selectedId: phSelectedId,
                        onSelect: setPhSelectedId,
                        apiKey: phKey,
                        host: phHost,
                        error: phError,
                        onApiKeyChange: setPhKey,
                        onHostChange: setPhHost,
                        onDone: () => void handlePosthogDone(),
                      }}
                      stripe={{
                        name: stripeName,
                        apiKey: stripeKey,
                        error: stripeError,
                        onNameChange: setStripeName,
                        onApiKeyChange: setStripeKey,
                        onDone: () => void handleStripeDone(),
                      }}
                      onOAuthConnect={type => void handleOAuthConnect(type)}
                    />
                  )}

                  {step === 'views' && (
                    <ViewsStep
                      loading={connectedTypes === null}
                      sections={visibleSections}
                      missingTools={missingTools}
                      onConnect={connectTool}
                      selectedViews={selectedViews}
                      pickedEventName={pickedEventName}
                      onToggleView={onToggleView}
                      submitting={submitting}
                      onFinish={() => void handleFinish()}
                      onSkip={() => void handleSkip()}
                    />
                  )}
                </>
              )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* OAuth tools start with `returnTo=/onboarding`, so the callback
          lands here: error toasts (success is announced by the resume
          logic in `useOnboardingProgress`, hence `quietSuccess`). The
          Google property question is asked in the card above, hence
          `inPage`. */}
      <OAuthReturnHandler quietSuccess inPage />

      {/* "Track event" picker — the SAME centered dialog the
          project-overview chart uses for PostHog → Event count, so
          the interaction (search, cards, single-select) is identical
          across surfaces. The row in the views grid is only marked
          selected once an event is confirmed here. */}
      <PosthogEventPickerDialog
        open={eventPickerOpen}
        onOpenChange={setEventPickerOpen}
        connectionId={posthogConnId}
        initialEventName={pickedEventName}
        onConfirm={name => {
          setPickedEventName(name)
          setSelectedViews(prev => {
            const next = new Set(prev)
            next.add('daily_counter')
            return next
          })
        }}
      />
    </div>
  )
}
