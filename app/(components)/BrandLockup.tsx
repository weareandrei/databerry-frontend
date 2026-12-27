'use client'

import Image from 'next/image'
import { DATABERRY_LOGO_PATH } from '@/constants/brand'
import { INTEGRATION_LOGOS } from '@/constants/integrationLogos'
import { TextMorph } from './TextMorph'

/**
 * Databerry's loading lockup: the logo with "databerry" beside it, which
 * then morphs into the row of tools Databerry brings together. Shared by
 * the landing page's loading screen and the dashboard's loading gate.
 */

/** The wordmark appears, holds, then morphs into the row of tool logos. */
export const BRAND_LOCKUP_MORPH = { delay: 0.1, duration: 0.6, hold: 0.5 }

/** Every tile in the lockup — Databerry's and the tools' — is this size:
 *  smaller on phones so all eight fit on one line. */
const TILE = 'size-8 shrink-0 md:size-[50px]'

/**
 * The tools, ordered for balance rather than as the hero lists them: light
 * tiles next to Databerry's solid brand-coloured one, the two black marks apart,
 * and Stripe's solid purple at the far end as its counterweight.
 */
const TOOL_ORDER = [
  'Datafast',
  'PostHog',
  'Notion',
  'Gmail',
  'Google Analytics',
  'Sentry',
  'Stripe',
]
const TOOLS = TOOL_ORDER.map(name => INTEGRATION_LOGOS.find(logo => logo.alt === name)!)

export function BrandLockup({ playing }: { playing: boolean }) {
  return (
    // Databerry's logo stays put; beside it, the wordmark morphs into the
    // tools it brings together, as tiles of the same size.
    <div className="flex items-center gap-1.5 px-6 md:gap-3">
      <Image
        src={DATABERRY_LOGO_PATH}
        alt="Databerry"
        width={50}
        height={50}
        priority
        // The SVG's artwork fills only ~87% of its box; scaling it up
        // makes it the same visible size as the tool tiles.
        className={`loading-logo-in ${TILE} scale-[1.15] rounded-xl`}
        // Arrives with the wordmark — the caller decides when that is.
        style={{ animationPlayState: playing ? 'running' : 'paused' }}
      />

      <TextMorph
        {...BRAND_LOCKUP_MORPH}
        paused={!playing}
        align="start"
        items={[
          {
            id: 'wordmark',
            content: 'databerry',
            className:
              'text-[1.6rem] md:text-[2.25rem] font-bold tracking-[-0.01em] text-secondary [font-family:var(--font-bricolage)]',
          },
          {
            id: 'tools',
            content: (
              <span className="flex items-center gap-1.5 md:gap-3">
                {TOOLS.map(logo => (
                  <Image
                    key={logo.alt}
                    src={logo.src}
                    alt={logo.alt}
                    width={50}
                    height={50}
                    // Solid border, not a shadow: the morph's filter
                    // erases soft shadows mid-animation.
                    className={`${TILE} rounded-xl border border-stroke bg-white`}
                  />
                ))}
              </span>
            ),
          },
        ]}
      />
    </div>
  )
}
