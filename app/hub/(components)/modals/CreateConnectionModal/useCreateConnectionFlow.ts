/** Screen, form state and per-integration submit handlers behind the Create Connection modal. */
import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { useDashboard } from '@/contexts/DashboardContext'
import { usePlanLimits } from '@/hooks/usePlanLimits'
import { ALGORITHM } from '@/lib/api'
import type { ConnectionType } from '@/types/connection'
import {
  POSTHOG_HOSTS,
  fetchPosthogProjects,
  currentReturnTo,
  fetchVercelProjects,
  getOAuthUrlFor,
} from '@/lib/connections/connectionFlows'
import type { ConnectionModalScreen, WebhookCreatedInfo } from './integrations'

export function useCreateConnectionFlow() {
  const { connections, projects: projectsCtx } = useDashboard()
  const { enforceConnectionLimit } = usePlanLimits()
  const router = useRouter()
  const [view, setView] = useState<ConnectionModalScreen>('list')
  const [projectId, setProjectId] = useState<string | null>(null)
  const [webhookCreated, setWebhookCreated] = useState<WebhookCreatedInfo | null>(null)

  // Pre-select the project when the modal was opened from a project
  // workspace (mirrors CreateViewModal + `createViewProjectId`). Opening
  // from the global connections page leaves this null → Common.
  useEffect(() => {
    if (connections.isModalOpen) {
      setProjectId(connections.createConnectionProjectId)
    }
  }, [connections.isModalOpen, connections.createConnectionProjectId])

  // Form state lifted from each `*Form` component so the modal can render
  // a top-right Save/Cancel cluster instead of the old bottom-wide button.
  // See the `*Form` components above and the `<HeaderSaveCancel>` props
  // wired below for how each form's value+disabled state plumbs into the
  // dialog header.
  const [posthogApiKey, setPosthogApiKey] = useState('')
  // Host is a PostHog cloud region the user picks in step 1; defaults
  // to US since that's where the majority of accounts live.
  const [posthogHost, setPosthogHost] = useState<string>(POSTHOG_HOSTS[0].id)
  // Projects come back from `/posthog/connection/projects` after the
  // user submits the API key in step 1. Empty until step 2.
  const [posthogProjects, setPosthogProjects] = useState<
    { id: string; name: string; organization: string | null }[]
  >([])
  const [posthogSelectedProjectId, setPosthogSelectedProjectId] = useState('')
  // Backend-supplied error message shown inline in the form so the
  // user can read what went wrong while they fix it (a toast would
  // disappear before they could re-read the hint about wrong region).
  const [posthogError, setPosthogError] = useState<string | null>(null)
  const [webhookName, setWebhookName] = useState('')
  const [webhookError, setWebhookError] = useState<string | null>(null)
  const [stripeManualName, setStripeManualName] = useState('Stripe')
  const [stripeManualKey, setStripeManualKey] = useState('')
  // Inline error for the manual-key save flow. Today the form is
  // a "click Save → modal closes whether or not it actually worked"
  // black hole; this surface gives bad keys a visible failure mode.
  const [stripeManualError, setStripeManualError] = useState<string | null>(null)
  const [vercelToken, setVercelToken] = useState('')
  const [vercelProjects, setVercelProjects] = useState<{ id: string; name: string }[]>([])
  const [vercelSelectedId, setVercelSelectedId] = useState<string>('')
  // Inline error for both fetch-projects (step 1) and connect (step 2).
  // Reset to null at the start of each attempt; populated from
  // `err.message` on failure (the backend surfaces user-friendly hints
  // there — see `vercel/connection/connection.controller.ts`).
  const [vercelError, setVercelError] = useState<string | null>(null)
  const [vercelDrainUrl, setVercelDrainUrl] = useState('')

  // Single in-flight flag per form. `submitting` covers all forms because
  // only one is visible at a time; conflating them keeps the conditional
  // rendering inside `<HeaderSaveCancel>` simple.
  const [submitting, setSubmitting] = useState(false)
  // Synchronous re-entry gate paired with `submitting`. State alone
  // doesn't stop a user mashing the connect/fetch button before React
  // has applied the disabled prop — without this ref, two API calls
  // can land and create duplicate connections / fetch the same
  // upstream resource twice. Mirrors the pattern in CreateProjectModal.
  const submittingRef = useRef(false)

  const resetFormState = () => {
    setPosthogApiKey('')
    setPosthogHost(POSTHOG_HOSTS[0].id)
    setPosthogProjects([])
    setPosthogSelectedProjectId('')
    setPosthogError(null)
    setWebhookName('')
    setWebhookError(null)
    setStripeManualName('Stripe')
    setStripeManualKey('')
    setStripeManualError(null)
    setVercelToken('')
    setVercelProjects([])
    setVercelSelectedId('')
    setVercelDrainUrl('')
    setVercelError(null)
    setSubmitting(false)
    submittingRef.current = false
  }

  const handleOpenChange = (open: boolean) => {
    if (!open) {
      connections.closeModal()
      setView('list')
      setProjectId(null)
      setWebhookCreated(null)
      resetFormState()
    }
  }

  const handleConnect = async (type: string) => {
    // Gate behind plan limits before the user starts a flow they
    // can't finish. Two failure modes inside `enforceConnectionLimit`:
    //   1. The type isn't on the user's plan (Free + Calendly,
    //      Sentry, Vercel) → "Your Free plan doesn't include …"
    //   2. The user already has the per-type maximum
    //      (`max_connections_per_type` from the subscriptions row) →
    //      "You've hit your … plan's limit of N connection(s) of
    //      this type".
    // Either fires the limit toast (with the underlined "upgrade
    // your plan" link) and short-circuits before we route into the
    // OAuth / form flows below.
    if (!enforceConnectionLimit(type as ConnectionType)) return

    if (type === 'posthog') {
      setView('posthog-form')
    } else if (type === 'stripe') {
      setView('stripe-choose')
    } else if (type === 'webhook') {
      setView('webhook-form')
    } else if (type === 'calendly') {
      setView('calendly-connecting')
      handleCalendlyOAuth()
    } else if (type === 'google_analytics') {
      setView('google-analytics-connecting')
      handleGoogleAnalyticsOAuth()
    } else if (type === 'sentry') {
      setView('sentry-connecting')
      handleSentryOAuth()
    } else if (type === 'vercel') {
      setView('vercel-token')
    }
  }

  const handleVercelFetchProjects = async () => {
    const trimmed = vercelToken.trim()
    if (!trimmed) return
    if (submittingRef.current) return
    submittingRef.current = true
    setSubmitting(true)
    setVercelError(null)
    try {
      const data = await fetchVercelProjects(trimmed)
      setVercelToken(trimmed)
      setVercelProjects(data.projects)
      setView('vercel-project-select')
    } catch (err) {
      // Backend surfaces user-friendly messages on `err.message`
      // (`UnauthorizedException` for bad token, `BadGatewayException`
      // for upstream blip). Pull through unchanged so the inline
      // banner reads exactly what the server sent.
      const message =
        err instanceof Error && err.message
          ? err.message
          : "Couldn't reach Vercel. Try again in a moment."
      setVercelError(message)
    } finally {
      submittingRef.current = false
      setSubmitting(false)
    }
  }

  const handleVercelConnect = async () => {
    const project = vercelProjects.find(p => p.id === vercelSelectedId)
    if (!project) return
    if (submittingRef.current) return
    submittingRef.current = true
    setSubmitting(true)
    setVercelError(null)
    try {
      const connection = await connections.createConnection({
        name: 'Vercel',
        type: 'vercel',
        projectId, // our internal project (or null = Common)
        config: {
          apiToken: vercelToken,
          projectId: project.id,
          projectName: project.name,
        },
      })
      const backendUrl = process.env.NEXT_PUBLIC_API_URL ?? ''
      setVercelDrainUrl(`${backendUrl}/webhooks/vercel/${connection.id}`)
      setView('vercel-created')
    } catch (err) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : "Couldn't save the Vercel connection. Try again."
      setVercelError(message)
    } finally {
      submittingRef.current = false
      setSubmitting(false)
    }
  }

  // OAuth connections are created server-side in the callback: tell it
  // which project the modal has selected (null = Common) and to bring the
  // user back to the page the modal was opened on.
  const oauthStartOpts = () => ({ projectId, returnTo: currentReturnTo() })

  const handleCalendlyOAuth = async () => {
    try {
      const data = await getOAuthUrlFor('calendly', oauthStartOpts())
      window.location.href = data.url
    } catch {
      toast.error('Failed to start Calendly OAuth')
      setView('list')
    }
  }

  const handleGoogleAnalyticsOAuth = async () => {
    try {
      const data = await getOAuthUrlFor('google_analytics', oauthStartOpts())
      window.location.href = data.url
    } catch {
      toast.error('Failed to start Google Analytics OAuth')
      setView('list')
    }
  }

  const handleSentryOAuth = async () => {
    try {
      const data = await getOAuthUrlFor('sentry', oauthStartOpts())
      window.location.href = data.url
    } catch {
      toast.error('Failed to start Sentry OAuth')
      setView('list')
    }
  }

  const handleStripeOAuth = async () => {
    try {
      const data = await getOAuthUrlFor('stripe', oauthStartOpts())
      window.location.href = data.url
    } catch {
      toast.error('Failed to start Stripe OAuth')
    }
  }

  const handleStripeManualConnect = async () => {
    const trimmedName = stripeManualName.trim() || 'Stripe'
    const trimmedKey = stripeManualKey.trim()
    if (!trimmedKey) return
    if (submittingRef.current) return
    submittingRef.current = true
    setSubmitting(true)
    setStripeManualError(null)
    try {
      const created = await connections.createConnection({
        name: trimmedName,
        type: 'stripe_manual',
        projectId,
        config: { apiKey: trimmedKey },
      })
      // `createConnection` rejects on failure — handled in the catch
      // below, which keeps the form open with the error inline.
      connections.closeModal()
      setView('list')
      resetFormState()
      // Hop to the connections page with the picker query params. The
      // picker reads `?stripe=select-products&connectionId=…` and opens
      // itself. Stay in the project workspace when the connection was
      // scoped to a project — dumping onto `/hub/connections` would
      // drop the project filter and show every connection.
      const connectionsBase = projectId
        ? `/hub/project/${projectId}/connections`
        : '/hub/connections'
      router.push(`${connectionsBase}?stripe=select-products&connectionId=${created.id}`)
    } catch (err) {
      // Backend (after step 8 lands its pre-flight `/v1/account`
      // check) raises `UnauthorizedException` with a hint when the
      // key is the wrong shape (publishable instead of secret) or
      // the key has been rotated. Until then, this branch catches
      // generic Supabase / connection-create failures.
      const message =
        err instanceof Error && err.message
          ? err.message
          : "Couldn't save the Stripe connection. Try again."
      setStripeManualError(message)
    } finally {
      submittingRef.current = false
      setSubmitting(false)
    }
  }

  // Step 1 → Step 2: validate the API key by hitting PostHog's
  // `/api/project/` endpoint. On success, populate the picker; on
  // failure, surface a clean toast and stay on the form. This is the
  // mirror of `handleVercelFetchProjects`.
  const handlePostHogFetchProjects = async () => {
    const trimmedKey = posthogApiKey.trim()
    if (!trimmedKey || !posthogHost) return
    if (submittingRef.current) return
    submittingRef.current = true
    setSubmitting(true)
    setPosthogError(null)
    try {
      const data = await fetchPosthogProjects(trimmedKey, posthogHost)
      setPosthogProjects(data.projects)
      // Pre-select if there's exactly one — saves a click for the
      // common solo-project case.
      if (data.projects.length === 1) {
        setPosthogSelectedProjectId(data.projects[0].id)
      } else {
        setPosthogSelectedProjectId('')
      }
      setView('posthog-project-select')
    } catch (err) {
      // The backend's `UnauthorizedException` / `BadGatewayException`
      // include user-friendly hints in `message` (typo / wrong region
      // / give-it-a-moment). `apiFetch` rethrows them as `Error` with
      // that same message — pull it through unchanged so the inline
      // banner shows the precise reason rather than a generic toast.
      const message =
        err instanceof Error && err.message
          ? err.message
          : "Couldn't reach PostHog. Try again in a moment."
      setPosthogError(message)
    } finally {
      submittingRef.current = false
      setSubmitting(false)
    }
  }

  // Step 2: persist the connection with the picked project. Host is
  // saved alongside so per-region API calls go to the right cloud.
  const handlePostHogConnect = async () => {
    const trimmedKey = posthogApiKey.trim()
    const project = posthogProjects.find(p => p.id === posthogSelectedProjectId)
    if (!trimmedKey || !project) return
    if (submittingRef.current) return
    submittingRef.current = true
    setSubmitting(true)
    setPosthogError(null)
    try {
      await connections.createConnection({
        name: project.name,
        type: 'posthog',
        projectId, // our internal project (or null = Common)
        config: {
          apiKey: trimmedKey,
          projectId: project.id,
          host: posthogHost,
        },
      })
      connections.closeModal()
      setView('list')
      resetFormState()
    } catch (err) {
      // Keep the picker open so the user can retry, with the server's
      // message inline (the create does a live PostHog check and 400s /
      // 502s with a user-displayable reason).
      setPosthogError(
        err instanceof Error && err.message
          ? err.message
          : "Couldn't save the PostHog connection. Try again.",
      )
    } finally {
      submittingRef.current = false
      setSubmitting(false)
    }
  }

  const handleWebhookConnect = async () => {
    const trimmedName = webhookName.trim() || 'Custom Webhook'
    if (submittingRef.current) return
    submittingRef.current = true
    setSubmitting(true)
    setWebhookError(null)
    try {
      const connection = await connections.createConnection({
        name: trimmedName,
        type: 'webhook',
        projectId,
      })
      try {
        const keyData = await ALGORITHM.createWebhookKey(connection.id, 'Default')
        const backendUrl = process.env.NEXT_PUBLIC_API_URL ?? ''
        const webhookUrl = `${backendUrl}/webhooks/custom/${connection.webhookId}`
        setWebhookCreated({ connection, webhookUrl, apiKey: keyData.key })
        setView('webhook-created')
      } catch (keyErr) {
        // Connection was created but key generation failed — half-
        // succeeded state. Surface inline rather than blowing the
        // whole modal away (the user can retry, and the half-created
        // connection appears in the list with a "Generate key" affordance
        // already wired elsewhere).
        const message =
          keyErr instanceof Error && keyErr.message
            ? `Webhook created, but generating the API key failed: ${keyErr.message}`
            : "Webhook created, but we couldn't generate its API key. Open the connection from the list and retry."
        setWebhookError(message)
      }
    } catch (err) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : "Couldn't create the webhook. Try again."
      setWebhookError(message)
    } finally {
      submittingRef.current = false
      setSubmitting(false)
    }
  }

  // Back handler from a sub-step. Manual stripe and vercel-project-select
  // step back to their parent step rather than the root list.
  const backToList = () => setView('list')
  const backToStripeChoose = () => setView('stripe-choose')
  const backToVercelToken = () => setView('vercel-token')

  // `dirty` drives the BottomDialog's "bounce on attempted dismiss" behaviour
  // — when the user has typed into a form and clicks the backdrop / hits Esc,
  // the close is intercepted and the save/cancel cluster bounces. Computed
  // per active view so we don't bounce on the picker grid or post-success
  // info pages where there's nothing to save.
  const dirty =
    (view === 'posthog-form' && posthogApiKey.trim() !== '') ||
    (view === 'posthog-project-select' && posthogSelectedProjectId !== '') ||
    (view === 'stripe-manual-form' && stripeManualKey.trim() !== '') ||
    (view === 'webhook-form' && webhookName.trim() !== '') ||
    (view === 'vercel-token' && vercelToken.trim() !== '') ||
    (view === 'vercel-project-select' && vercelSelectedId !== '')

  return {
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
  }
}
