'use client'

import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import { Clock } from '@phosphor-icons/react'
import { useReducedMotion } from 'framer-motion'
import { RevealOnScroll } from '@/app/(components)/RevealOnScroll'
import { CtaButton } from '@/components/ui/CtaButton'
import { Pressable } from '@/components/ui/Pressable'
import { ListWidget } from '@/app/hub/(components)/widgets/list/ListWidget'
import { SentryIssuesWidget } from '@/app/hub/(components)/widgets/sentry/SentryIssuesWidget'
import { SourceIcon } from '@/app/hub/(components)/widgets/(components)/SourceIcon'
import { KeyTile, type KeyTileData } from '@/app/hub/(components)/widgets/overview/KeyTile'
import { OverviewChartWidget } from '@/app/hub/(components)/widgets/overview/OverviewChartWidget'
import {
  CustomerJourney,
  type Journey,
} from '@/app/hub/(components)/widgets/overview/CustomerJourney'
import {
  SubscriptionsSummary,
  type Subscriptions,
} from '@/app/hub/(components)/widgets/overview/SubscriptionsSummary'
import { MOCK_SENTRY_ISSUES_ACME } from '@/app/(components)/InteractableDemo/(components)/demoMocks'
import { SOURCE_STYLE } from '@/constants/trafficSources'
import type { CalendlyMeeting, OverviewChartResponse, SentryIssue } from '@/lib/api'
import type { OverviewChartMetrics, Widget } from '@/types/widget'

/** How long each integration stays on stage before the next one takes over. */
const ADVANCE_MS = 4500

const ConnectSection = () => {
  const sectionRef = useRef<HTMLElement>(null)
  const { activeIndex, select, setHovering } = useShowcaseRotation(sectionRef)
  const widgetsReady = useNearViewport(sectionRef)

  return (
    <section
      ref={sectionRef}
      data-canvas-window
      className="relative z-30 flex min-h-screen items-center px-6 py-24 md:px-[10vw]"
    >
      <div className="flex w-full flex-col gap-10 lg:flex-row lg:items-center lg:gap-16">
        <div className="flex flex-col gap-6 lg:w-[45%]">
          {/* Same ink-and-white pairing as the hero: black sets the line
              up, white lands it. */}
          <RevealOnScroll delay={0}>
            <h2
              className="text-balance text-4xl font-bold leading-[1.1] tracking-[-0.04em] text-black md:text-5xl md:leading-[1.05] xl:text-6xl"
              style={{ fontFamily: 'var(--font-bricolage)' }}
            >
              Connect your <br className="hidden md:block" />
              <span className="text-white">business systems</span>
            </h2>
          </RevealOnScroll>

          <RevealOnScroll delay={0.1}>
            <p className="max-w-md text-base leading-[1.45] text-black md:text-lg">
              Integrate business data from any platform you work with into a single page. See only
              data that matters.
            </p>
          </RevealOnScroll>

          <RevealOnScroll delay={0.18}>
            <CtaButton href="/hub/connections">View connections</CtaButton>
          </RevealOnScroll>

          <RevealOnScroll delay={0.26}>
            <IntegrationPicker activeIndex={activeIndex} onSelect={select} />
          </RevealOnScroll>
        </div>

        <RevealOnScroll delay={0.18} className="min-w-0 lg:flex-1">
          <IntegrationStage
            activeIndex={activeIndex}
            onHoverChange={setHovering}
            ready={widgetsReady}
          />
        </RevealOnScroll>
      </div>
    </section>
  )
}

export default ConnectSection

interface IntegrationPickerProps {
  activeIndex: number
  onSelect: (index: number) => void
}

