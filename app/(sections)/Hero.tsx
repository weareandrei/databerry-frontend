'use client'
import { BRAND_RGB } from '@/constants/brand'
import { useEffect, useId, useRef, useState } from 'react'
import Image from 'next/image'
import Xarrow from 'react-xarrows'
import { motion, AnimatePresence } from 'framer-motion'
import { CanvasBackground } from '@/app/(components)/CanvasBackground'
import { FeaturedBadges } from '@/app/(components)/FeaturedBadges'
import { EVENT, trackEvent } from '@/lib/posthog'
import { INTEGRATION_LOGOS } from '@/constants/integrationLogos'
import { CtaButton } from '@/components/ui/CtaButton'

// Shared variant factory — hero elements animate in on mount, staggered
const heroFade = (delay: number) => ({
  initial: { opacity: 0, y: 22 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.7, ease: [0.22, 1, 0.36, 1] as const, delay },
})

const LOGOS = INTEGRATION_LOGOS

/**
 * Inline square app icon that advances every 2s — same assets as the
 * connector row below the headline. Fixed square size, so swaps don't
 * reflow the surrounding text.
 */
function DataSourceSlider() {
  const [index, setIndex] = useState(0)

  useEffect(() => {
    const id = window.setInterval(() => {
      setIndex(i => (i + 1) % LOGOS.length)
    }, 2000)
    return () => window.clearInterval(id)
  }, [])

  const logo = LOGOS[index]!

  return (
    <span className="inline-flex align-middle pl-1.5" aria-live="polite">
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={logo.alt}
          className="inline-flex items-center"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        >
          <Image
            src={logo.src}
            alt={logo.alt}
            width={40}
            height={40}
            className="mb-1.5 h-[0.9775em] w-[0.9775em] rounded-[0.2em] object-contain"
          />
        </motion.span>
      </AnimatePresence>
    </span>
  )
}

/** Worm segments: longest/dimmest first → shortest/brightest last.
 *  Comet ~60% of the rim. Bright head at the dash start;
 *  dashoffset runs positive so that head leads as it travels. */
const FOUNDERS_WORM_SEGMENTS = [
  { dash: 60, opacity: 0.1 },
  { dash: 45, opacity: 0.25 },
  { dash: 30, opacity: 0.45 },
  { dash: 21, opacity: 0.65 },
  { dash: 12, opacity: 0.85 },
  { dash: 7.2, opacity: 1 },
] as const

/**
 * Landing hero badge: "[N] founders joined this month".
 * Fetches `GET /founders-joined` (public). A glowing green "worm"
 * crawls the pill border — primary-colored head at full opacity, tail fading to 0.
 */
