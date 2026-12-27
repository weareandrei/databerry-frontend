'use client'

/**
 * "It knows everything that happens" landing section.
 *
 * Sibling of `<MergedUsersSection>` — same calm static card (no
 * scroll-scale choreography), same glass wrapper —
 * but the body hosts `<TimelineShowcase>`: the hub's activity timeline
 * (days down, time of day across) over a sample week, its markers' tooltips
 * shown in turn. The story: every visitor's events across your tools on
 * one time axis.
 */

import { TimelineShowcase } from '@/app/(components)/TimelineShowcase'
import { RevealOnScroll } from '@/app/(components)/RevealOnScroll'

const TimelineSection = () => {
  return (
    <section
      id="timeline"
      className="relative px-4 md:px-[10vw] py-32 bg-gradient-to-b from-white via-surface to-white overflow-x-clip"
    >
      {/* Header cluster — H2 + subhead, centred. Mirrors the Merged
          users section exactly (no eyebrow). */}
      <div className="flex flex-col items-center text-center max-w-3xl mx-auto">
        <RevealOnScroll delay={0} y={16}>
          <h2
            className="text-4xl md:text-5xl font-semibold tracking-tight text-foreground"
            style={{ fontFamily: 'var(--font-bricolage)' }}
          >
            It knows everything that happens
          </h2>
        </RevealOnScroll>

        <RevealOnScroll delay={0.05} y={16}>
          <p
            className="mt-5 text-base leading-relaxed text-muted-foreground max-w-xl"
            style={{ fontFamily: 'var(--font-inter)' }}
          >
            See who visited, signed up, and purchased — every event across
            your tools on one timeline, day by day and hour by hour.
          </p>
        </RevealOnScroll>
      </div>

      {/* Showcase card — identical chrome to `<MergedUsersSection>`. */}
      <RevealOnScroll delay={0.1} y={20}>
        <div className="mt-14 mx-auto max-w-4xl">
          <div className="border-2 border-white shadow-[0_0_48px_8px_rgba(0,0,0,0.08)] rounded-2xl">
            <div className="bg-white/35 rounded-2xl overflow-hidden">
              <div className="m-3 rounded-xl overflow-hidden bg-white border border-stroke shadow-card">
                <div className="h-[440px] md:h-[480px] xl:h-[520px]">
                  <TimelineShowcase />
                </div>
              </div>
            </div>
          </div>
        </div>
      </RevealOnScroll>
    </section>
  )
}

export default TimelineSection
