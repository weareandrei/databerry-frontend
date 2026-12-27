'use client'

import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowRight, Check } from '@phosphor-icons/react'
import { RevealOnScroll } from '@/app/(components)/RevealOnScroll'
import { Pressable } from '@/components/ui/Pressable'
import { SHOWCASE_WIDGETS, useNearViewport } from '@/app/(components)/landingWidgets'
import { BottomBar } from '@/app/hub/(components)/navigation/islands/BottomBar'
import { ISLAND_SURFACE } from '@/app/hub/(components)/navigation/islands/Island'
import { OverviewChartWidget } from '@/app/hub/(components)/widgets/overview/OverviewChartWidget'
import {
  HeadlineNumbers,
  type HeadlineNumber,
} from '@/app/hub/(components)/widgets/overview/HeadlineNumbers'
import { KeyTile } from '@/app/hub/(components)/widgets/overview/KeyTile'
import { HEADLINE_HINTS } from '@/app/hub/(components)/widgets/overview/metricHints'
import { SubscriptionsSummary } from '@/app/hub/(components)/widgets/overview/SubscriptionsSummary'
import {
  buildOverviewChart,
  DEMO_POSTHOG_EVENTS,
  DemoProvider,
  useDemoContext,
} from '@/app/(components)/InteractableDemo/(components)/context/DemoContext'
import {
  demoMrr,
  demoSubscriptions,
  demoTotal,
} from '@/app/(components)/InteractableDemo/(components)/context/demoOverviewChart'
import { TODAY_ISO } from '@/app/(components)/InteractableDemo/(components)/context/demoDate'
import {
  MOCK_OVERVIEW_CHARTS,
  MOCK_STRIPE_TOP_CUSTOMERS,
} from '@/app/(components)/InteractableDemo/(components)/demoMocks'
import { demoProjectLabel } from '@/app/(components)/InteractableDemo/(components)/demoProjectUtils'
import { DemoLiveValueWidget } from '@/app/(components)/InteractableDemo/(components)/DemoLiveValueWidget'
import {
  DemoSearchesComparison,
  DemoTrafficComparison,
} from '@/app/(components)/InteractableDemo/(components)/projects/DemoComparisons'
import { useDemoKeyTiles } from '@/app/(components)/InteractableDemo/(components)/projects/useDemoKeyTiles'
import type { OverviewChartMetrics, OverviewPrimaryMetric, Widget } from '@/types/widget'
import { cn } from '@/lib/utils'
import { comparisonRange, formatIsoDateRange } from '@/utils/dateHelpers'

/**
 * "All in one platform" — four things the dashboard does, one per row.
 *
 * Desktop: the rows scroll on the left while one dashboard preview stays
 * pinned on the right and swaps to match the row being read. Below `lg`
 * there is no room for two columns, so each row carries its own preview.
 */
