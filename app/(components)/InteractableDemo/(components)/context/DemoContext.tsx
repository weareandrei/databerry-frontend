'use client'

/**
 * Single source of truth for the interactable demo on the landing
 * page. Keeps all demo state — projects, folders, views, pinned set,
 * connections, the current page, the global date pill, the chat log,
 * and the "demo doesn't support X" notice — in one provider so demo
 * components prop-drill from here rather than reaching for the real
 * `useDashboard()` / Redux.
 *
 * Why one big provider (not three smaller hooks like before)?
 *   - Cross-cutting mutations need it. Deleting a project must
 *     cascade to its folders + views + pin set; renaming a folder
 *     should keep child folders consistent. With three independent
 *     hooks, those side-effects had nowhere clean to live.
 *   - The demo lives inside *one* `<DemoProvider>` mount on the
 *     landing page. There's no "lazy load" or split-screen scenario
 *     where one slice of demo state would benefit from being
 *     separate. So one provider keeps things simple.
 *
 * Real components must NOT import from this file — the boundary is
 * one-way: demo can import shared tile primitives, but real-mode
 * code (`hub/...`) is provider-free.
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import {
  INITIAL_CONNECTIONS,
  INITIAL_FOLDERS,
  INITIAL_PROJECTS,
  type DemoConnection,
  type DemoFolder,
  type DemoProject,
} from '../demoMocks'
import { INITIAL_VIEWS, type DemoView } from './demoSeedViews'
import { loadDemoTimeSeries, type DemoTimeSeriesRow } from './demoTimeSeries'
import type { DemoContextValue, DemoHomeTab, DemoPage, DemoPanel, DemoStep, DistributiveOmit } from './demoContextTypes'
import { useDemoGlobalDate } from './demoDate'
import { deriveView } from './deriveDemoView'
import { useDemoChat } from './demoChat'
import { collectFolderIds, uid } from './demoHelpers'

// ─── Types re-exported for callers ────────────────────────────────────────

export type {
  DemoProject,
  DemoFolder,
  DemoConnection,
  DemoView,
}
export type {
  DemoPage,
  DemoChatMessage,
  DemoGlobalDate,
} from './demoContextTypes'
export { DEMO_POSTHOG_EVENTS, buildOverviewChart } from './demoOverviewChart'
export { PRECONFIGURED_QA, DEMO_SCRIPT, DEMO_STARTERS, type DemoQA } from './demoChat'

const DemoContext = createContext<DemoContextValue | null>(null)

// ─── Provider ─────────────────────────────────────────────────────────────

/** What a project's top row starts with, after revenue and visitors. */
const DEFAULT_KEY_NUMBERS: readonly string[] = [
  'top-customer',
  'best-day',
  'conversion',
  'session',
  'online',
  'pageviews',
  'mrr',
]

