'use client'

/**
 * Opens the plans in the hub's bottom-bar dialog from anywhere, including
 * places with no React around them (the plan-limit toasts).
 */

import { store } from '@/store'
import { openPanel } from '@/store/slices/uiSlice'
import { EVENT, trackEvent } from '@/lib/posthog'

/** `source`: what opened it, for analytics. */
export function openTierPicker(source = 'broadcast'): void {
  trackEvent(EVENT.TIER_PICKER_OPENED, { source })
  store.dispatch(openPanel({ kind: 'plan' }))
}