const FeaturesSection = () => {
  const sectionRef = useRef<HTMLElement>(null)
  const isDesktop = useIsDesktop()
  const widgetsReady = useNearViewport(sectionRef)
  const { activeIndex, anchorRefs, scrollToFeature } = useActiveFeature()

  return (
    <section
      ref={sectionRef}
      id="features-section"
      className="relative bg-gradient-to-b from-white via-surface to-white px-4 py-24 md:px-[10vw] md:py-32"
    >
      {/* Header cluster — same centred H2 + subhead as the Merged users,
          Timeline and Agent mode sections. */}
      <div className="mx-auto flex max-w-3xl flex-col items-center text-center">
        <RevealOnScroll delay={0} y={16}>
          <h2
            className="text-4xl font-semibold tracking-tight text-foreground md:text-5xl"
            style={{ fontFamily: 'var(--font-bricolage)' }}
          >
            All in one platform
          </h2>
        </RevealOnScroll>
        <RevealOnScroll delay={0.05} y={16}>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground">
            For marketing, sales, finance and product teams — every metric that matters on a single
            page.
          </p>
        </RevealOnScroll>
      </div>

      <div className="mt-10 flex items-start gap-16 lg:mt-16">
        <div className="w-full min-w-0 lg:w-[42%]">
          {FEATURES.map((feature, index) => (
            <FeatureRow
              key={feature.title}
              feature={feature}
              active={index === activeIndex}
              anchorRef={el => {
                anchorRefs.current[index] = el
              }}
              onSelect={() => scrollToFeature(index)}
              // Until the viewport is known both layouts render and CSS
              // picks one; after that only the one in use stays mounted.
              showPreview={isDesktop !== true}
              widgetsReady={widgetsReady}
            />
          ))}
        </div>

        {isDesktop !== false && (
          <div className="sticky top-[max(6rem,calc(50vh-16rem))] hidden min-w-0 flex-1 lg:block">
            <RevealOnScroll delay={0.1} y={20}>
              <ShowcaseFrame className="relative h-[512px]">
                {FEATURES.map((feature, index) => {
                  const active = index === activeIndex

                  return (
                    <div
                      key={feature.title}
                      data-active={active}
                      inert={!active}
                      // All four previews stay mounted, stacked in one
                      // fixed box; a swap is a cross-fade. Out is quick
                      // (150ms), in takes a beat longer (300ms).
                      className="invisible absolute inset-0 translate-y-2 p-5 opacity-0 transition-[opacity,translate,visibility] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] data-[active=true]:visible data-[active=true]:translate-y-0 data-[active=true]:opacity-100 data-[active=true]:duration-300 motion-reduce:translate-y-0"
                    >
                      {widgetsReady && <feature.Preview active={active} />}
                    </div>
                  )
                })}
              </ShowcaseFrame>
            </RevealOnScroll>
          </div>
        )}
      </div>
    </section>
  )
}

export default FeaturesSection

interface FeatureRowProps {
  feature: Feature
  active: boolean
  anchorRef: (el: HTMLElement | null) => void
  onSelect: () => void
  showPreview: boolean
  /** Widgets mount once the section is nearly on screen — see `useNearViewport`. */
  widgetsReady: boolean
}

/**
 * One feature: who it is for (the heading), what it does for them (one
 * line), and three specifics. On desktop the row being read is at full
 * strength and the others step back — but stay readable.
 */
const FeatureRow = ({
  feature,
  active,
  anchorRef,
  onSelect,
  showPreview,
  widgetsReady,
}: FeatureRowProps) => {
  return (
    <div
      data-active={active}
      className="group/row border-t border-stroke py-10 first:border-t-0 first:pt-0 lg:py-14"
    >
      <h3
        ref={anchorRef}
        className="text-3xl font-semibold tracking-tight text-foreground transition-colors duration-300 lg:group-data-[active=false]/row:text-foreground/50"
        style={{ fontFamily: 'var(--font-bricolage)' }}
      >
        <Pressable press="none" onClick={onSelect} className="rounded-sm text-left">
          {feature.title}
        </Pressable>
      </h3>

      <p className="mt-3 max-w-[36ch] text-pretty text-lg leading-snug text-foreground/80 transition-colors duration-300 lg:group-data-[active=false]/row:text-muted-foreground">
        {feature.pitch}
      </p>

      <ul className="mt-6 flex flex-col gap-2.5">
        {feature.facts.map(fact => (
          <li
            key={fact}
            className="flex items-start gap-2.5 text-sm leading-snug text-foreground/70 transition-colors duration-300 lg:group-data-[active=false]/row:text-muted-foreground"
          >
            <Check
              size={14}
              weight="bold"
              aria-hidden
              className="mt-[3px] shrink-0 text-secondary transition-colors duration-300 lg:group-data-[active=false]/row:text-subtle"
            />
            {fact}
          </li>
        ))}
      </ul>

      {showPreview && (
        <div className="mt-8 lg:hidden">
          <ShowcaseFrame className="h-[500px] p-4">
            {widgetsReady && <feature.Preview active />}
          </ShowcaseFrame>
        </div>
      )}

      <Link
        href="/signup"
        className="group/cta mt-7 inline-flex items-center gap-1.5 text-sm font-medium text-secondary transition-colors hover:text-secondary/80"
      >
        {feature.cta}
        <ArrowRight
          size={14}
          weight="bold"
          aria-hidden
          className="transition-transform duration-200 ease-out group-hover/cta:translate-x-0.5"
        />
      </Link>
    </div>
  )
}