const IntegrationPicker = ({ activeIndex, onSelect }: IntegrationPickerProps) => {
  return (
    <div className="mt-2 grid w-fit grid-cols-4 gap-4 md:gap-6">
      {INTEGRATIONS.map((integration, index) => {
        const active = index === activeIndex
        const planned = integration.planned != null

        return (
          <Pressable
            key={integration.name}
            press="none"
            onClick={() => onSelect(index)}
            aria-pressed={active}
            aria-label={planned ? `${integration.name} (coming soon)` : integration.name}
            // The selected logo is simply bigger and at full strength; the
            // rest sit back at 70% until hovered.
            className={`relative rounded-[18px] bg-white shadow-[0_4px_20px_rgba(0,0,0,0.15)] transition-all duration-200 ${
              active ? 'scale-110' : 'opacity-70 hover:scale-105 hover:opacity-100'
            }`}
          >
            <Image
              src={integration.logo}
              alt=""
              width={64}
              height={64}
              className="rounded-[14px]"
            />
            {planned && (
              <span className="absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full bg-black text-white shadow-[0_2px_6px_rgba(0,0,0,0.3)]">
                <Clock size={12} weight="bold" aria-hidden />
              </span>
            )}
          </Pressable>
        )
      })}
    </div>
  )
}

interface IntegrationStageProps {
  activeIndex: number
  onHoverChange: (hovering: boolean) => void
  /** Widgets mount once the section is nearly on screen — see `useNearViewport`. */
  ready: boolean
}

/**
 * Every integration's widgets stay mounted and stacked in the same box; only
 * the active one is shown. Swapping is then a cross-fade of things that
 * already exist — no charts are torn down and rebuilt on each turn, and the
 * box never changes size under the page (it holds its height while empty,
 * too, before the widgets mount).
 */
const IntegrationStage = ({ activeIndex, onHoverChange, ready }: IntegrationStageProps) => {
  return (
    <div
      className="relative mx-auto h-[448px] w-full max-w-[600px] lg:h-[500px]"
      onPointerEnter={e => {
        // Touch has no "leave", so only a mouse can hold the rotation.
        if (e.pointerType === 'mouse') onHoverChange(true)
      }}
      onPointerLeave={() => onHoverChange(false)}
    >
      {ready &&
        INTEGRATIONS.map((integration, index) => {
          const active = index === activeIndex

          return (
            <div
              key={integration.name}
              data-active={active}
              inert={!active}
              className="group/slide invisible absolute inset-0 opacity-0 transition-[opacity,visibility] duration-150 ease-out data-[active=true]:visible data-[active=true]:opacity-100"
            >
              {integration.planned ? (
                <PlannedIntegration integration={integration} />
              ) : (
                integration.widgets
              )}
            </div>
          )
        })}
    </div>
  )
}

/**
 * Shared by every piece on the stage: resting state is slightly low, small
 * and transparent; when its slide becomes active it rises into place. Leaving
 * is quick (150ms), arriving takes its time (500ms) — and each piece adds
 * its own delay so a cluster lands as a sequence, not a block.
 */
const PIECE =
  'opacity-0 translate-y-3 scale-[0.97] transition-[opacity,translate,scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] ' +
  'group-data-[active=true]/slide:opacity-100 group-data-[active=true]/slide:translate-y-0 group-data-[active=true]/slide:scale-100 group-data-[active=true]/slide:duration-500 ' +
  'motion-reduce:translate-y-0 motion-reduce:scale-100'

/** How a card floats on the coloured page: a neutral shadow, never a coloured glow. */
const FLOAT = 'shadow-[0_2px_6px_rgba(27,27,27,0.06),0_24px_48px_-16px_rgba(27,27,27,0.32)]'

/**
 * The white sheet a hub block sits on, as in the dashboard (`PageSheet`):
 * the block itself never touches the coloured page.
 */
const Sheet = ({ children, className = '' }: { children: React.ReactNode; className?: string }) => {
  return (
    <div className={`h-full overflow-hidden rounded-[20px] bg-white ${FLOAT} ${className}`}>
      {children}
    </div>
  )
}

/** One of the small tiles from the top row of a project's Overview. */
const Corner = ({ tile }: { tile: KeyTileData }) => {
  return (
    <div className={`w-max rounded-2xl ${FLOAT}`}>
      <KeyTile tile={tile} />
    </div>
  )
}

