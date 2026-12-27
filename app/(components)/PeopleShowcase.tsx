'use client'

/**
 * Auto-playing "merged users" showcase for the landing page: today's hub,
 * on a project's Users page, with the interactive demo's sample people.
 * A pointer picks someone, their profile opens in the bottom bar's dark
 * panel (sources, totals, one timeline of what they did), a visit opens
 * up, the panel scrolls, closes, and the next person is picked.
 *
 * Everything on screen is the real thing: the demo's `DemoProvider`,
 * `DemoUsersPage` (the hub's `PageBody` + people table), the hub's islands
 * and `MorphIsland`, and `DemoIslandPanel` → the hub's `PersonPanel`.
 * Only the pointer and the timing are this file's own.
 *
 * It's a picture, not a control: `inert`, so nothing in it takes focus or
 * clicks. It mounts once it nears the screen and only plays while seen.
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import { motion, useInView, useReducedMotion } from 'framer-motion'
import { MorphIsland } from '@/app/hub/(components)/navigation/islands/MorphIsland'
import { LogoIsland, SideIsland } from '@/app/hub/(components)/navigation/islands/SideIsland'
import { PROJECT_NAV, PROJECT_NAV_FOOTER } from '@/app/hub/(components)/navigation/projectNav'
import { DemoProvider, useDemoContext } from './InteractableDemo/(components)/context/DemoContext'
import type { DemoPage } from './InteractableDemo/(components)/context/demoContextTypes'
import { DemoBottomIsland } from './InteractableDemo/(components)/DemoBottomIsland'
import { DemoMobileTopBar } from './InteractableDemo/(components)/DemoMobileTopBar'
import { INITIAL_PROJECTS } from './InteractableDemo/(components)/demoMocks'
import { demoProjectLabel } from './InteractableDemo/(components)/demoProjectUtils'
import { DemoUsersPage } from './InteractableDemo/(components)/pages/DemoUsersPage'
import { DemoIslandPanel, panelTitle } from './InteractableDemo/(components)/panel/DemoIslandPanel'

/** The demo project the showcases sit in. */
export const SHOWCASE_PROJECT = INITIAL_PROJECTS[0]!

/** Who gets opened, in turn (ids from `DEMO_PEOPLE`). */
const CAST = ['p-1', 'p-3', 'p-5', 'p-2']

const NO_OP = () => {}
const BAR_ACTIONS = [
  { id: 'project', label: 'New project', run: NO_OP },
  { id: 'view', label: 'Create view', run: NO_OP },
  { id: 'chat', label: 'New chat', run: NO_OP },
]

/**
 * Mounts `children` inside a `DemoProvider` once the box nears the screen,
 * and tells them whether it's on screen now.
 */
export function ShowcaseMount({
  children,
}: {
  children: (playing: boolean) => React.ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  const near = useInView(ref, { once: true, margin: '300px 0px' })
  const seen = useInView(ref, { amount: 0.35 })
  return (
    <div ref={ref} inert className="h-full w-full bg-surface">
      {near && <DemoProvider>{children(seen)}</DemoProvider>}
    </div>
  )
}

/**
 * A project page of the hub, as the demo draws it: the page, the logo, the
 * project menu (when `navId` is given) and the bottom bar that grows into
 * the panel. The frame contains the phone top bar's `fixed`.
 */
export function ShowcaseHub({
  page,
  pageName,
  navId,
  showDates,
  frameRef,
  children,
}: {
  page: DemoPage
  pageName: string
  /** The menu item shown as current; leave out for no menu. */
  navId?: string
  showDates: boolean
  frameRef?: (el: HTMLDivElement | null) => void
  children: React.ReactNode
}) {
  const { goToPage, currentProjectId, panel, closePanel } = useDemoContext()
  const [frame, setFrame] = useState<HTMLDivElement | null>(null)
  const onFrame = useCallback(
    (el: HTMLDivElement | null) => {
      setFrame(el)
      frameRef?.(el)
    },
    [frameRef],
  )

  useEffect(() => {
    goToPage(page, SHOWCASE_PROJECT.id)
  }, [goToPage, page])

  return (
    <div
      ref={onFrame}
      className="relative flex h-full overflow-hidden bg-surface text-left font-sans [transform:translateZ(0)]"
    >
      <DemoMobileTopBar
        variant="project"
        projectName={demoProjectLabel(SHOWCASE_PROJECT)}
        projectWebsiteUrl={SHOWCASE_PROJECT.websiteUrl}
        projectLogoSrc={SHOWCASE_PROJECT.logoSrc}
      />
      <div className="dashboard flex h-full min-w-0 flex-1 flex-col overflow-hidden pt-[60px] lg:pt-0">
        {currentProjectId && children}
      </div>

      <div className="absolute top-4 left-4 z-40 hidden lg:block">
        <LogoIsland onHome={NO_OP} />
      </div>
      {navId && (
        <div className="absolute top-1/2 left-4 z-40 hidden -translate-y-1/2 lg:block">
          <SideIsland
            items={PROJECT_NAV}
            footerItems={PROJECT_NAV_FOOTER}
            activeId={navId}
            onSelect={NO_OP}
          />
        </div>
      )}
      <MorphIsland
        frame={frame}
        open={panel !== null}
        onClose={closePanel}
        label={panel ? panelTitle(panel) : ''}
        bar={<DemoBottomIsland showDates={showDates} activeActionId={null} actions={BAR_ACTIONS} />}
      >
        {panel && <DemoIslandPanel key={JSON.stringify(panel)} panel={panel} pageName={pageName} />}
      </MorphIsland>
    </div>
  )
}

export function PeopleShowcase() {
  return <ShowcaseMount>{playing => <PeoplePlayer playing={playing} />}</ShowcaseMount>
}

const wait = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms)
    signal.addEventListener('abort', () => {
      clearTimeout(timer)
      reject(signal.reason)
    })
  })