/**
 * One of the dashboard's white sheets, lifted off the page. The previews
 * inside are the hub's own blocks, laid on it the way the project page
 * lays them; any grey panel they bring sits inside this sheet.
 */
const ShowcaseFrame = ({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) => {
  return (
    <div
      className={cn(
        SHOWCASE_WIDGETS,
        '@container overflow-hidden rounded-[28px] border border-stroke bg-white text-left shadow-[0_0_48px_8px_rgba(0,0,0,0.06)]',
        className,
      )}
    >
      {children}
    </div>
  )
}

/**
 * Which row is being read: the one whose heading sits in a band across the
 * middle of the screen. Watching the headings (not the whole rows) means at
 * most one is in the band at a time, so the preview never flickers between
 * two candidates.
 */
const useActiveFeature = () => {
  const [activeIndex, setActiveIndex] = useState(0)
  const anchorRefs = useRef<(HTMLElement | null)[]>([])

  useEffect(() => {
    const observer = new IntersectionObserver(
      entries => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue
          const index = anchorRefs.current.indexOf(entry.target as HTMLElement)
          if (index !== -1) setActiveIndex(index)
        }
      },
      { rootMargin: '-25% 0px -50% 0px' },
    )
    anchorRefs.current.forEach(el => el && observer.observe(el))
    return () => observer.disconnect()
  }, [])

  const scrollToFeature = (index: number) => {
    anchorRefs.current[index]?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  return { activeIndex, anchorRefs, scrollToFeature }
}

const DESKTOP_QUERY = '(min-width: 1024px)'

/** `undefined` on the server and during hydration, then the real answer. */
const useIsDesktop = () => {
  return useSyncExternalStore<boolean | undefined>(
    onChange => {
      const query = window.matchMedia(DESKTOP_QUERY)
      query.addEventListener('change', onChange)
      return () => query.removeEventListener('change', onChange)
    },
    () => window.matchMedia(DESKTOP_QUERY).matches,
    () => undefined,
  )
}

// ─── previews ─────────────────────────────────────────────────────────────────
//
// Each one is a slice of today's project page (`/hub/project/…`): the hub's
// own components, fed by the interactive demo's sample data. Every preview
// has its own `DemoProvider`, so changing the dates in one leaves the others
// alone. Memoised — switching the active row only re-renders the two
// previews whose `active` changed.

const PROJECT_ID = 'proj-acme'

interface PreviewProps {
  /** On screen right now (desktop shows one of four at a time). */
  active: boolean
}

/** The shell `OverviewChartWidget` reads its id and project from. */
const OVERVIEW_VIEW = (projectId: string): Widget => ({
  id: `features-overview-${projectId}`,
  name: 'Overview',
  projectId,
  folderId: '',
  connectionId: null,
  connectionType: 'project_overview',
  type: 'project_overview',
  config: {},
  value: null,
  isPinned: false,
  userId: 'demo',
  createdAt: '',
})

/** The project page's graph, for the demo's dates. Its metric buttons work. */
const OverviewGraph = ({
  projectId = PROJECT_ID,
  initial,
}: {
  projectId?: string
  initial: OverviewChartMetrics
}) => {
  const { globalDate, timeSeries, connections } = useDemoContext()
  const [metrics, setMetrics] = useState(initial)
  const posthog = useMemo(() => connections.filter(c => c.type === 'posthog'), [connections])

  const chart = useMemo(() => {
    if (timeSeries.length === 0) return MOCK_OVERVIEW_CHARTS[projectId] ?? null
    return buildOverviewChart(
      projectId,
      globalDate,
      timeSeries,
      metrics.primaryMetric ?? 'visitors',
      metrics.secondaryMetric,
      metrics.primaryConnectionMetric?.eventName,
      metrics.secondaryConnectionMetric?.eventName,
    )
  }, [projectId, globalDate, timeSeries, metrics])

  return (
    <OverviewChartWidget
      view={OVERVIEW_VIEW(projectId)}
      dateFrom={globalDate.from}
      dateTo={globalDate.to}
      metrics={metrics}
      onMetricsChange={setMetrics}
      chart={chart}
      loading={false}
      error={null}
      onRefresh={() => {}}
      fillHeight
      connectionsOverride={posthog}
      posthogEventsOverride={DEMO_POSTHOG_EVENTS}
    />
  )
}