interface WidgetClusterProps {
  main: React.ReactNode
  /** Key tiles that overlap the main card's corners: top right, then
   *  bottom left. One is fine when the tool only has one. */
  corners: [KeyTileData] | [KeyTileData, KeyTileData]
}

/**
 * One hub block on a white sheet with key tiles hanging off opposite
 * corners — the same loose stack of cards the product video opens on. On
 * narrow screens the tiles sit side by side along the bottom edge instead.
 *
 * The tiles only bite into the sheet's padding (about 20px of each), so
 * they never cover the block's title, its buttons or its last line.
 */
const WidgetCluster = ({ main, corners }: WidgetClusterProps) => {
  const [topRight, bottomLeft] = corners

  return (
    <>
      <div
        className={`${PIECE} h-[348px] group-data-[active=true]/slide:delay-[40ms] lg:absolute lg:inset-x-0 lg:top-[76px] lg:h-[344px] xl:inset-x-[6%]`}
      >
        {main}
      </div>

      <div className="relative z-10 -mt-4 flex items-start justify-center gap-3 lg:contents">
        <div
          className={`${PIECE} z-10 rotate-[-2deg] group-data-[active=true]/slide:delay-[110ms] lg:absolute lg:right-0 lg:top-0 lg:rotate-[3deg]`}
        >
          <Corner tile={topRight} />
        </div>
        {bottomLeft && (
          <div
            className={`${PIECE} z-10 rotate-[2deg] group-data-[active=true]/slide:delay-[170ms] lg:absolute lg:bottom-0 lg:left-0 lg:rotate-[-2.5deg]`}
          >
            <Corner tile={bottomLeft} />
          </div>
        )}
      </div>
    </>
  )
}

/**
 * An integration that isn't built yet. Dashed outline instead of a solid
 * card, and the widgets it will bring listed by name with no numbers — a
 * plan, not a preview of data that doesn't exist.
 */