function FoundersJoinedBadge() {
  const wrapRef = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  const [count, setCount] = useState<number | null>(null)
  const glowId = useId().replace(/:/g, '')

  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const ro = new ResizeObserver(entries => {
      const { width, height } = entries[0]!.contentRect
      setSize({ w: width, h: height })
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    const base = process.env.NEXT_PUBLIC_API_URL
    if (!base) return

    let cancelled = false
    let timer: ReturnType<typeof setTimeout> | undefined

    // Keeps trying (2s, 4s, 8s… up to 30s apart): the badge shows a loading
    // bar until the number is here, so something must really be loading.
    const load = async (attempt: number) => {
      try {
        const res = await fetch(`${base}/founders-joined`)
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const data = (await res.json()) as { count?: unknown }
        if (typeof data.count !== 'number') throw new Error('No count')
        if (!cancelled) setCount(data.count)
      } catch {
        if (!cancelled) {
          timer = setTimeout(() => void load(attempt + 1), Math.min(30_000, 2000 * 2 ** attempt))
        }
      }
    }
    void load(0)

    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [])

  const inset = 1.25
  const rw = Math.max(0, size.w - inset * 2)
  const rh = Math.max(0, size.h - inset * 2)
  const rx = rh / 2
  const wormTransition = {
    duration: 5.5,
    repeat: Infinity,
    ease: 'linear' as const,
  }

  return (
    <motion.div
      ref={wrapRef}
      {...heroFade(0.9)}
      className="relative mb-6 inline-flex rounded-full"
    >
      {size.w > 0 && size.h > 0 && (
        <svg
          aria-hidden
          className="pointer-events-none absolute inset-0 overflow-visible"
          width={size.w}
          height={size.h}
        >
          <defs>
            <filter
              id={`founders-worm-glow-${glowId}`}
              x="-80%"
              y="-80%"
              width="260%"
              height="260%"
            >
              <feGaussianBlur stdDeviation="1.6" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          {FOUNDERS_WORM_SEGMENTS.map(({ dash, opacity }) => (
            <motion.rect
              key={dash}
              x={inset}
              y={inset}
              width={rw}
              height={rh}
              rx={rx}
              ry={rx}
              fill="none"
              stroke={`rgba(${BRAND_RGB}, ${opacity})`}
              strokeWidth={2}
              strokeLinecap="round"
              pathLength={100}
              strokeDasharray={`${dash} ${100 - dash}`}
              filter={`url(#founders-worm-glow-${glowId})`}
              animate={{ strokeDashoffset: [0, 100] }}
              transition={wormTransition}
            />
          ))}
        </svg>
      )}
      <div className="relative rounded-full bg-white/20 px-4 py-1.5 text-sm font-medium text-white shadow-[0_4px_24px_rgba(0,0,0,0.25)] backdrop-blur-sm">
        <span className="inline-flex items-center gap-1.5">
          <span
            aria-hidden
            className="relative inline-flex h-4 w-4 shrink-0 items-center justify-center"
          >
            <motion.span
              className="bg-green-500/50 absolute h-1.5 w-1.5 rounded-full"
              // style={{ backgroundColor: 'rgba(255, 255, 255, 0.5)' }}
              animate={{ scale: [1, 2.4, 1] }}
              transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
            />
            <span
              className="bg-green-500 relative z-10 h-1.5 w-1.5 rounded-full"
            />
          </span>
          {count == null ? (
            // Loading bar — the dashboard's, in white for the brand-coloured hero.
            <span aria-hidden className="h-[1em] w-7 animate-pulse rounded bg-white/60 blur-[1.5px]" />
          ) : (
            <span className="tabular-nums transition-[opacity,filter] duration-300 ease-out starting:opacity-0 starting:blur-[4px]">
              {count}
            </span>
          )}
          <span>founders joined this month</span>
        </span>
      </div>
    </motion.div>
  )
}

/**
 * The white haze pinned to the bottom of the screen. Steps aside once the
 * footer is in view — there it would wash out the page's last lines.
 */
const BottomFade = () => {
  const [hidden, setHidden] = useState(false)

  useEffect(() => {
    const footer = document.querySelector('footer')
    if (!footer) return
    const observer = new IntersectionObserver(
      ([entry]) => setHidden(entry!.isIntersecting),
      { rootMargin: '0px 0px -25% 0px' },
    )
    observer.observe(footer)
    return () => observer.disconnect()
  }, [])

  return (
    <div
      className={`pointer-events-none fixed bottom-0 left-0 right-0 h-[15vh] z-20 bg-gradient-to-t from-white to-transparent transition-opacity duration-300 ease-out ${hidden ? 'opacity-0' : ''}`}
    />
  )
}

export const Hero = () => {
  return (
    <section data-canvas-window className="relative w-full md:h-screen">
      <CanvasBackground />

      <BottomFade />

      {/* Content */}
      <div className="relative md:absolute md:inset-0 z-10 flex flex-col justify-center items-center text-center px-6 pt-28 pb-12 md:pt-20 md:pb-0">
        <motion.div {...heroFade(0.75)} className="mb-12 mt-4 md:mb-14 md:mt-14 w-full max-w-4xl md:mt-16">
          <FeaturedBadges />
        </motion.div>

        <FoundersJoinedBadge />

        {/* H1 — second-line closer in white for contrast on the brand-coloured hero. */}
        <motion.h1
          {...heroFade(1.05)}
          // One sentence that wraps on its own; on phones the size follows the
          // screen's width, so it looks the same on every phone.
          className="max-w-4xl text-[length:min(10vw,3.75rem)] md:text-6xl font-semibold leading-[1.1] md:leading-[1.05] tracking-[-0.06em] text-black"
          style={{ fontFamily: 'var(--font-bricolage)' }}
        >
          Your data is <span className="whitespace-nowrap">hidden in <DataSourceSlider/></span>{' '}
          <span className="text-white">Databerry unlocks it.</span>

        </motion.h1>

        {/* Subheader — descriptive body copy, so it's a <p>, not a
            heading. It was previously `<h4>`, which (a) tagged plain
            prose as a heading and (b) created an h1→h4 level jump in
            the document outline. Same visual styling; only the
            semantic tag changes. */}
        <motion.p
          {...heroFade(1.2)}
          className="mt-8 max-w-2xl text-base md:text-lg font-normal leading-[1.4] tracking-[0.01em] text-black"
          style={{ fontFamily: 'var(--font-inter)' }}
        >
          Built for founders that use too many tools. Connect Stripe, PostHog, Google Analytics, and
          the rest of your stack. All metrics that matter, side by side.
        </motion.p>

        {/* The page's call-to-action button — every CTA on the landing page
            is this same component. */}
        <motion.div {...heroFade(1.35)} className="mt-8">
          <CtaButton
            href="/signup"
            onClick={() =>
              // No specific tier here — the hero CTA is the top-of-funnel
              // "see what this is about" click. Use `tier: 'unspecified'`
              // so it groups separately from the pricing-table tier
              // clicks in PostHog Insights.
              trackEvent(EVENT.LANDING_TIER_CTA_CLICKED, {
                tier: 'unspecified',
                destination: 'signup',
                location: 'hero',
              })
            }
          >
            Get started
          </CtaButton>
        </motion.div>

        <motion.div {...heroFade(1.5)} className="w-full flex flex-col items-center">
          <DesktopLogos />
          <MobileLogos />
        </motion.div>
      </div>
    </section>
  )
}

const DesktopLogos = () => {
  return (
    <div className="hidden md:block mt-12 w-full max-w-3xl">
      <div className="flex items-center justify-center gap-12">
        {LOGOS.map((logo, i) => (
          <div
            key={logo.alt}
            id={`logo-${i}`}
            className="rounded-[18px] bg-white shadow-[0_8px_32px_rgba(0,0,0,0.18)]"
          >
            <Image src={logo.src} alt={logo.alt} width={60} height={60} className="rounded-[10px]" />
          </div>
        ))}
      </div>

      {/* `mt-4` pulls the dot upward so it sits inside the visual
          convergence of the converging Xarrow grid lines (previously
          `mt-10` parked it below the convergence point — the lines
          terminated *above* the dot and the dot read as floating).
          `relative z-20` lifts the dot above the Xarrow SVGs (which
          paint at their default DOM-order z-stack), so the line tips
          tuck UNDER the dot rather than crossing through it. */}
      <div className="flex justify-center mt-4 relative z-20">
        <div
          id="hub-dot"
          className="h-4 w-4 rounded-full bg-secondary border-2 border-white shadow-[0_0_0_4px_rgba(255,255,255,0.25)]"
        />
      </div>

      {LOGOS.map((logo, i) => (
        <Xarrow
          key={logo.alt}
          start={`logo-${i}`}
          end="hub-dot"
          color="rgba(255,255,255,0.7)"
          strokeWidth={2.5}
          headSize={0}
          curveness={0.6}
          startAnchor="bottom"
          // Terminate lines at the dot's CENTER (not its top edge) so
          // the convergence visually lives inside the dot and the
          // line tips hide behind it thanks to the `z-20` above.
          endAnchor="middle"
          path="grid"
        />
      ))}

      {/* Vertical connecting line between the hub-dot and the demo
          card below. The demo card is absolutely positioned at the
          anchor's bottom (see `DemoSection`'s `topOffset` math), so
          this line's HEIGHT directly controls the gap between the
          icons row and the top of the demo card. We grow it at xl+
          because the demo card scales to 84vw on wide screens — much
          wider than the `max-w-3xl` icons row — and the original 32px
          gap reads as overlap once the card dwarfs the icons. */}
      <div className="flex justify-center">
        <div className="h-8 xl:h-12 3xl:h-16 w-0.5 bg-white/70" />
      </div>

      <div id="demo-anchor" />
      <div className="h-[150px]" />
    </div>
  )
}

const MobileLogos = () => {
  return (
    <div className="md:hidden block mt-12 w-full max-w-3xl">
      <div className="flex items-center justify-center gap-[7vw]">
        {LOGOS.slice(0, 3).map((logo, i) => (
          <div
            key={logo.alt}
            id={`m-logo-top-${i}`}
            className="size-[min(15vw,60px)] shrink-0 overflow-hidden rounded-[18px] bg-white shadow-[0_8px_32px_rgba(0,0,0,0.18)]"
          >
            <Image
              src={logo.src}
              alt={logo.alt}
              width={60}
              height={60}
              className="size-full"
            />
          </div>
        ))}
      </div>

      <div className="flex justify-center my-5">
        <div
          id="m-hub-dot"
          className="h-4 w-4 rounded-full bg-secondary border-2 border-white shadow-[0_0_0_4px_rgba(255,255,255,0.25)]"
        />
      </div>

      <div className="flex items-center justify-center gap-[7vw]">
        {LOGOS.slice(3, 7).map((logo, i) => (
          <div
            key={logo.alt}
            id={`m-logo-bot-${i}`}
            className="size-[min(15vw,60px)] shrink-0 overflow-hidden rounded-[18px] bg-white shadow-[0_8px_32px_rgba(0,0,0,0.18)]"
          >
            <Image
              src={logo.src}
              alt={logo.alt}
              width={60}
              height={60}
              className="size-full"
            />
          </div>
        ))}
      </div>

      {(['left', 'top', 'right'] as const).map((hubAnchor, i) => (
        <Xarrow
          key={LOGOS[i].alt}
          start={`m-logo-top-${i}`}
          end="m-hub-dot"
          color="rgba(255,255,255,0.7)"
          strokeWidth={2.5}
          headSize={0}
          curveness={0.6}
          startAnchor="bottom"
          endAnchor={hubAnchor}
          path="grid"
        />
      ))}

      {(['left', 'left', 'right', 'right'] as const).map((hubAnchor, i) => (
        <Xarrow
          key={LOGOS[3 + i].alt}
          start={`m-logo-bot-${i}`}
          end="m-hub-dot"
          color="rgba(255,255,255,0.7)"
          strokeWidth={2.5}
          headSize={0}
          curveness={0.6}
          startAnchor="top"
          endAnchor={hubAnchor}
          path="grid"
        />
      ))}

      {/* White line dropping out of the hub toward the demo card below.
          The mobile demo card (see `DemoSection`) is absolutely positioned
          at `m-demo-anchor`'s bottom, so this line bridges the icon hub and
          the card the same way `DesktopLogos` does. */}
      <div className="flex justify-center">
        <div id="m-demo-line" className="h-8 w-0.5 bg-white/70" />
      </div>

      <Xarrow
        start="m-hub-dot"
        end="m-demo-line"
        color="rgba(255,255,255,0.7)"
        strokeWidth={2.5}
        headSize={0}
        curveness={0}
        startAnchor="bottom"
        endAnchor="top"
        path="straight"
      />

      <div id="m-demo-anchor" />
      <div className="h-[150px]" />
    </div>
  )
}
