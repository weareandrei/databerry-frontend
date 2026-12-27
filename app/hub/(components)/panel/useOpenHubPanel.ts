'use client'

import { useCallback, useContext } from 'react'
import { ReactReduxContext } from 'react-redux'
import { openPanel } from '@/store/slices/uiSlice'
import type { HubPanel } from '@/types/hubPanel'

/**
 * Opens the dialog in the bottom bar, for tiles the landing demo shows too:
 * there's no store there, and opening does nothing.
 */
export function useOpenHubPanel() {
  const store = useContext(ReactReduxContext)?.store
  return useCallback((panel: HubPanel) => void store?.dispatch(openPanel(panel)), [store])
}