/** The always-there numbers at the start of the page's top row. */
const Headlines = ({
  projectId = PROJECT_ID,
  show,
}: {
  projectId?: string
  show: readonly ('revenue' | 'visitors')[]
}) => {
  const { globalDate, timeSeries } = useDemoContext()
  const before = comparisonRange(globalDate, globalDate.period)
  const total = (metric: OverviewPrimaryMetric) => ({
    loading: timeSeries.length === 0,
    value: demoTotal(projectId, globalDate, timeSeries, metric),
    previous: demoTotal(projectId, before, timeSeries, metric),
  })
  const all: Record<'revenue' | 'visitors', HeadlineNumber> = {
    revenue: {
      id: 'revenue',
      label: 'Revenue',
      hint: HEADLINE_HINTS.revenue,
      format: 'money',
      ...total('revenue'),
    },
    visitors: {
      id: 'visitors',
      label: 'Visitors',
      hint: HEADLINE_HINTS.visitors,
      format: 'count',
      ...total('visitors'),
    },
  }

  return (
    <HeadlineNumbers
      numbers={show.map(id => all[id])}
      previousLabel={formatIsoDateRange(before.from, before.to)}
    />
  )
}

/** Some of the tiles people pick for the top row, by id, in this order. */
const KeyTiles = ({ ids }: { ids: readonly string[] }) => {
  const groups = useDemoKeyTiles(PROJECT_ID)
  const tiles = useMemo(() => {
    const byId = new Map(groups.flatMap(g => g.tiles.map(t => [t.id, t] as const)))
    return ids.flatMap(id => byId.get(id) ?? [])
  }, [groups, ids])

  return (
    <ul aria-label="Key numbers" className="flex shrink-0 gap-3">
      {tiles.map(t => (
        <li key={t.id} className="shrink-0">
          <KeyTile tile={t} />
        </li>
      ))}
    </ul>
  )
}

/** The page's top row: one line that scrolls sideways when it doesn't fit. */
const TopRow = ({ children }: { children: React.ReactNode }) => (
  <div className="-my-2 flex shrink-0 items-center gap-6 overflow-x-auto py-2 [scrollbar-width:none]">
    {children}
  </div>
)

const MARKETING_TILES = ['pageviews', 'online'] as const

const MarketingPreview = memo(function MarketingPreview(_: PreviewProps) {
  return (
    <DemoProvider>
      <div className="flex h-full flex-col gap-4">
        <div className="flex min-h-0 flex-1 flex-col">
          <OverviewGraph initial={{ primaryMetric: 'visitors', secondaryMetric: 'conversion_rate' }} />
        </div>
        {/* Where visitors come from and what they searched: side by side
            when there's room, sources alone when there isn't. */}
        <div className="grid h-[218px] shrink-0 grid-cols-1 grid-rows-[minmax(0,1fr)] gap-3 @xl:grid-cols-2">
          <div className="min-w-0">
            <DemoTrafficComparison projectId={PROJECT_ID} />
          </div>
          <div className="hidden min-w-0 @xl:block">
            <DemoSearchesComparison />
          </div>
        </div>
      </div>
    </DemoProvider>
  )
})

// The subscriptions block below already has MRR and subscribers.
const SALES_TILES = ['best-day', 'conversion'] as const
const STRIPE = { type: 'stripe_manual', name: 'Stripe' }

