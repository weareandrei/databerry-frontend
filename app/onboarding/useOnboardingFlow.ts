/** State, side effects and handlers behind the /onboarding flow (see `page.tsx` for the flow overview). */
import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { useAuth } from '@/contexts/AuthContext'
import {
  POSTHOG_HOSTS,
  connectPosthog,
  connectStripeManual,
  fetchPosthogProjects,
  getOAuthUrlFor,
  type OAuthConnectionType,
  type PosthogProjectOption,
} from '@/lib/connections/connectionFlows'
import { ALGORITHM } from '@/lib/api'
import { setAccountData } from '@/lib/queries/account'
import { EVENT, trackEvent } from '@/lib/posthog'
import type { Connection } from '@/types/connection'
import { SIMPLE_VIEW_DEFS, buildViewPayloads } from '@/lib/onboarding/views'
import { activeStepIndex, TOOLS, TOOL_LABELS, VIEW_SECTIONS } from './constants'
import { useOnboardingProgress, saveProgress, clearProgress } from './useOnboardingProgress'

const toggle = (set: Set<string>, value: string): Set<string> => {
  const next = new Set(set)
  if (next.has(value)) next.delete(value)
  else next.add(value)
  return next
}

export function useOnboardingFlow() {
  const router = useRouter()
  const { user, loading: authLoading, signOut } = useAuth()

  // Flow-position state (step, selections, connect-queue position,
  // the lazily-created project, the picked event) + the `restoring`
  // gate all live in the persistence hook — it's exactly what
  // round-trips through localStorage and the OAuth detour.
  const {
    step,
    setStep,
    restoring,
    selectedTools,
    setSelectedTools,
    selectedViews,
    setSelectedViews,
    queue,
    setQueue,
    queueIndex,
    setQueueIndex,
    onbProjectId,
    setOnbProjectId,
    projectName,
    setProjectName,
    projectWebsiteUrl,
    setProjectWebsiteUrl,
    pickedEventName,
    setPickedEventName,
    propertyConnectionId,
    setPropertyConnectionId,
  } = useOnboardingProgress()

  // ── "Track event" picker state (views step) ────────────────────
  // Selecting the daily_counter view opens the same centered
  // PostHog event picker the project-overview chart uses; the
  // picked event becomes the view's `config.eventName` at Finish.
  const [eventPickerOpen, setEventPickerOpen] = useState(false)
  // Latest PostHog connection id — resolved alongside
  // `connectedTypes` when the views step opens; the picker dialog
  // needs it to fetch event definitions.
  const [posthogConnId, setPosthogConnId] = useState<string | null>(null)

  // Per-tool transient form state. Reset when the queue advances.
  // Deliberately NOT persisted to localStorage (credentials).
  const [phKey, setPhKey] = useState('')
  const [phHost, setPhHost] = useState<string>(POSTHOG_HOSTS[0].id)
  const [phError, setPhError] = useState<string | null>(null)
  const [phProjects, setPhProjects] = useState<PosthogProjectOption[] | null>(null)
  const [phSelectedId, setPhSelectedId] = useState('')
  const [stripeName, setStripeName] = useState('Stripe')
  const [stripeKey, setStripeKey] = useState('')
  const [stripeError, setStripeError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const [submitting, setSubmitting] = useState(false)

  // ── Auth guard ─────────────────────────────────────────────────
  useEffect(() => {
    if (!authLoading && !user) router.replace('/login')
  }, [authLoading, user, router])

  /**
   * Resolve (or create) the onboarding project that every connection
   * + view gets assigned to. Prefers the name/website from the
   * "Your project" step; falls back to "New Project" only for older
   * in-flight progress that never hit that step. Reuses
   * `onbProjectId` when already created (idempotent across re-entries
   * and the OAuth round-trip).
   */
  const ensureProject = useCallback(async (): Promise<string> => {
    const name = projectName.trim() || 'New Project'
    const trimmedUrl = projectWebsiteUrl.trim()
    const websiteUrl = trimmedUrl ? trimmedUrl : null
    // An empty draft means it wasn't restored (older saved progress), not
    // that the user cleared it: then an existing project keeps its name
    // and website.
    const draft = projectName.trim() ? { name, websiteUrl } : null

    if (onbProjectId) {
      // Resume path: project already exists — sync name/website in
      // case the user edited the draft before Continuing again.
      if (draft) {
        try {
          await ALGORITHM.updateProject(onbProjectId, draft)
        } catch {
          // Non-fatal — connections/views can still use the existing id.
        }
      }
      return onbProjectId
    }

    const projects = await ALGORITHM.getProjects()
    if (projects[0]) {
      setOnbProjectId(projects[0].id)
      if (draft) {
        try {
          await ALGORITHM.updateProject(projects[0].id, draft)
        } catch {
          /* non-fatal */
        }
      }
      return projects[0].id
    }

    const project = await ALGORITHM.createProject({ name, websiteUrl })
    setOnbProjectId(project.id)
    return project.id
  }, [onbProjectId, projectName, projectWebsiteUrl, setOnbProjectId])

  /**
   * Exit tail shared by skip + finish: write the DB flag FIRST, then
   * navigate — else the hub's OnboardingGate races a stale `false`
   * and bounces straight back here.
   *
   * Also fires a one-shot setup toast here (not in the hub). That
   * keeps it tied to "just left onboarding" rather than
   * `onboarding_complete === true`, which would re-fire on every
   * later login.
   */
  const markCompleteAndExit = async (
    event: typeof EVENT.ONBOARDING_SKIPPED | typeof EVENT.ONBOARDING_FINISHED,
    props: Record<string, unknown>,
    /** Stripe connected: its history is still importing in the background. */
    stripeImporting = false,
  ) => {
    try {
      const account = await ALGORITHM.completeOnboarding()
      // Put the fresh row in the shared account cache before navigating —
      // the hub's OnboardingGate may otherwise read a cached `false` from
      // its earlier redirect here and bounce straight back.
      setAccountData(account)
      trackEvent(event, props)
      clearProgress()
      // The one thing that really takes a while: Stripe's past payments.
      // Everything else (Google, PostHog…) is read live.
      if (stripeImporting) {
        toast.info('Your Stripe history is still coming in. Revenue fills in over the next few minutes.', {
          duration: 10_000,
        })
      }
      router.replace('/hub/home')
      return true
    } catch (err) {
      toast.error(
        err instanceof Error
          ? `Couldn't save your progress — ${err.message}`
          : "Couldn't save your progress",
      )
      return false
    }
  }

  const handleSkip = async () => {
    if (submitting) return
    setSubmitting(true)
    const ok = await markCompleteAndExit(EVENT.ONBOARDING_SKIPPED, { step })
    if (!ok) setSubmitting(false)
  }

  /**
   * Finish = actually CREATE everything the user selected, then mark
   * complete and enter the dashboard.
   *
   * Order of operations and failure stance:
   *   1. Ensure a project exists — usually already created on the
   *      "Your project" step; otherwise create from the saved name
   *      (or "New Project" for older in-flight progress).
   *   2. Resolve connections FRESH from the API (not component
   *      state) — the OAuth detour (GA/Sentry) remounts the page, so
   *      anything created earlier in the sequence only reliably
   *      exists server-side.
   *   3. Create all selected views in one parallel batch.
   *   4. View-creation failure NEVER traps the user in onboarding —
   *      we toast, then proceed to mark complete anyway. They can
   *      add views from the dashboard in two clicks; being stuck on
   *      a wizard's last screen is far worse.
   */
  const handleFinish = async () => {
    if (submitting) return
    setSubmitting(true)

    let viewsCreated = 0
    let skippedSources: string[] = []
    let stripeImporting = false

    try {
      // EVERY onboarded user gets the project — even with zero views
      // selected. Usually already created on the project step; this
      // is a no-op then.
      const projectId = await ensureProject()

      const conns: Connection[] = await ALGORITHM.getConnections()
      // Latest connection per source wins — covers "connected
      // during this onboarding" AND "already had one from before".
      // Resolved FRESH from the API (not component state) because
      // the OAuth detour remounts the page; only the server knows
      // what actually got created.
      const latest = (types: string[]): Connection | undefined =>
        conns
          .filter(c => types.includes(c.type))
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]

      const connBySource = {
        posthog: latest(['posthog']),
        stripe: latest(['stripe', 'stripe_manual']),
        google_analytics: latest(['google_analytics']),
        sentry: latest(['sentry']),
        calendly: latest(['calendly']),
      }
      stripeImporting = connBySource.stripe != null

      // Assign OAuth-created connections to the project. The manual
      // flows (PostHog, Stripe) were created project-scoped already,
      // and OAuth starts now pass `projectId` too — this re-scope is
      // the safety net for in-flight progress that started before
      // that (or a start without a project yet), whose GA/Sentry
      // connections landed as Common (projectId null). Fresh onboarding
      // accounts have no pre-existing Common connections, so the
      // null-check can't grab anything the user set up deliberately.
      // Failures are non-fatal: a Common connection still serves the
      // project (Common = shared with every project).
      await Promise.all(
        Object.values(connBySource)
          .filter((c): c is Connection => c != null && c.projectId == null)
          .map(c => ALGORITHM.updateConnectionProject(c.id, projectId).catch(() => null)),
      )

      // Upgrade the seeded overview's metric defaults. The project
      // (and its auto-created Overview) was born on the tools step —
      // BEFORE any connection existed — so the backend seeded it with
      // empty metrics. Now that we know what actually connected:
      // visitors on the left if a traffic tool landed, revenue on the
      // right if Stripe did. Only fills EMPTY slots — never overrides
      // a metric the user somehow already set. Non-fatal on failure
      // (the chart's dropdowns let them pick manually).
      try {
        const projectViews = await ALGORITHM.getViewsByProject(projectId)
        const overview = projectViews.find(v => v.type === 'project_overview')
        if (overview) {
          const cfg = (overview.config ?? {}) as Record<string, unknown>
          const hasTraffic = connBySource.posthog != null || connBySource.google_analytics != null
          const patch = { ...cfg }
          let changed = false
          if (cfg.primaryMetric == null && hasTraffic) {
            patch.primaryMetric = 'visitors'
            changed = true
          }
          if (cfg.secondaryMetric == null && connBySource.stripe != null) {
            patch.secondaryMetric = 'revenue'
            changed = true
          }
          if (changed) {
            await ALGORITHM.updateView(overview.id, { config: patch })
          }
        }
      } catch {
        /* non-fatal — metrics stay pickable from the chart */
      }

      if (selectedViews.size > 0) {
        const built = buildViewPayloads({
          selected: selectedViews,
          projectId,
          connBySource,
          posthogEventName: pickedEventName,
        })
        skippedSources = built.skippedSources

        if (built.payloads.length > 0) {
          const created = await Promise.all(built.payloads.map(p => ALGORITHM.createView(p)))
          viewsCreated = created.length
          // Same event the dashboard's create flow fires — one event
          // per intent with the batch's types, tagged with source so
          // onboarding-created views are distinguishable in funnels.
          trackEvent(EVENT.VIEW_CREATED, {
            projectId,
            folderId: null,
            viewTypes: built.payloads.map(p => p.type),
            source: 'onboarding',
          })
        }
      }
    } catch {
      toast.error("Couldn't create some views — you can add them from the dashboard any time.")
    }
    if (skippedSources.length > 0) {
      const labels = skippedSources.map(s => TOOL_LABELS[s] ?? s).join(', ')
      toast.info(
        `Skipped the ${labels} views — connect ${labels} first, then add them from the dashboard.`,
      )
    }

    const ok = await markCompleteAndExit(EVENT.ONBOARDING_FINISHED, {
      tools: Array.from(selectedTools),
      views: Array.from(selectedViews),
      viewsCreated,
    }, stripeImporting)
    if (!ok) setSubmitting(false)
  }

  const handleStart = () => {
    trackEvent(EVENT.ONBOARDING_STARTED)
    setStep('project')
  }

  /**
   * Project step → create (or update) the named project, then
   * advance to tools. Failures stay on this step so the user can
   * retry without losing the draft.
   */
  const handleProjectContinue = async () => {
    if (busy || !projectName.trim()) return
    setBusy(true)
    try {
      await ensureProject()
      setBusy(false)
      setStep('tools')
    } catch {
      toast.error("Couldn't set up your project. Please try again.")
      setBusy(false)
    }
  }

  const resetToolForms = useCallback(() => {
    setPhKey('')
    setPhHost(POSTHOG_HOSTS[0].id)
    setPhError(null)
    setPhProjects(null)
    setPhSelectedId('')
    setStripeName('Stripe')
    setStripeKey('')
    setStripeError(null)
    setBusy(false)
  }, [])

  /** Tools step → start the per-tool connecting sequence (or jump
   *  straight to views when nothing was selected). The project is
   *  usually already created on the previous step; `ensureProject`
   *  is still called here as a safety net for older in-flight
   *  progress that skipped the project step. */
  const handleToolsContinue = async () => {
    if (busy) return
    // Forms first, then the tools that leave for their own sign-in.
    const q = TOOLS.filter(t => selectedTools.has(t.type))
      .sort((a, b) => Number(a.oauth) - Number(b.oauth))
      .map(t => t.type)
    if (q.length === 0) {
      setStep('views')
      return
    }
    setBusy(true)
    try {
      await ensureProject()
    } catch {
      // Couldn't create the project — without it connections would
      // land unscoped, so stay on this step and let the user retry.
      toast.error("Couldn't set up your project. Please try again.")
      setBusy(false)
      return
    }
    resetToolForms() // also clears `busy`
    setQueue(q)
    setQueueIndex(0)
    setStep('connecting')
  }

  /** Advance the connecting queue; exhausted → views step. */
  const advanceQueue = useCallback(() => {
    resetToolForms()
    if (queueIndex + 1 < queue.length) {
      setQueueIndex(i => i + 1)
    } else {
      setStep('views')
    }
  }, [queueIndex, queue.length, resetToolForms, setQueueIndex, setStep])

  // ── Per-tool submit handlers (shared flow lib) ─────────────────

  /**
   * Create the PostHog connection for a resolved PostHog project.
   * Shared by both paths into it: the explicit picker (2+ projects)
   * and the auto-select shortcut (exactly 1 project). Caller has
   * already set `busy`; on success the queue advance resets it, on
   * failure we surface the error inline and unlock.
   */
  const createPosthogConnection = async (project: PosthogProjectOption) => {
    try {
      await connectPosthog({
        apiKey: phKey,
        host: phHost,
        posthogProject: project,
        projectId: onbProjectId,
        source: 'onboarding',
      })
      toast.success('PostHog connected.')
      advanceQueue()
    } catch (err) {
      setPhError(
        err instanceof Error && err.message
          ? err.message
          : "Couldn't save the PostHog connection. Try again.",
      )
      setBusy(false)
    }
  }

  const handlePosthogDone = async () => {
    if (busy) return
    // Phase 1: no project list yet → validate key + fetch projects.
    if (!phProjects) {
      if (!phKey.trim()) return
      setBusy(true)
      setPhError(null)
      try {
        const data = await fetchPosthogProjects(phKey, phHost)
        // Exactly ONE project → there's no choice to make; connect
        // immediately instead of showing a one-option picker. (The
        // common solo-founder case — one PostHog project — goes
        // key → done in a single click.) On failure,
        // `createPosthogConnection` surfaces the error on the form
        // we're still showing.
        if (data.projects.length === 1) {
          await createPosthogConnection(data.projects[0])
          return
        }
        setPhProjects(data.projects)
        setPhSelectedId('')
        setBusy(false)
      } catch (err) {
        setPhError(
          err instanceof Error && err.message
            ? err.message
            : "Couldn't reach PostHog. Try again in a moment.",
        )
        setBusy(false)
      }
      return
    }
    // Phase 2: project picked → create the connection.
    const project = phProjects.find(p => p.id === phSelectedId)
    if (!project) return
    setBusy(true)
    setPhError(null)
    await createPosthogConnection(project)
  }

  const handleStripeDone = async () => {
    if (busy || !stripeKey.trim()) return
    setBusy(true)
    setStripeError(null)
    try {
      await connectStripeManual({
        name: stripeName,
        apiKey: stripeKey,
        projectId: onbProjectId,
        source: 'onboarding',
      })
      toast.success('Stripe connected.')
      advanceQueue()
    } catch (err) {
      setStripeError(
        err instanceof Error && err.message
          ? err.message
          : "Couldn't save the Stripe connection. Try again.",
      )
      setBusy(false)
    }
  }

  /** OAuth tools: persist "we're leaving for this tool's consent
   *  screen" BEFORE navigating, so the post-consent landing (hub →
   *  gate → back here) resumes past it. */
  const handleOAuthConnect = async (type: OAuthConnectionType) => {
    if (busy) return
    setBusy(true)
    try {
      saveProgress({
        step: 'connecting',
        selectedTools: Array.from(selectedTools),
        selectedViews: Array.from(selectedViews),
        queue,
        queueIndex,
        oauthPending: type,
        oauthStartedAt: Date.now(),
        projectId: onbProjectId,
        // Kept too: without them, Finish would rename the project to
        // "New Project" and clear its website after the sign-in round-trip.
        projectName,
        projectWebsiteUrl,
        posthogEventName: pickedEventName,
      })
      // Scoped to the onboarding project straight away, and back to
      // /onboarding (not the hub's default /hub/connections) so the
      // Google property question and toasts show up here.
      const { url } = await getOAuthUrlFor(type, {
        projectId: onbProjectId,
        returnTo: '/onboarding',
      })
      window.location.href = url
    } catch {
      // Undo the pending flag — we never actually left. Without this,
      // a later reload would wrongly treat the tool as completed.
      saveProgress({
        step: 'connecting',
        selectedTools: Array.from(selectedTools),
        selectedViews: Array.from(selectedViews),
        queue,
        queueIndex,
        oauthPending: null,
        projectId: onbProjectId,
        // Kept too: without them, Finish would rename the project to
        // "New Project" and clear its website after the sign-in round-trip.
        projectName,
        projectWebsiteUrl,
        posthogEventName: pickedEventName,
      })
      toast.error(`Failed to start ${TOOL_LABELS[type] ?? type} authorization`)
      setBusy(false)
    }
  }

  const currentTool = step === 'connecting' ? (queue[queueIndex] ?? null) : null

  // ── Which connection types ACTUALLY exist (views-step gate) ────
  // The views step offers per-tool sections by SERVER truth, not by
  // step-2 selections: a selected tool can fail its OAuth consent or
  // be explicitly skipped, and offering its views then would let the
  // user pick tiles that can't be created. `null` = still loading.
  const [connectedTypes, setConnectedTypes] = useState<Set<string> | null>(null)

  useEffect(() => {
    if (step !== 'views') return
    let cancelled = false
    void (async () => {
      try {
        const conns = await ALGORITHM.getConnections()
        if (cancelled) return
        const types = new Set<string>()
        for (const c of conns) {
          // Section keys use 'stripe' for both Stripe flavours.
          types.add(c.type === 'stripe_manual' ? 'stripe' : c.type)
        }
        setConnectedTypes(types)
        // Latest PostHog connection — the "Track event" picker
        // dialog fetches event definitions through it.
        setPosthogConnId(
          conns
            .filter(c => c.type === 'posthog')
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]?.id ?? null,
        )
        // Prune any stale view selections whose source never actually
        // connected (e.g. picked on a previous visit to this step) so
        // Finish doesn't toast about skipping views the user can't
        // even see anymore.
        setSelectedViews(prev => {
          const next = new Set(
            [...prev].filter(id => {
              const def = SIMPLE_VIEW_DEFS[id]
              return !def || types.has(def.source)
            }),
          )
          return next.size === prev.size ? prev : next
        })
      } catch {
        // Can't verify → degrade to the old selection-based gating
        // rather than hiding everything; Finish still safely skips
        // payloads with no connection.
        if (!cancelled) setConnectedTypes(new Set(selectedTools))
      }
    })()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step])

  const onToggleTool = (type: string) => setSelectedTools(prev => toggle(prev, type))

  const onToggleView = (optId: string) => {
    // "Track event" needs an event to track — selecting it routes
    // through the picker dialog (the same one the overview chart
    // uses); the row is only marked selected on confirm. Deselecting
    // clears the pick.
    if (optId === 'daily_counter') {
      if (selectedViews.has(optId)) {
        setSelectedViews(prev => toggle(prev, optId))
        setPickedEventName(null)
      } else {
        setEventPickerOpen(true)
      }
      return
    }
    setSelectedViews(prev => toggle(prev, optId))
  }

  // Tools picked on the tools step that didn't connect (skipped, or the
  // sign-in failed): the views step offers to connect them.
  const missingTools =
    connectedTypes === null
      ? []
      : TOOLS.filter(t => selectedTools.has(t.type) && !connectedTypes.has(t.type)).map(t => t.type)

  /** Views step → connect one tool that's missing, then come back. */
  const connectTool = (type: string) => {
    resetToolForms()
    setQueue([type])
    setQueueIndex(0)
    setStep('connecting')
  }

  const visibleSections = VIEW_SECTIONS.filter(
    s => s.requiresTool === null || (connectedTypes?.has(s.requiresTool) ?? false),
  )
  const activeIdx = activeStepIndex(step)

  return {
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
  }
}
