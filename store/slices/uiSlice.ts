import { createSlice, PayloadAction } from '@reduxjs/toolkit'
import type { DatePeriod } from '@/types/dates'
import type { HubPanel } from '@/types/hubPanel'
import { currentPeriod, shiftPeriod, todayIn, upToToday } from '@/utils/dateHelpers'

const INITIAL_PERIOD = currentPeriod('week', todayIn(null))

interface UiState {
  /** Day / Week / Month / Year: the calendar period every page shows. */
  globalPeriod: DatePeriod
  /** The period's first day. */
  globalDateFrom: string
  /** Its last day that has happened: numbers are counted up to here. */
  globalDateTo: string
  /** Its last day, which can still be to come: graphs leave room for it. */
  globalPeriodEnd: string
  /**
   * IANA timezone for every view-fetch (forwarded as `?tz=` to the
   * backend). Mirrors `UserSettingsContext.settings.timezone` — the context
   * is the writer, this slice is the read side that view hooks subscribe
   * to. `null` until the auto-detect/load completes — hooks that read it
   * should treat null as "skip fetch" so we don't fire duplicate requests
   * once it lands. Falls back to `'UTC'` if the user has no value persisted.
   */
  globalTimeZone: string | null
  /** The dialog the bottom bar has grown into. */
  panel: HubPanel | null
  createProjectModalOpen: boolean
  createFolderModalOpen: boolean
  createFolderParentId: string | null
  createFolderProjectId: string | null
}

const initialState: UiState = {
  globalPeriod: 'week',
  globalDateFrom: INITIAL_PERIOD.from,
  globalDateTo: upToToday(INITIAL_PERIOD, todayIn(null)).to,
  globalPeriodEnd: INITIAL_PERIOD.to,
  // null = "still loading from UserSettingsContext". The provider hydrates
  // this on mount; until then view hooks block fetches so we don't run
  // queries with the wrong tz then re-run with the right one.
  globalTimeZone: null,
  panel: null,
  createProjectModalOpen: false,
  createFolderModalOpen: false,
  createFolderParentId: null,
  createFolderProjectId: null,
}

function showPeriod(state: UiState, range: { from: string; to: string }) {
  state.globalDateFrom = range.from
  state.globalPeriodEnd = range.to
  state.globalDateTo = upToToday(range, todayIn(state.globalTimeZone)).to
}

function showCurrentPeriod(state: UiState) {
  showPeriod(state, currentPeriod(state.globalPeriod, todayIn(state.globalTimeZone)))
}

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    openPanel(state, action: PayloadAction<HubPanel>) {
      state.panel = action.payload
    },
    closePanel(state) {
      state.panel = null
    },
    setGlobalPeriod(state, action: PayloadAction<DatePeriod>) {
      state.globalPeriod = action.payload
      showCurrentPeriod(state)
    },
    shiftGlobalPeriod(state, action: PayloadAction<1 | -1>) {
      const range = shiftPeriod(
        state.globalPeriod,
        { from: state.globalDateFrom, to: state.globalPeriodEnd },
        action.payload,
        todayIn(state.globalTimeZone),
      )
      if (range) showPeriod(state, range)
    },
    /**
     * Mirror the user's tz from `UserSettingsContext` into redux. Called by
     * the provider's effect whenever the context value changes (initial
     * load, auto-detect, settings save).
     */
    setGlobalTimeZone(state, action: PayloadAction<string | null>) {
      const today = todayIn(state.globalTimeZone)
      const wasCurrent = state.globalDateFrom <= today && today <= state.globalPeriodEnd
      state.globalTimeZone = action.payload
      // It may already be tomorrow there.
      if (wasCurrent) showCurrentPeriod(state)
    },
    openCreateProjectModal(state) {
      state.createProjectModalOpen = true
    },
    closeCreateProjectModal(state) {
      state.createProjectModalOpen = false
    },
    openCreateFolderModal(state, action: PayloadAction<{ parentId: string | null; projectId: string }>) {
      state.createFolderModalOpen = true
      state.createFolderParentId = action.payload.parentId
      state.createFolderProjectId = action.payload.projectId
    },
    closeCreateFolderModal(state) {
      state.createFolderModalOpen = false
      state.createFolderParentId = null
      state.createFolderProjectId = null
    },
  },
})

export const {
  openPanel,
  closePanel,
  setGlobalPeriod,
  shiftGlobalPeriod,
  setGlobalTimeZone,
  openCreateProjectModal,
  closeCreateProjectModal,
  openCreateFolderModal,
  closeCreateFolderModal,
} = uiSlice.actions
export default uiSlice.reducer