const SalesPreview = memo(function SalesPreview(_: PreviewProps) {
  return (
    <DemoProvider>
      <div className="flex h-full flex-col gap-6">
        <TopRow>
          <Headlines show={['revenue']} />
          <KeyTiles ids={SALES_TILES} />
        </TopRow>
        <div className="min-h-0 flex-1 border-t border-stroke pt-6">
          <Subscriptions />
        </div>
      </div>
    </DemoProvider>
  )
})

/** "Is the money steady?" — the project page's subscriptions block. */
const Subscriptions = () => {
  const { globalDate, timeSeries } = useDemoContext()
  const subscriptions = demoSubscriptions(PROJECT_ID, globalDate, timeSeries)
  if (!subscriptions) return null

  return (
    <SubscriptionsSummary
      sources={[STRIPE]}
      data={{
        ...subscriptions,
        previousMrr: demoMrr(
          PROJECT_ID,
          comparisonRange(globalDate, globalDate.period),
          timeSeries,
        ),
        topCustomers: MOCK_STRIPE_TOP_CUSTOMERS.slice(0, 3).map(c => ({
          id: c.customerId,
          name: c.name ?? c.email ?? 'Unknown',
          paid: c.amountCents / 100,
        })),
      }}
    />
  )
}

const PRODUCT_TILES = ['errors', 'event:signed_up', 'event:trial_started', 'event:feature_activated'] as const

const ProductPreview = memo(function ProductPreview(_: PreviewProps) {
  return (
    <DemoProvider>
      <div className="flex h-full flex-col gap-4">
        <TopRow>
          <KeyTiles ids={PRODUCT_TILES} />
        </TopRow>
        <div className="flex min-h-0 flex-1 flex-col [&>*]:min-h-0 [&>*]:flex-1">
          <SentryErrors />
        </div>
      </div>
    </DemoProvider>
  )
})

/** The Sentry widget people add under the main blocks, with the demo's issues. */
const SentryErrors = () => {
  const { views } = useDemoContext()
  const sentry = views.find(v => v.id === 'view-acme-sentry')
  return sentry ? <DemoLiveValueWidget view={sentry} onPin={() => {}} /> : null
}

const TimeTravelPreview = memo(function TimeTravelPreview({ active }: PreviewProps) {
  return (
    <DemoProvider>
      <TimeTravel active={active} />
    </DemoProvider>
  )
})

/** How long each step back in time stays on screen while nobody touches it. */
const STEP_MS = 2600
/** Steps back before it returns to today and starts over. */
const STEPS_BACK = 3

/**
 * The bottom bar's dates over the top of the overview. Until someone takes
 * the dates themselves, it steps back a period at a time on its own, so the
 * numbers and the graph can be seen moving.
 */
const TimeTravel = ({ active }: { active: boolean }) => {
  const router = useRouter()
  const { projects, globalDate, shiftGlobalPeriod, setGlobalPeriod } = useDemoContext()
  const [projectId, setProjectId] = useState(PROJECT_ID)
  const [touched, setTouched] = useState(false)

  const steps = useRef(0)
  useEffect(() => {
    if (!active || touched) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = window.setInterval(() => {
      if (steps.current < STEPS_BACK) {
        steps.current += 1
        shiftGlobalPeriod(-1)
      } else {
        steps.current = 0
        setGlobalPeriod(globalDate.period)
      }
    }, STEP_MS)
    return () => window.clearInterval(timer)
  }, [active, touched, shiftGlobalPeriod, setGlobalPeriod, globalDate.period])

  return (
    <div
      className="relative flex h-full flex-col gap-5"
      onPointerDownCapture={() => setTouched(true)}
      onKeyDownCapture={() => setTouched(true)}
    >
      <Headlines projectId={projectId} show={['revenue', 'visitors']} />
      {/* The bar floats over the bottom of the page, as in the hub. */}
      <div className="flex min-h-0 flex-1 flex-col pb-16">
        <OverviewGraph
          key={projectId}
          projectId={projectId}
          initial={{ primaryMetric: 'visitors', secondaryMetric: 'revenue' }}
        />
      </div>

      <FitWidth className="absolute inset-x-0 bottom-0 flex justify-center">
        {/* `MorphIsland` draws the bar's pill in the hub; the ⋮ menu is
            account settings, which mean nothing here. */}
        <div className={cn(ISLAND_SURFACE, 'rounded-full [&_[aria-label=More]]:hidden')}>
          <BottomBar
            projects={{
              projects: projects.map(p => ({
                id: p.id,
                label: demoProjectLabel(p),
                websiteUrl: p.websiteUrl ?? null,
                logoSrc: p.logoSrc ?? undefined,
              })),
              activeId: projectId,
              onSelect: setProjectId,
              onAll: () => {},
              onNew: () => router.push('/signup'),
            }}
            dates={{
              period: globalDate.period,
              from: globalDate.from,
              periodEnd: globalDate.periodEnd,
              atEnd: globalDate.periodEnd >= TODAY_ISO,
              onShift: shiftGlobalPeriod,
              onPeriod: setGlobalPeriod,
            }}
            showDates
            actions={[]}
            activeActionId={null}
            menu={[]}
          />
        </div>
      </FitWidth>
    </div>
  )
}

