'use client'

import { useMemo } from 'react'
import { useDispatch } from 'react-redux'
import { closePanel, openPanel } from '@/store/slices/uiSlice'
import type { AppDispatch } from '@/store'
import type { HubPanel } from '@/types/hubPanel'

/** Opens and closes the dialog in the bottom bar. */
export function useHubPanel() {
  const dispatch = useDispatch<AppDispatch>()
  return useMemo(
    () => ({
      open: (panel: HubPanel) => void dispatch(openPanel(panel)),
      close: () => void dispatch(closePanel()),
    }),
    [dispatch],
  )
}