function PeoplePlayer({ playing }: { playing: boolean }) {
  const { openPanel, closePanel } = useDemoContext()
  const reduced = useReducedMotion()
  const [frame, setFrame] = useState<HTMLDivElement | null>(null)
  const [pointer, setPointer] = useState<{ x: number; y: number; down: boolean } | null>(null)

  useEffect(() => {
    if (!playing || !frame) return
    const run = new AbortController()
    const { signal } = run

    /**
     * The panel gives focus back to what had it when it opened. Someone
     * may have moved on since (it never had focus itself: this is inert),
     * so whatever has focus now keeps it.
     */
    const close = () => {
      const focused = document.activeElement as HTMLElement | null
      closePanel()
      setTimeout(() => {
        if (focused && focused !== document.activeElement && focused !== document.body) {
          focused.focus({ preventScroll: true })
        }
      }, 60)
    }

    const dialog = () => frame.querySelector<HTMLElement>('[role="dialog"]')

    const play = async () => {
      await wait(700, signal)
      for (let turn = 0; ; turn++) {
        const id = CAST[turn % CAST.length]!
        const index = Number(id.slice(2)) - 1
        const row = frame.querySelectorAll<HTMLElement>('tbody tr')[index]
        if (row) {
          const box = frame.getBoundingClientRect()
          const r = row.getBoundingClientRect()
          // Onto the name, a little in from the avatar.
          setPointer({ x: r.left - box.left + 96, y: r.top - box.top + r.height / 2, down: false })
          await wait(reduced ? 200 : 900, signal)
          setPointer(p => p && { ...p, down: true })
          await wait(160, signal)
          setPointer(p => p && { ...p, down: false })
        }
        openPanel({ kind: 'person', id })
        await wait(250, signal)
        setPointer(null)

        // Open their latest visit: the pages they read, in order.
        await wait(1600, signal)
        dialog()?.querySelector<HTMLElement>('[aria-expanded="false"]')?.click()

        // Read down their days, then back up.
        await wait(1300, signal)
        const scroller = dialog()?.querySelector<HTMLElement>('.overflow-y-auto')
        scroller?.scrollTo({ top: 320, behavior: reduced ? 'auto' : 'smooth' })
        await wait(2600, signal)
        scroller?.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' })
        await wait(1100, signal)

        close()
        await wait(1100, signal)
      }
    }
    play().catch(() => {})

    return () => {
      run.abort()
      setPointer(null)
      closePanel()
    }
  }, [playing, frame, openPanel, closePanel, reduced])

  return (
    <ShowcaseHub page="users" pageName="Users" navId="users" showDates={false} frameRef={setFrame}>
      <DemoUsersPage />
      {pointer && <Pointer {...pointer} />}
    </ShowcaseHub>
  )
}

/** The pointer that does the picking. Drawn, not the real one. */
function Pointer({ x, y, down }: { x: number; y: number; down: boolean }) {
  return (
    <motion.svg
      aria-hidden
      width="22"
      height="22"
      viewBox="0 0 24 24"
      initial={{ x: x + 60, y: y + 50, opacity: 0 }}
      animate={{ x, y, opacity: 1, scale: down ? 0.85 : 1 }}
      exit={{ opacity: 0 }}
      transition={{ type: 'spring', duration: 0.7, bounce: 0.1 }}
      className="pointer-events-none absolute top-0 left-0 z-30 drop-shadow-[0_2px_4px_rgba(27,27,27,0.3)]"
    >
      <path
        d="M4 2.5 19.5 12l-6.6 1.6L9.6 20 4 2.5Z"
        fill="#1b1b1b"
        stroke="#fff"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </motion.svg>
  )
}