/**
 * Shrinks its one child to its own width when the child is wider — the
 * bottom bar is laid out for a laptop screen, and a phone gets a smaller
 * copy of the same bar rather than a different one.
 */
const FitWidth = ({ children, className }: { children: React.ReactNode; className?: string }) => {
  const outer = useRef<HTMLDivElement>(null)
  const inner = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)

  useLayoutEffect(() => {
    const measure = () => {
      if (!outer.current || !inner.current) return
      const room = outer.current.clientWidth
      const needs = inner.current.offsetWidth
      setScale(needs > room ? room / needs : 1)
    }
    measure()
    const observer = new ResizeObserver(measure)
    if (outer.current) observer.observe(outer.current)
    if (inner.current) observer.observe(inner.current)
    return () => observer.disconnect()
  }, [])

  return (
    <div ref={outer} className={className}>
      <div ref={inner} className="w-max origin-bottom" style={{ zoom: scale }}>
        {children}
      </div>
    </div>
  )
}

// ─── content ──────────────────────────────────────────────────────────────────

interface Feature {
  /** Who the row is for — the row's heading. */
  title: string
  /** What the dashboard does for them, in one line. */
  pitch: string
  facts: string[]
  cta: string
  Preview: React.FC<PreviewProps>
}

const FEATURES: Feature[] = [
  {
    title: 'Marketing',
    pitch: 'Transform raw analytics data into decisions that move the needle.',
    facts: [
      'Track only the metrics you care about — no dashboard bloat',
      'See where visitors come from and what they searched to find you',
      'Spot drop-offs and conversion trends without writing a single query',
    ],
    cta: 'Start organising your data',
    Preview: MarketingPreview,
  },
  {
    title: 'Sales',
    pitch: 'Import your financial data to track revenue in real time.',
    facts: [
      'Revenue by day, week, month or year, updated automatically',
      "Subscriber counts so you know exactly how fast you're growing",
      'Monthly subscriptions, cancellations and top customers — all in one view',
    ],
    cta: 'Be aware of your finance',
    Preview: SalesPreview,
  },
  {
    title: 'Product',
    pitch: 'Monitor all your products and services from one screen.',
    facts: [
      'Sign-ups, trials and every event you track in PostHog',
      'Connect Sentry to see your app’s errors next to the numbers they affect',
      'Notice a spike in errors the day it starts',
    ],
    cta: 'See everything in real time',
    Preview: ProductPreview,
  },
  {
    title: 'Time travel',
    pitch: 'Go back in time to any day since you started using Databerry.',
    facts: [
      'Step back a day, week, month or year with a single click',
      'Every number shows how it moved against the period before',
      'Compare periods and catch trends you would have otherwise missed',
    ],
    cta: 'Become a time traveller',
    Preview: TimeTravelPreview,
  },
]
