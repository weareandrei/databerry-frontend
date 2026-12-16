/** State and handlers behind the Create View modal's step stack. */
import { useEffect, useMemo, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useDashboard } from '@/contexts/DashboardContext'
import { posthogEventDefinitionsQueryOptions } from '@/lib/queries/connections'
import {
  WEBHOOK_VIEW_OPTIONS,
  COMPOSITE_VIEW_OPTIONS,
  type ViewOption,
  type ViewKind,
} from '@/constants/viewOptions'
import type { Connection } from '@/types/connection'
import {
  connectionMatchesScope,
  projectIdForScope,
  type ViewScope,
} from '../(components)/ViewScopePicker'
import { INTEGRATION_DISPLAY_ORDER } from './integrations'
import type {
  EventsStep,
  WebhookStep,
  FunnelStep,
  RetentionStep,
  ConnectionPickerStep,
  DisplayModeStep,
} from './types'

export function useCreateViewFlow() {
  const { widgets, connections, projects } = useDashboard()
  const queryClient = useQueryClient()
  const [eventsStep, setEventsStep] = useState<EventsStep | null>(null)
  const [webhookStep, setWebhookStep] = useState<WebhookStep | null>(null)
  const [funnelStep, setFunnelStep] = useState<FunnelStep | null>(null)
  const [retentionStep, setRetentionStep] = useState<RetentionStep | null>(null)
  const [displayModeStep, setDisplayModeStep] = useState<DisplayModeStep | null>(null)
  const [connectionPickerStep, setConnectionPickerStep] = useState<ConnectionPickerStep | null>(
    null,
  )
  const [selectedEvents, setSelectedEvents] = useState<Set<string>>(new Set())
  const [tracking, setTracking] = useState(false)
  // Synchronous re-entry gate paired with `tracking`. State alone
  // doesn't stop button-mash double-clicks (the disabled prop hasn't
  // propagated to the DOM by the time the second click fires); the
  // ref does. Shared across every submit handler in this modal
  // (createView / handleTrackEvents / handleCreateFunnel /
  // handleCreateRetention / handleCreateWebhookWithField) because
  // only one is ever in flight at a time — they all live on
  // mutually-exclusive sub-pages.
  const trackingRef = useRef(false)

  // Initial scope = project the modal opened from. If null (rare —
  // most paths set a project), fall back to 'all'.
  const [scope, setScope] = useState<ViewScope>(
    widgets.createViewProjectId
      ? { kind: 'project', projectId: widgets.createViewProjectId }
      : { kind: 'all' },
  )

  // Project the new view should be saved to. Derived from the dropdown
  // selection; `'all'` falls back to the original opened-from project.
  const targetProjectId = projectIdForScope(scope, widgets.createViewProjectId)

  // Reset scope when the modal re-opens against a different project, so
  // a user who swaps projects doesn't see stale dropdown state. Keyed
  // on `createViewProjectId` (changes when the modal is re-opened).
  // (Doing it here instead of `handleOpenChange(true)` keeps the
  // BottomDialog primitive unaware of "open" vs. "first open".)
  useEffect(() => {
    if (widgets.createViewProjectId) {
      setScope({ kind: 'project', projectId: widgets.createViewProjectId })
    } else {
      setScope({ kind: 'all' })
    }
  }, [widgets.createViewProjectId])

  const resetSubPages = () => {
    setEventsStep(null)
    setWebhookStep(null)
    setFunnelStep(null)
    setRetentionStep(null)
    setDisplayModeStep(null)
    setConnectionPickerStep(null)
    setSelectedEvents(new Set())
  }

  const handleOpenChange = (open: boolean) => {
    if (!open) {
      widgets.closeModal()
      resetSubPages()
    }
  }

  // ── Filtered connections — per scope ─────────────────────────────────────
  //
  // The dropdown is the source of truth: filter connections by scope.
  // 'common' → projectId === null. 'project:X' → projectId === X.
  // 'all' → no filter (every connection visible).
  const visibleConnections = useMemo(
    () => connections.connections.filter(c => connectionMatchesScope(c, scope)),
    [connections.connections, scope],
  )

  // Group available connections by integration so we know which
  // integrations to show bars for, AND which connection to attach the
  // new view to. If multiple connections of a single integration exist,
  // we still render ONE set of bars per integration; the click handler
  // resolves the connection at action time (currently: pick the first
  // available; future: push a connection-picker sub-page if needed).
  const connectionsByIntegration = useMemo(() => {
    const map = new Map<string, Connection[]>()
    for (const conn of visibleConnections) {
      const key = conn.type
      if (!map.has(key)) map.set(key, [])
      map.get(key)!.push(conn)
    }
    return map
  }, [visibleConnections])

  // ── Project Overview availability ────────────────────────────────────────
  //
  // Treat the chart + sources pair as a single thing: existence of either
  // half disables the bar in the current target project.
  const overviewAlreadyExists = widgets.widgets.some(
    v =>
      (v.type === 'project_overview' || v.type === 'project_overview_sources') &&
      v.projectId === targetProjectId &&
      (v.folderId ?? null) === (widgets.createViewFolderId ?? null),
  )

  // ── View creation primitives ─────────────────────────────────────────────

  const createView = async (
    body:
      | {
          connectionId: string | null
          connectionType: string
          type: string
          name: string
          config: Record<string, unknown>
        }
      | {
          connectionId: string | null
          connectionType: string
          type: string
          name: string
          config: Record<string, unknown>
        }[],
  ) => {
    const list = Array.isArray(body) ? body : [body]
    if (trackingRef.current) return
    trackingRef.current = true
    setTracking(true)
    try {
      await widgets.createWidgets(
        list.map(b => ({
          projectId: targetProjectId!,
          folderId: widgets.createViewFolderId,
          ...b,
          value: null,
        })),
      )
      widgets.closeModal()
      resetSubPages()
    } finally {
      trackingRef.current = false
      setTracking(false)
    }
  }

  /**
   * Connection-aware metric defaults for a new overview/chart:
   *   - primary 'visitors' iff a traffic tool (PostHog / GA) serves
   *     this project (project-scoped or Common) — else explicitly
   *     EMPTY (null) so the chart's dropdown shows "Select metric"
   *     instead of a Visitors axis with no data behind it.
   *   - secondary 'revenue' iff Stripe is eligible — same scoping
   *     rule as the backend's `fetchStripeRevenueForProject`
   *     (project-scoped OR Common). A $0-flatline Revenue overlay
   *     for non-Stripe users is noise.
   */
  const defaultOverviewMetrics = () => {
    const eligible = (types: string[]) =>
      connections.connections.some(
        c => types.includes(c.type) && (c.projectId === null || c.projectId === targetProjectId),
      )
    return {
      primaryMetric: eligible(['posthog', 'google_analytics']) ? 'visitors' : null,
      secondaryMetric: eligible(['stripe', 'stripe_manual']) ? 'revenue' : null,
    }
  }

  const createComposite = () => {
    return createView([
      {
        connectionId: null,
        connectionType: 'composite',
        type: 'project_overview',
        name: COMPOSITE_VIEW_OPTIONS[0].name,
        config: defaultOverviewMetrics(),
      },
      {
        connectionId: null,
        connectionType: 'composite',
        type: 'project_overview_sources',
        name: COMPOSITE_VIEW_OPTIONS[1].name,
        config: { sourcesLimit: 10 },
      },
    ])
  }

  /**
   * Single-chart variant of `createComposite` — no sources panel.
   * Same default metric resolution (revenue if Stripe is wired up,
   * otherwise no secondary line). The rendered tile is the same
   * `OverviewChart` component the project_overview view uses; the
   * difference is purely whether it's paired with a sources panel.
   */
  const createCustomChart = () => {
    return createView({
      connectionId: null,
      connectionType: 'composite',
      type: 'custom_chart',
      name: COMPOSITE_VIEW_OPTIONS[2].name,
      config: defaultOverviewMetrics(),
    })
  }

  /**
   * "General → Users" — a single connection-less view that lists the
   * project's cross-platform people (newest first). No metric config:
   * the tile reads the `people` graph for the target project directly.
   * Connection-less like the other composite views, so `connectionId`
   * is null and `connectionType` is 'composite'.
   */
  const createProjectUsers = () =>
    createView({
      connectionId: null,
      connectionType: 'composite',
      type: 'project_users',
      name: COMPOSITE_VIEW_OPTIONS[3].name,
      config: {},
    })

  /** "General → Campaigns" — spend, visitors and revenue per campaign. */
  const createProjectCampaigns = () =>
    createView({
      connectionId: null,
      connectionType: 'composite',
      type: 'project_campaigns',
      name: COMPOSITE_VIEW_OPTIONS[4].name,
      config: {},
    })

  // ── Click flow per ViewPickerBar ─────────────────────────────────────────

  const handlePickViewOption = async (integration: string, option: ViewOption) => {
    if (integration === 'composite') {
      // Two distinct creation flows live under the "General" category:
      //   `project_overview` → composite (chart + sources, two rows)
      //   `custom_chart`     → standalone single chart, one row
      if (option.type === 'project_overview') {
        createComposite()
      } else if (option.type === 'custom_chart') {
        createCustomChart()
      } else if (option.type === 'project_users') {
        createProjectUsers()
      } else if (option.type === 'project_campaigns') {
        createProjectCampaigns()
      }
      return
    }

    const connList = connectionsByIntegration.get(integration) ?? []
    if (connList.length === 0) return // bar should be disabled

    // 2+ connections of this type → push the connection picker sub-page.
    // The picker remembers the option the user clicked so we can resume
    // the per-option routing in `proceedWithConnection` once they pick.
    // This replaces the prior behaviour of silently binding to
    // `connList[0]` — which made views unpredictably attach to whichever
    // connection happened to come back first from the database.
    if (connList.length > 1) {
      setConnectionPickerStep({
        integration,
        option,
        candidates: connList,
      })
      return
    }

    // Single matching connection → no choice to make, proceed directly.
    proceedWithConnection(integration, option, connList[0])
  }

  /**
   * Resume the per-option routing once a concrete connection is known.
   * Called either:
   *   - directly from `handlePickViewOption` when the integration has
   *     exactly one matching connection, or
   *   - from `handlePickConnection` after the user resolves the
   *     2+-connection ambiguity via the connection-picker sub-page.
   *
   * The branches below are the original routing that used to live
   * inline in `handlePickViewOption`. The only structural change is
   * that `conn` now arrives as a parameter instead of being closed
   * over from `connList[0]`.
   */
  const proceedWithConnection = (integration: string, option: ViewOption, conn: Connection) => {
    // Webhook gauge / append → field-name sub-page (single mode each;
    // the value/list distinction is just visual, no displayMode picker).
    if (
      integration === 'webhook' &&
      (option.type === 'webhook_gauge' || option.type === 'webhook_append')
    ) {
      setWebhookStep({
        connectionId: conn.id,
        connectionName: conn.name,
        viewType: option.type,
        field: 'value',
      })
      return
    }

    // PostHog funnel / retention / users — bespoke sub-pages, each
    // single-mode so we never pre-pick a displayMode.
    if (integration === 'posthog' && option.type === 'posthog_funnel') {
      openPosthogFunnelPicker(conn.id, conn.name)
      return
    }
    if (integration === 'posthog' && option.type === 'posthog_retention') {
      openPosthogRetentionPicker(conn.id, conn.name)
      return
    }
    if (integration === 'posthog' && option.type === 'posthog_users') {
      handleCreatePosthogUsers(conn)
      return
    }

    // PostHog daily_counter — needs displayMode pick FIRST (multi-mode),
    // then the events sub-page where the user selects which event(s) to
    // track. The displayMode is held in `displayModeStep.next` and
    // baked into each created row in `handleTrackEvents`.
    if (integration === 'posthog' && option.type === 'daily_counter') {
      if (option.modes.length > 1) {
        setDisplayModeStep({
          viewName: option.name,
          modes: option.modes,
          next: {
            type: 'events',
            connectionId: conn.id,
            connectionName: conn.name,
          },
        })
      } else {
        // Hypothetical single-mode daily_counter — go straight to events.
        openPosthogEventPicker(conn.id, conn.name, option.modes[0])
      }
      return
    }

    // Multi-mode (chart vs value) but otherwise direct-create:
    // Stripe Gross Volume, GA Users / Sessions / Pageviews. Push the
    // displayMode picker; on choice, commit immediately.
    if (option.modes.length > 1) {
      setDisplayModeStep({
        viewName: option.name,
        modes: option.modes,
        next: {
          type: 'commit',
          connectionId: conn.id,
          connectionType: integration,
          viewType: option.type,
          name: option.name,
        },
      })
      return
    }

    // Single-mode → commit directly with displayMode baked in (so the
    // renderer's dispatch-on-displayMode logic works for new rows even
    // for view types that ignore it today).
    createView({
      connectionId: conn.id,
      connectionType: integration,
      type: option.type,
      name: option.name,
      config: { displayMode: option.modes[0] },
    })
  }

  /**
   * Click handler for the rows on the connection-picker sub-page.
   * Clears the picker first (so the next step's render gate opens),
   * then re-enters the per-option routing with the user-picked
   * connection. Mirrors the way `handlePickDisplayMode` consumes
   * `displayModeStep`.
   */
  const handlePickConnection = (conn: Connection) => {
    if (!connectionPickerStep) return
    const { integration, option } = connectionPickerStep
    setConnectionPickerStep(null)
    proceedWithConnection(integration, option, conn)
  }

  const handlePickDisplayMode = (mode: ViewKind) => {
    if (!displayModeStep) return
    const { next } = displayModeStep
    if (next.type === 'commit') {
      createView({
        connectionId: next.connectionId,
        connectionType: next.connectionType,
        type: next.viewType,
        name: next.name,
        config: { ...(next.baseConfig ?? {}), displayMode: mode },
      })
      setDisplayModeStep(null)
      return
    }
    // Events flow → store the mode and fetch events.
    openPosthogEventPicker(next.connectionId, next.connectionName, mode)
    setDisplayModeStep(null)
  }

  // ── PostHog event picker ─────────────────────────────────────────────────

  const toggleEvent = (eventName: string) => {
    setSelectedEvents(prev => {
      const next = new Set(prev)
      if (next.has(eventName)) next.delete(eventName)
      else next.add(eventName)
      return next
    })
  }

  const openPosthogEventPicker = async (
    connectionId: string,
    connectionName: string,
    displayMode: ViewKind,
  ) => {
    setEventsStep({
      connectionId,
      connectionName,
      displayMode,
      events: null,
      loading: true,
      error: null,
    })
    try {
      const events = await queryClient.fetchQuery(posthogEventDefinitionsQueryOptions(connectionId))
      setEventsStep(prev => (prev ? { ...prev, events, loading: false } : prev))
    } catch (err) {
      setEventsStep(prev =>
        prev
          ? {
              ...prev,
              events: null,
              loading: false,
              error: err instanceof Error ? err.message : 'Failed to fetch events',
            }
          : prev,
      )
    }
  }

  const handleTrackEvents = async () => {
    if (!eventsStep || selectedEvents.size === 0) return
    if (trackingRef.current) return
    trackingRef.current = true
    setTracking(true)
    try {
      await widgets.createWidgets(
        Array.from(selectedEvents).map(eventName => ({
          projectId: targetProjectId!,
          folderId: widgets.createViewFolderId,
          connectionId: eventsStep.connectionId,
          connectionType: 'posthog',
          type: 'daily_counter',
          name: eventName,
          config: {
            eventName,
            displayMode: eventsStep.displayMode,
          },
          value: null,
        })),
      )
      widgets.closeModal()
      resetSubPages()
    } finally {
      trackingRef.current = false
      setTracking(false)
    }
  }

  // ── Funnel sub-page ──────────────────────────────────────────────────────

  const openPosthogFunnelPicker = async (connectionId: string, connectionName: string) => {
    setFunnelStep({
      connectionId,
      connectionName,
      events: null,
      loading: true,
      error: null,
      steps: ['', ''],
      conversionWindowSeconds: 60 * 60 * 24 * 7,
    })
    try {
      const events = await queryClient.fetchQuery(posthogEventDefinitionsQueryOptions(connectionId))
      setFunnelStep(prev => (prev ? { ...prev, events, loading: false } : prev))
    } catch (err) {
      setFunnelStep(prev =>
        prev
          ? {
              ...prev,
              events: null,
              loading: false,
              error: err instanceof Error ? err.message : 'Failed to fetch events',
            }
          : prev,
      )
    }
  }

  const updateFunnelStep = (idx: number, eventName: string) =>
    setFunnelStep(prev => {
      if (!prev) return prev
      const next = [...prev.steps]
      next[idx] = eventName
      return { ...prev, steps: next }
    })

  const addFunnelStep = () =>
    setFunnelStep(prev => {
      if (!prev || prev.steps.length >= 5) return prev
      return { ...prev, steps: [...prev.steps, ''] }
    })

  const removeFunnelStep = (idx: number) =>
    setFunnelStep(prev => {
      if (!prev || prev.steps.length <= 2) return prev
      return { ...prev, steps: prev.steps.filter((_, i) => i !== idx) }
    })

  const handleCreateFunnel = async () => {
    if (!funnelStep) return
    const filled = funnelStep.steps.map(s => s.trim()).filter(s => s.length > 0)
    if (filled.length < 2) return
    if (trackingRef.current) return
    trackingRef.current = true
    setTracking(true)
    try {
      await widgets.createWidgets([
        {
          projectId: targetProjectId!,
          folderId: widgets.createViewFolderId,
          connectionId: funnelStep.connectionId,
          connectionType: 'posthog',
          type: 'posthog_funnel',
          name: 'Funnel',
          config: {
            steps: filled.map(eventName => ({ eventName })),
            conversionWindowSeconds: funnelStep.conversionWindowSeconds,
          },
          value: null,
        },
      ])
      widgets.closeModal()
      resetSubPages()
    } finally {
      trackingRef.current = false
      setTracking(false)
    }
  }

  // ── Retention sub-page ───────────────────────────────────────────────────

  const openPosthogRetentionPicker = async (connectionId: string, connectionName: string) => {
    setRetentionStep({
      connectionId,
      connectionName,
      events: null,
      loading: true,
      error: null,
      startEvent: '$pageview',
      returnEvent: '$pageview',
      period: 'day',
      cohortCount: 7,
      retentionPeriods: 7,
    })
    try {
      const events = await queryClient.fetchQuery(posthogEventDefinitionsQueryOptions(connectionId))
      setRetentionStep(prev => (prev ? { ...prev, events, loading: false } : prev))
    } catch (err) {
      setRetentionStep(prev =>
        prev
          ? {
              ...prev,
              events: null,
              loading: false,
              error: err instanceof Error ? err.message : 'Failed to fetch events',
            }
          : prev,
      )
    }
  }

  const handleCreateRetention = async () => {
    if (!retentionStep) return
    if (!retentionStep.startEvent || !retentionStep.returnEvent) return
    if (trackingRef.current) return
    trackingRef.current = true
    setTracking(true)
    try {
      await widgets.createWidgets([
        {
          projectId: targetProjectId!,
          folderId: widgets.createViewFolderId,
          connectionId: retentionStep.connectionId,
          connectionType: 'posthog',
          type: 'posthog_retention',
          name: 'Retention',
          config: {
            startEvent: retentionStep.startEvent,
            returnEvent: retentionStep.returnEvent,
            period: retentionStep.period,
            cohortCount: retentionStep.cohortCount,
            retentionPeriods: retentionStep.retentionPeriods,
          },
          value: null,
        },
      ])
      widgets.closeModal()
      resetSubPages()
    } finally {
      trackingRef.current = false
      setTracking(false)
    }
  }

  // ── Webhook sub-page ─────────────────────────────────────────────────────

  const handleCreateWebhookWithField = async () => {
    if (!webhookStep) return
    const conn = visibleConnections.find(c => c.id === webhookStep.connectionId)
    if (!conn) return
    const opt = WEBHOOK_VIEW_OPTIONS.find(o => o.type === webhookStep.viewType)
    if (!opt) return
    if (trackingRef.current) return
    trackingRef.current = true
    setTracking(true)
    try {
      await widgets.createWidgets([
        {
          projectId: targetProjectId!,
          folderId: widgets.createViewFolderId,
          connectionId: webhookStep.connectionId,
          connectionType: 'webhook',
          type: webhookStep.viewType,
          name: opt.name,
          config: { field: webhookStep.field },
          value: null,
        },
      ])
      widgets.closeModal()
      resetSubPages()
    } finally {
      trackingRef.current = false
      setTracking(false)
    }
  }

  // ── PostHog users (no sub-page) ──────────────────────────────────────────

  const handleCreatePosthogUsers = (conn: Connection) =>
    createView({
      connectionId: conn.id,
      connectionType: 'posthog',
      type: 'posthog_users',
      name: 'Recent users',
      config: {},
    })

  // ── Build the list of integration sections ──────────────────────────────

  // Set of integration keys that should appear in the picker. Always
  // includes 'composite' (Project Overview is connection-less). Beyond
  // that, only integrations where the user has at least one connection
  // matching the current scope filter — bars without a backing
  // connection would just be permanently disabled clutter.
  const integrationKeys = useMemo(() => {
    const keys = new Set<string>(['composite'])
    for (const conn of visibleConnections) keys.add(conn.type)
    return Array.from(keys).sort((a, b) => {
      const ai = INTEGRATION_DISPLAY_ORDER.indexOf(a)
      const bi = INTEGRATION_DISPLAY_ORDER.indexOf(b)
      if (ai === -1 && bi === -1) return a.localeCompare(b)
      if (ai === -1) return 1
      if (bi === -1) return -1
      return ai - bi
    })
  }, [visibleConnections])

  // ── `dirty` for the BottomDialog bounce-on-dismiss behavior ─────────────
  const dirty =
    (eventsStep != null && selectedEvents.size > 0) ||
    (webhookStep != null && webhookStep.field.trim() !== '') ||
    (funnelStep != null && funnelStep.steps.some(s => s.trim() !== '')) ||
    (retentionStep != null && (retentionStep.startEvent !== '' || retentionStep.returnEvent !== ''))

  // Has the modal got a usable target project? If false we still render
  // the picker, but bars are disabled (we don't know where to save).
  // This is mostly defensive — every entry point sets a project.
  const canCreate = targetProjectId != null

  return {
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
  }
}
