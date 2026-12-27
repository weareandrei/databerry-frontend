'use client'

import { useEffect } from 'react'
import { Provider } from 'react-redux'
import { store } from './index'
import { setGlobalPeriod } from './slices/uiSlice'
import { isDatePeriod } from '@/types/dates'

/** The last choice of Day / Week / Month / Year. The dates themselves start at today every time. */
const PERIOD_STORAGE_KEY = 'kontext.datePeriod'

export function StoreProvider({ children }: { children: React.ReactNode }) {
  // In an effect and not in the slice's initial state: the server can't read
  // it, and the first paint has to match what the server sent.
  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(PERIOD_STORAGE_KEY)
      if (isDatePeriod(stored) && stored !== store.getState().ui.globalPeriod)
        store.dispatch(setGlobalPeriod(stored))
    } catch {
      // Storage is off: start with the default.
    }

    let prev = store.getState().ui.globalPeriod
    return store.subscribe(() => {
      const next = store.getState().ui.globalPeriod
      if (next === prev) return
      prev = next
      try {
        window.localStorage.setItem(PERIOD_STORAGE_KEY, next)
      } catch {
        // Not remembered, still works.
      }
    })
  }, [])

  return <Provider store={store}>{children}</Provider>
}