export function DemoProvider({ children }: { children: React.ReactNode }) {
  // Navigation — opens on home, matching `/hub/home`.
  const [pageOpen, setPageOpen] = useState<DemoPage>('home')
  const [currentProjectId, setCurrentProjectId] = useState<string | null>(null)

  // Date pill
  const { globalDate, setGlobalPeriod, shiftGlobalPeriod } =
    useDemoGlobalDate()

  // Entities
  const [projects, setProjects] = useState<DemoProject[]>(INITIAL_PROJECTS)
  const [folders, setFolders] = useState<DemoFolder[]>(INITIAL_FOLDERS)
  // `rawViews` is the editable source of truth that mutations
  // (rename/delete/pin/createView) operate on. The exported `views`
  // (further down) is `rawViews.map(deriveView(...))` — every numeric
  // mock value re-computed from the CSV time series for the current
  // `globalDate`.
  const [rawViews, setRawViews] = useState<DemoView[]>(INITIAL_VIEWS)
  const [connections, setConnections] = useState<DemoConnection[]>(INITIAL_CONNECTIONS)

  // ─── Time-series CSV ──────────────────────────────────────────────────
  // Loaded once on mount (cached at module level — see
  // `loadDemoTimeSeries()`). Until the fetch resolves we have an empty
  // array; `deriveView` and `buildOverviewChart` short-circuit on that
  // and the demo renders the seed/static numbers as a fallback so
  // there's never a flash of zeroes.
  const [timeSeries, setTimeSeries] = useState<DemoTimeSeriesRow[]>([])
  useEffect(() => {
    let alive = true
    void loadDemoTimeSeries().then(rows => {
      if (alive) setTimeSeries(rows)
    })
    return () => {
      alive = false
    }
  }, [])

  // Chat
  const { chat, sendChatMessage: send, clearChat, pushChatMessage } = useDemoChat()

  // First steps
  const [homeTab, setHomeTab] = useState<DemoHomeTab>('ask')
  const [doneSteps, setDoneSteps] = useState<ReadonlySet<DemoStep>>(new Set())
  const finishStep = useCallback((step: DemoStep) => {
    setDoneSteps(prev => (prev.has(step) ? prev : new Set(prev).add(step)))
  }, [])
  const sendChatMessage = useCallback(
    (content: string, answer?: string) => {
      send(content, answer)
      finishStep('ask')
    },
    [send, finishStep],
  )

  // Notice
  const [notice, setNotice] = useState<string | null>(null)

  // ─── Navigation ────────────────────────────────────────────────────────
  const [panel, setPanel] = useState<DemoPanel | null>(null)
  const closePanel = useCallback(() => setPanel(null), [])

  const goToPage = useCallback((page: DemoPage, projectId: string | null = null) => {
    // Connections aren't a page: they open over whatever you're looking at.
    if (page === 'connections') return setPanel({ kind: 'connections' })
    setPanel(null)
    setPageOpen(page)
    // The caller decides scoping: project surfaces pass a project id (so
    // the sidebar shows), home + global connections pass null.
    setCurrentProjectId(projectId)
  }, [])

  // ─── Key numbers ───────────────────────────────────────────────────────
  const [pickedNumbers, setPickedNumbers] = useState<Record<string, readonly string[]>>({})
  const keyNumbers = useCallback(
    (projectId: string) => pickedNumbers[projectId] ?? DEFAULT_KEY_NUMBERS,
    [pickedNumbers],
  )
  const toggleKeyNumber = useCallback((projectId: string, id: string) => {
    setPickedNumbers(prev => {
      const now = prev[projectId] ?? DEFAULT_KEY_NUMBERS
      const next = now.includes(id) ? now.filter(n => n !== id) : [...now, id]
      return { ...prev, [projectId]: next }
    })
  }, [])

  // ─── Project mutations ─────────────────────────────────────────────────
  const createProject = useCallback((name: string): string => {
    const id = uid('proj')
    setProjects(prev => [...prev, { id, name, websiteUrl: null, logoSrc: null }])
    return id
  }, [])
  const renameProject = useCallback((id: string, name: string) => {
    setProjects(prev => prev.map(p => p.id === id ? { ...p, name } : p))
  }, [])
  const deleteProject = useCallback((id: string) => {
    // Cascade: drop the project's folders + views first, then the project.
    setFolders(prev => prev.filter(f => f.projectId !== id))
    setRawViews(prev => prev.filter(v => v.projectId !== id))
    setProjects(prev => prev.filter(p => p.id !== id))
    // If the user was viewing this project, route home.
    setCurrentProjectId(curr => curr === id ? null : curr)
    setPageOpen(p => (currentProjectId === id ? 'home' : p))
  }, [currentProjectId])

  // ─── Folder mutations ──────────────────────────────────────────────────
  const createFolder = useCallback(
    (name: string, projectId: string, parentId: string | null = null): string => {
      const id = uid('fld')
      setFolders(prev => [...prev, { id, name, projectId, parentId }])
      return id
    },
    [],
  )
  const renameFolder = useCallback((id: string, name: string) => {
    setFolders(prev => prev.map(f => f.id === id ? { ...f, name } : f))
  }, [])
  const deleteFolder = useCallback((id: string) => {
    // Cascade: collect this folder + all descendants, drop their views too.
    setFolders(prev => {
      const ids = collectFolderIds(id, prev)
      // Drop views housed in those folders.
      setRawViews(vs => vs.filter(v => !v.folderId || !ids.has(v.folderId)))
      return prev.filter(f => !ids.has(f.id))
    })
  }, [])

  // ─── View mutations ────────────────────────────────────────────────────
  // Each mutation that uses spread on a `DemoView` casts the result
  // through `unknown` to coerce back to the discriminated union —
  // see `togglePin` below for the rationale.
  const createView = useCallback(
    (input: DistributiveOmit<DemoView, 'id'>): string => {
      const id = uid('view')
      const newView = { id, ...input } as unknown as DemoView
      setRawViews(prev => [...prev, newView])
      finishStep('view')
      return id
    },
    [finishStep],
  )
  const renameView = useCallback((id: string, name: string) => {
    setRawViews(prev =>
      prev.map(v =>
        v.id === id ? ({ ...v, name } as unknown as DemoView) : v,
      ),
    )
  }, [])
  const deleteView = useCallback((id: string) => {
    setRawViews(prev => prev.filter(v => v.id !== id))
  }, [])
  const reorderViews = useCallback((ids: string[]) => {
    setRawViews(prev => {
      const byId = new Map(prev.map(v => [v.id, v]))
      const moved = ids.flatMap(id => byId.get(id) ?? [])
      const moving = new Set(moved.map(v => v.id))
      let next = 0
      return prev.map(v => (moving.has(v.id) ? moved[next++] : v))
    })
  }, [])
  const togglePin = useCallback((viewId: string) => {
    // Discriminated-union ergonomics: spread (`{...v, pinned: !pinned}`)
    // widens TypeScript's inferred element type because the compiler
    // can't see the spread is identity-except-`pinned`. The double cast
    // (`as unknown as DemoView`) is the safest way to coerce — going
    // through `unknown` bypasses TS's "are these compatible?" check
    // while still producing the right runtime value.
    setRawViews(prev =>
      prev.map(v =>
        v.id === viewId
          ? ({ ...v, pinned: !v.pinned } as unknown as DemoView)
          : v,
      ),
    )
  }, [])

  // ─── Connection mutations ──────────────────────────────────────────────
  const createConnection = useCallback(
    (type: string, name: string, projectId: string | null = null): string => {
      const id = uid('conn')
      setConnections(prev => [...prev, { id, name, type, projectId }])
      return id
    },
    [],
  )
  const deleteConnection = useCallback((id: string) => {
    setConnections(prev => prev.filter(c => c.id !== id))
  }, [])

  // ─── Notice ────────────────────────────────────────────────────────────
  const showNotice = useCallback((message: string) => setNotice(message), [])
  const dismissNotice = useCallback(() => setNotice(null), [])

  // ─── Derived state ─────────────────────────────────────────────────────
  //
  // `views` exposed to consumers is the date-aware overlay: each raw
  // seed view passes through `deriveView` which replaces `mockValue` /
  // `chartTotal` / `chartPoints` with values aggregated from the CSV
  // for the current `globalDate` range. When the CSV hasn't loaded yet
  // (or a view has no derivation specified), the seed value passes
  // through unchanged — see `deriveView`'s short-circuit.
  const views = useMemo(
    () => rawViews.map(v => deriveView(v, globalDate, timeSeries)),
    [rawViews, globalDate, timeSeries],
  )

  // `pinnedViewIds` keys off the raw set, not the derived one — the
  // `pinned` flag never differs between raw and derived (`deriveView`
  // only touches numeric fields), and depending on `views` would
  // re-create this array every time the date range moved.
  const pinnedViewIds = useMemo(
    () => rawViews.filter(v => v.pinned).map(v => v.id),
    [rawViews],
  )

  const value: DemoContextValue = {
    pageOpen,
    currentProjectId,
    goToPage,
    panel,
    openPanel: setPanel,
    closePanel,
    homeTab,
    setHomeTab,
    doneSteps,
    finishStep,
    keyNumbers,
    toggleKeyNumber,
    globalDate,
    setGlobalPeriod,
    shiftGlobalPeriod,
    projects,
    folders,
    views,
    connections,
    pinnedViewIds,
    timeSeries,
    createProject,
    renameProject,
    deleteProject,
    createFolder,
    renameFolder,
    deleteFolder,
    createView,
    renameView,
    deleteView,
    reorderViews,
    togglePin,
    createConnection,
    deleteConnection,
    chat,
    sendChatMessage,
    clearChat,
    pushChatMessage,
    notice,
    showNotice,
    dismissNotice,
  }

  return <DemoContext.Provider value={value}>{children}</DemoContext.Provider>
}

export function useDemoContext(): DemoContextValue {
  const ctx = useContext(DemoContext)
  if (!ctx) throw new Error('useDemoContext must be used within DemoProvider')
  return ctx
}