const PlannedIntegration = ({ integration }: { integration: Integration }) => {
  return (
    <div className="flex h-full items-start justify-center pt-6 lg:items-center lg:pt-0">
      <div
        className={`${PIECE} relative w-full max-w-[440px] rounded-2xl border-2 border-dashed border-white/80 bg-white/10 p-7 group-data-[active=true]/slide:delay-[40ms]`}
      >
        <span
          className={`${PIECE} absolute -top-4 right-5 rotate-[-6deg] whitespace-nowrap rounded-xl bg-white px-4 py-2 text-sm font-bold text-secondary shadow-[0_8px_20px_rgba(0,0,0,0.2)] group-data-[active=true]/slide:delay-[160ms]`}
        >
          Coming soon
        </span>

        <div className="flex items-center gap-4">
          <span className="shrink-0 rounded-[16px] bg-white shadow-[0_8px_24px_rgba(0,0,0,0.16)]">
            <Image
              src={integration.logo}
              alt=""
              width={56}
              height={56}
              className="rounded-[12px]"
            />
          </span>
          <div>
            <h3
              className="text-2xl font-semibold leading-tight tracking-tight text-white"
              style={{ fontFamily: 'var(--font-bricolage)' }}
            >
              {integration.name}
            </h3>
            <p className="mt-0.5 text-sm text-black">Integration is on the way</p>
          </div>
        </div>

        <ul className="mt-6 border-t border-dashed border-white/60">
          {integration.planned?.map(name => (
            <li
              key={name}
              className="flex items-center justify-between border-b border-dashed border-white/60 py-3 text-sm font-medium text-black"
            >
              {name}
              {/* Where the number will be. */}
              <span aria-hidden className="h-0.5 w-6 rounded-full bg-black/60" />
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

/**
 * Turns the stage to the next integration every few seconds. The turn waits
 * while the section is off screen, while a mouse is over the stage (so a
 * funnel step or a chart bar can be inspected), and for visitors who ask for
 * reduced motion — they switch by clicking a logo instead.
 */
const useShowcaseRotation = (sectionRef: React.RefObject<HTMLElement | null>) => {
  const [activeIndex, setActiveIndex] = useState(0)
  const [hovering, setHovering] = useState(false)
  const [inView, setInView] = useState(false)
  const reducedMotion = useReducedMotion()

  useEffect(() => {
    const section = sectionRef.current
    if (!section) return

    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), {
      threshold: 0.25,
    })
    observer.observe(section)
    return () => observer.disconnect()
  }, [sectionRef])

  const paused = !inView || hovering || reducedMotion

  // `activeIndex` is a dependency on purpose: picking a logo by hand
  // restarts the wait, so the choice gets its full time on stage.
  useEffect(() => {
    if (paused) return

    const timer = window.setTimeout(
      () => setActiveIndex(index => (index + 1) % INTEGRATIONS.length),
      ADVANCE_MS,
    )
    return () => window.clearTimeout(timer)
  }, [paused, activeIndex])

  return { activeIndex, select: setActiveIndex, setHovering }
}

/**
 * Mounts the widgets only once the section is about to come on screen, so the
 * page above doesn't pay for them on first load.
 */
const useNearViewport = (ref: React.RefObject<Element | null>) => {
  const [near, setNear] = useState(false)

  useEffect(() => {
    const element = ref.current
    if (!element || near) return

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setNear(true)
      },
      { rootMargin: '100% 0px' },
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [ref, near])

  return near
}

// ─── sample data ──────────────────────────────────────────────────────────────
//
// Every card below is a piece of a project's Overview in the hub, filled with
// sample numbers: the top row's key tiles (`useKeyTiles`), the graph, the
// ready-made blocks, and the widgets people add for Calendly and Sentry.

/**
 * Hides each widget's ⋮ menu (a 24px square trigger): nothing in it can work
 * on a marketing page. Other dropdowns, like the graph's metric buttons and
 * Sentry's filters, stay.
 */
const NO_TILE_MENUS = '[&_div:has(>.w-6[data-slot=dropdown-menu-trigger])]:hidden'

const STRIPE = { type: 'stripe_manual', name: 'Stripe' }
const POSTHOG = { type: 'posthog', name: 'PostHog' }

/** The saved view a hub widget is drawn from; only its name and tool show. */
const sampleView = (name: string, connectionType: string, type: string): Widget => ({
  id: `landing-${type}`,
  name,
  projectId: 'landing',
  folderId: '',
  connectionId: 'landing',
  connectionType,
  type,
  config: {},
  value: null,
  isPinned: false,
  userId: 'landing',
  createdAt: '',
})

const ignore = () => {}

const SUBSCRIPTIONS: Subscriptions = {
  // Six characters at most: on a small laptop the three numbers share 340px.
  mrr: 8240,
  previousMrr: 7480,
  subscribers: 214,
  cancelled: 5,
  currency: 'usd',
  topCustomers: [
    { id: 'alpha', name: 'Alpha Co', paid: 2480 },
    { id: 'beta', name: 'Beta Inc', paid: 1920 },
    { id: 'gamma', name: 'Gamma Studio', paid: 1380 },
  ],
}

/** "Mon, Dec 21": a recent day, written the way the hub's tiles write it. */
const daysAgo = (days: number) =>
  new Date(Date.now() - days * 86_400_000).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  })

const JOURNEY: Journey = { visitors: 10750, signups: 1505, customers: 376 }

const initial = (name: string) => (
  <span
    aria-hidden
    className="flex size-5 shrink-0 items-center justify-center rounded-full bg-hover-fill text-[10px] font-semibold text-foreground"
  >
    {name.charAt(0)}
  </span>
)

const source = (key: string, label: string) => (
  <SourceIcon sourceKey={key} label={label} logo={SOURCE_STYLE[key]?.logo} size={18} />
)

/** A week of visitors (bars) and average session time (line), from Google Analytics. */
const VISITS: [string, string, number, number][] = [
  ['Mon', '2026-03-30', 1240, 168],
  ['Tue', '2026-03-31', 1480, 182],
  ['Wed', '2026-04-01', 1610, 176],
  ['Thu', '2026-04-02', 1720, 194],
  ['Fri', '2026-04-03', 1980, 205],
  ['Sat', '2026-04-04', 1390, 158],
  ['Sun', '2026-04-05', 1330, 151],
]

const GA_CHART: OverviewChartResponse = {
  buckets: VISITS.map(([label, start, visitors, session]) => ({
    label,
    start,
    total: visitors,
    bySource: [
      { source: 'google', label: 'Google', color: '#F59E0B', value: Math.round(visitors * 0.46) },
      { source: 'direct', label: 'Direct', color: '#94a3b8', value: Math.round(visitors * 0.3) },
      { source: 'reddit', label: 'Reddit', color: '#FF4500', value: Math.round(visitors * 0.24) },
    ],
    secondary: session,
  })),
  totalPrimary: VISITS.reduce((n, [, , visitors]) => n + visitors, 0),
  totalSecondary: 179,
  trafficProvider: 'google_analytics',
}

const GA_METRICS: OverviewChartMetrics = {
  primaryMetric: 'visitors',
  secondaryMetric: 'avg_session_sec',
}

/** The graph from the top of Overview. Its metric buttons work, with nothing saved. */
const VisitorsGraph = () => {
  const [metrics, setMetrics] = useState(GA_METRICS)

  return (
    <OverviewChartWidget
      view={sampleView('Overview', 'google_analytics', 'project_overview')}
      // A finished week, so Google's "still processing" note stays away.
      dateFrom={VISITS[0][1]}
      dateTo={VISITS[VISITS.length - 1][1]}
      metrics={metrics}
      // Only the two metrics drawn here have numbers; anything else keeps them.
      onMetricsChange={next =>
        setMetrics(
          next.primaryMetric === 'visitors' && next.secondaryMetric === 'avg_session_sec'
            ? next
            : GA_METRICS,
        )
      }
      chart={GA_CHART}
      loading={false}
      error={null}
      onRefresh={ignore}
      connectionsOverride={[]}
      posthogEventsOverride={[]}
      fillHeight
    />
  )
}

/** Calendly's calls run on the visitor's clock: always today. */
const todayAt = (hour: number, minute = 0) => {
  const at = new Date()
  at.setHours(hour, minute, 0, 0)
  return at.toISOString()
}

const CALLS: CalendlyMeeting[] = [
  ['Onboarding call', 'Alice Kim', 9, 0, 30],
  ['Product demo', 'Bob Smith', 11, 0, 45],
  ['Strategy review', 'Carol Wu', 14, 30, 30],
  ['Quarterly check-in', 'Dan Lee', 16, 0, 30],
  ['Renewal call', 'Eve Park', 17, 15, 30],
].map(([name, invitee, hour, minute, length]) => ({
  name: name as string,
  startTime: todayAt(hour as number, minute as number),
  endTime: todayAt(hour as number, (minute as number) + (length as number)),
  bookingUri: '#',
  description: null,
  invitees: [{ name: invitee as string, email: '' }],
}))

/** The sample errors; their "last seen" is already kept recent. */
const ISSUES: SentryIssue[] = MOCK_SENTRY_ISSUES_ACME

const callTime = (iso: string) =>
  new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })

