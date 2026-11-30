'use client'

import { useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { Check } from '@phosphor-icons/react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { BottomDialog } from '@/components/ui/Dialog/BottomDialog'
import { useDashboardOptional } from '@/contexts/DashboardContext'
import { ALGORITHM, type GAProperty } from '@/lib/api'
import { stripOAuthCallbackParams } from '@/lib/connections/connectionFlows'
import { invalidateAllViewData } from '@/lib/queries/viewData'

/**
 * Open the GA4 property picker for an existing connection from anywhere
 * the picker is mounted (the hub layout and onboarding, via
 * `<OAuthReturnHandler>`) — e.g. the overview's "Pick a Google Analytics
 * property" state. Same URL contract the OAuth callback uses.
 */
export function openGooglePropertyPicker(connectionId: string) {
  const url = new URL(window.location.href)
  url.searchParams.set('google_analytics', 'select-property')
  url.searchParams.set('connectionId', connectionId)
  window.history.pushState(null, '', `${url.pathname}${url.search}${url.hash}`)
}

/**
 * GA4 property picker. Triggers off `?google_analytics=select-property&connectionId=…`
 * (the OAuth callback when the Google account has several properties, or
 * `openGooglePropertyPicker`), and handles `?google_analytics=no-properties`.
 *
 * Reacts to `searchParams` (not just mount) so it can be opened by a soft
 * URL change, and works without a `DashboardProvider` (onboarding) — the
 * dashboard store reload is skipped there.
 */
export function GoogleAnalyticsPropertyPicker() {
  const searchParams = useSearchParams()
  const dashboard = useDashboardOptional()
  const [connectionId, setConnectionId] = useState<string | null>(null)
  const [properties, setProperties] = useState<GAProperty[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  // Two-step UX (matches StripeProductPicker): clicking a row only marks it as
  // selected, then the footer Save button commits. The previous one-click-
  // commit was confusing — users clicked expecting a "select" affordance and
  // got an immediate save (or, with no visual confirmation, thought nothing
  // happened and looked for a Confirm button that didn't exist).
  const [selectedPropertyId, setSelectedPropertyId] = useState<string | null>(null)

  const status = searchParams.get('google_analytics')
  const cid = searchParams.get('connectionId')

  useEffect(() => {
    if (status === 'no-properties') {
      // Connection succeeded but the user's Google account has no
      // GA4 properties accessible. Spell out what to do next so this
      // doesn't dead-end as a vague "no properties" toast.
      toast.error(
        "We connected to Google Analytics, but your account doesn't have any GA4 properties. Create one in analytics.google.com, then come back and reconnect.",
      )
      stripOAuthCallbackParams()
    } else if (status === 'select-property' && cid && cid !== connectionId) {
      setConnectionId(cid)
      setProperties(null)
      setSelectedPropertyId(null)
      setLoading(true)
      ALGORITHM.getGoogleAnalyticsProperties(cid)
        .then(res => {
          setProperties(res.properties)
          // Pre-select the first property so Save is immediately actionable
          // and the highlight gives the user a visual anchor on open.
          if (res.properties.length > 0) setSelectedPropertyId(res.properties[0].id)
        })
        .catch(() => {
          toast.error(
            "Couldn't load your Google Analytics properties. Try refreshing the page, or reconnect Google Analytics from the Connections list.",
          )
          setConnectionId(null)
          stripOAuthCallbackParams()
        })
        .finally(() => setLoading(false))
    }
  }, [status, cid]) // eslint-disable-line react-hooks/exhaustive-deps

  const afterSave = () => {
    dashboard?.connections.loadConnections()
    // Overview panels showing "Pick a Google Analytics property" refetch.
    void invalidateAllViewData()
  }

  const dismiss = () => {
    setProperties(null)
    setConnectionId(null)
    setSelectedPropertyId(null)
    stripOAuthCallbackParams()
  }

  // Skip / close without explicit save: persist the currently-highlighted
  // property (= the pre-selected first one if untouched). Connection works
  // out of the box; user can revisit later. No write if nothing's selected
  // or save is in flight.
  const handleClose = async () => {
    if (selectedPropertyId && connectionId && !saving) {
      try {
        await ALGORITHM.saveGoogleAnalyticsProperty(connectionId, selectedPropertyId)
        const picked = properties?.find(p => p.id === selectedPropertyId)
        if (picked) {
          toast.success(
            `Auto-selected "${picked.displayName}". You can change this by clicking the connection.`,
          )
        }
        afterSave()
      } catch {
        // silently ignore — user can click the connection to re-select
      }
    }
    dismiss()
  }

  const handleSave = async () => {
    if (!connectionId || !selectedPropertyId) return
    setSaving(true)
    try {
      await ALGORITHM.saveGoogleAnalyticsProperty(connectionId, selectedPropertyId)
      toast.success('Google Analytics connected successfully!')
      afterSave()
      dismiss()
    } catch {
      toast.error('Failed to save property. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  if (!connectionId) return null

  const hasProperties = !!properties && properties.length > 0

  return (
    <BottomDialog
      open
      onOpenChange={open => {
        if (!open) handleClose()
      }}
    >
      <BottomDialog.Page
        title="Select a GA4 property"
        bodyMaxWidth="32rem"
        headerRight={() => (
          <div className="flex shrink-0 items-center gap-2">
            <Button variant="outline" size="sm" onClick={handleClose} disabled={saving}>
              {hasProperties ? 'Skip' : 'Cancel'}
            </Button>
            <Button
              size="sm"
              onClick={handleSave}
              disabled={saving || !selectedPropertyId}
              className="bg-primary hover:bg-primary/90 text-white"
            >
              {saving ? 'Saving…' : 'Save'}
            </Button>
          </div>
        )}
      >
        <p className="text-sm text-muted-foreground -mt-1 mb-3">
          Choose which Google Analytics 4 property to track.
        </p>
        {loading ? (
          <p className="text-sm text-muted-foreground py-4 text-center">Loading properties…</p>
        ) : !hasProperties ? (
          <p className="text-sm text-muted-foreground py-4 text-center">No GA4 properties found.</p>
        ) : (
          <div className="space-y-1.5">
            {properties!.map(prop => {
              const checked = selectedPropertyId === prop.id
              return (
                <button
                  key={prop.id}
                  type="button"
                  onClick={() => setSelectedPropertyId(prop.id)}
                  disabled={saving}
                  className={`flex w-full items-center gap-3 rounded-md border px-3 py-2 text-left transition-colors ${
                    checked
                      ? 'border-foreground bg-muted'
                      : 'border-stroke hover:bg-surface cursor-pointer'
                  }`}
                >
                  <span
                    className={`flex h-4 w-4 items-center justify-center rounded-full border ${
                      checked ? 'border-foreground bg-foreground text-background' : 'border-stroke'
                    }`}
                  >
                    {checked && <Check size={10} weight="bold" />}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{prop.displayName}</p>
                    <p className="text-xs text-muted-foreground truncate">{prop.name}</p>
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </BottomDialog.Page>
    </BottomDialog>
  )
}