interface Integration {
  name: string
  logo: string
  /** Live integrations: the widgets shown on stage. */
  widgets?: React.ReactNode
  /** Integrations still being built: the widgets they will bring. */
  planned?: string[]
}

// Each integration shows what the hub gives it today: its ready-made block or
// widget on Overview, and its tiles from the top row.
const INTEGRATIONS: Integration[] = [
  {
    name: 'Stripe',
    logo: '/landing/logos/stripe_logo.png',
    widgets: (
      <WidgetCluster
        main={
          <Sheet className="p-5 lg:p-6">
            <SubscriptionsSummary data={SUBSCRIPTIONS} sources={[STRIPE]} />
          </Sheet>
        }
        corners={[
          {
            id: 'best-day',
            label: 'Best day',
            look: 'card',
            dark: true,
            items: [
              { value: '$2,940', name: daysAgo(2) },
              { value: '$2,610', name: daysAgo(5) },
              { value: '$2,180', name: daysAgo(9) },
            ],
          },
          {
            id: 'conversion',
            label: 'Conversion',
            look: 'stat',
            value: '3.5%',
            change: { percent: 9.4, good: true },
          },
        ]}
      />
    ),
  },
  {
    name: 'PostHog',
    logo: '/landing/logos/posthog_logo.png',
    widgets: (
      <WidgetCluster
        main={
          <Sheet className="p-5 lg:p-6">
            <CustomerJourney journey={JOURNEY} sources={[POSTHOG, STRIPE]} />
          </Sheet>
        }
        corners={[
          {
            id: 'event:signed_up',
            label: 'Signed up',
            look: 'stat',
            value: '1,505',
            change: { percent: 8.2, good: true },
          },
          {
            id: 'event:trial_started',
            label: 'Trial started',
            look: 'stat',
            value: '516',
            change: { percent: 12.6, good: true },
          },
        ]}
      />
    ),
  },
  {
    name: 'Calendly',
    logo: '/landing/logos/calendly_logo.png',
    widgets: (
      <WidgetCluster
        main={
          <Sheet className={`p-2 ${NO_TILE_MENUS}`}>
            <ListWidget
              chromeless
              view={sampleView("Today's calls", 'calendly', 'calendly_meetings_list')}
              meetings={CALLS}
              loading={false}
              error={null}
            />
          </Sheet>
        }
        corners={[
          {
            id: 'next-call',
            label: 'Next call',
            look: 'card',
            items: CALLS.map(call => {
              const name = call.invitees[0]!.name
              return { value: callTime(call.startTime), name, icon: initial(name) }
            }),
          },
        ]}
      />
    ),
  },
  {
    name: 'Google Analytics',
    logo: '/landing/logos/ga4_logo.png',
    widgets: (
      <WidgetCluster
        main={
          <Sheet className={`flex flex-col p-4 lg:p-5 ${NO_TILE_MENUS}`}>
            <VisitorsGraph />
          </Sheet>
        }
        corners={[
          {
            id: 'top-source',
            label: 'Top source',
            look: 'card',
            items: [
              { value: '4,670', name: 'Google', icon: source('google', 'Google') },
              { value: '3,120', name: 'Direct', icon: source('direct', 'Direct') },
              { value: '2,350', name: 'Reddit', icon: source('reddit', 'Reddit') },
            ],
          },
          {
            id: 'online',
            label: 'Online',
            look: 'stat',
            value: '42',
            change: null,
            live: true,
          },
        ]}
      />
    ),
  },
  {
    name: 'Gmail',
    logo: '/landing/logos/gmail_logo.png',
    planned: ['Received today', 'Unread'],
  },
  {
    name: 'Sentry',
    logo: '/landing/logos/sentry_logo.png',
    widgets: (
      <WidgetCluster
        main={
          <Sheet className={`p-2 ${NO_TILE_MENUS}`}>
            <SentryIssuesWidget
              chromeless
              view={sampleView('Errors', 'sentry', 'sentry_issues_list')}
              onUntrack={ignore}
              onPin={ignore}
              isPinned={false}
              issues={ISSUES}
              loading={false}
              error={null}
              period="7d"
              sort="frequent"
            />
          </Sheet>
        }
        corners={[
          {
            id: 'errors',
            label: 'Errors',
            look: 'stat',
            value: String(ISSUES.length),
            change: null,
          },
        ]}
      />
    ),
  },
  {
    name: 'Notion',
    logo: '/landing/logos/notion_logo.png',
    planned: ['Pages', 'Edits today'],
  },
  {
    name: 'Datafast',
    logo: '/connections/datafast_icon.png',
    planned: ['Visitors', 'Page views'],
  },
]
