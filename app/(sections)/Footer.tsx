'use client'

import Link from 'next/link'
import { BezelCorner } from '@/app/(components)/PhoneBezel'
import { RevealOnScroll } from '@/app/(components)/RevealOnScroll'
import { CtaButton } from '@/components/ui/CtaButton'
import { EVENT, trackEvent } from '@/lib/posthog'
import { Contact } from './Contact'

/**
 * Site footer: the contact form, then the links, on the brand-coloured canvas.
 * Colours follow the hero — white for the large type, black for everything
 * small (white at text size is too faint on this brand colour).
 */

type Section = 'product' | 'legal' | 'resource' | 'maker'

interface FooterLink {
  label: string
  url: string
  section: Section
  /** Opens in a new tab: other sites, and the raw `llms.txt` file. */
  newTab?: boolean
}

const COLUMNS: { title: string; links: FooterLink[] }[] = [
  {
    title: 'Product',
    links: [
      { section: 'product', label: 'Pricing', url: '/#pricing' },
      { section: 'product', label: 'FAQ', url: '/#faq' },
      { section: 'product', label: 'Compare', url: '/compare' },
      // For AI agents / crawlers — a static file in /public.
      { section: 'resource', label: 'llms.txt', url: '/llms.txt', newTab: true },
    ],
  },
  {
    // Google's OAuth reviewers look for these two on the landing page —
    // keep them in a visible column, not in the copyright line.
    title: 'Legal',
    links: [
      { section: 'legal', label: 'Terms of Service', url: '/terms' },
      { section: 'legal', label: 'Privacy Policy', url: '/privacy' },
    ],
  },
  {
    title: 'By the maker of Databerry',
    links: [
      { section: 'maker', label: 'Taplaunch', url: 'https://taplaunch.app', newTab: true },
      { section: 'maker', label: 'ideasparX', url: 'https://ideasparks.app', newTab: true },
      { section: 'maker', label: 'Datajam', url: 'https://datajam.app', newTab: true },
      { section: 'maker', label: 'Website Roaster', url: 'https://webcheckin.cc', newTab: true },
      { section: 'maker', label: 'Hackerpage', url: 'https://hackerpage.app', newTab: true },
    ],
  },
]

export const Footer = () => {
  return (
    <footer
      data-canvas-window
      className="relative overflow-hidden selection:bg-black selection:text-white"
    >
      {/* Rounds the top of the brand-coloured panel like the page frame's corners. */}
      <BezelCorner className="left-3 top-0 -scale-y-100" />
      <BezelCorner className="right-3 top-0 -scale-x-100 -scale-y-100" />

      <div className="px-[10vw] pb-16 pt-28 md:pb-24 md:pt-32">
        <Contact />
      </div>

      {/* Its own box, so the phone watermark spans the links only and never
          runs behind the form. */}
      <div className="relative px-[10vw] pb-12 md:pb-6">
        <MobileWatermark />

        <div className="relative z-10 grid gap-12 border-t border-black/15 pt-12 lg:grid-cols-2 lg:gap-20">
          <div className="flex flex-col items-start">
            <span
              className="text-3xl font-bold tracking-[-0.01em] text-white"
              style={{ fontFamily: 'var(--font-bricolage)' }}
            >
              databerry
            </span>
            <p className="mt-2 text-sm text-black">All your business data in one place.</p>
            <CtaButton
              href="/signup"
              onClick={() =>
                trackEvent(EVENT.LANDING_TIER_CTA_CLICKED, {
                  tier: 'unspecified',
                  destination: 'signup',
                  location: 'footer',
                })
              }
              tone="white"
              className="mt-6"
            >
              Get started
            </CtaButton>
          </div>

          <nav
            aria-label="Footer"
            className="grid grid-cols-2 gap-x-8 gap-y-10 text-sm text-black sm:flex sm:justify-between"
          >
            {COLUMNS.map(({ title, links }) => (
              <div key={title} className="last:col-span-2">
                <h3 className="font-semibold">{title}</h3>
                <ul className="mt-2">
                  {links.map(link => (
                    <li key={link.url}>
                      <FooterAnchor {...link} />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        <p className="relative z-10 mt-12 text-xs text-black/80">
          © {new Date().getFullYear()} Databerry. All rights reserved.
        </p>

        <RevealOnScroll y={40} className="mt-6 hidden md:block">
          <Watermark className="w-full" />
        </RevealOnScroll>
      </div>
    </footer>
  )
}

function FooterAnchor({ label, url, section, newTab }: FooterLink) {
  const props = {
    onClick: () => trackEvent(EVENT.LANDING_FOOTER_LINK_CLICKED, { section, label, url }),
    className:
      'inline-block py-1 text-black/80 underline-offset-4 hover:text-black hover:underline',
  }
  if (newTab) {
    return (
      <a href={url} target="_blank" rel="noopener noreferrer" {...props}>
        {label}
      </a>
    )
  }
  return (
    <Link href={url} {...props}>
      {label}
    </Link>
  )
}

/**
 * The huge faint DATABERRY. An SVG because CSS can't size text to exactly
 * fill a box: `textLength` stretches the word to whatever width it's given.
 */
function Watermark({ className, style }: { className: string; style?: React.CSSProperties }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 1000 160"
      preserveAspectRatio="none"
      className={`pointer-events-none select-none ${className}`}
      style={style}
    >
      <text
        x="0"
        y="150"
        textLength="1000"
        lengthAdjust="spacingAndGlyphs"
        fontSize="200"
        fontWeight="900"
        fill="rgba(0,0,0,0.10)"
        style={{ fontFamily: 'var(--font-inter), sans-serif' }}
      >
        DATABERRY
      </text>
    </svg>
  )
}

/**
 * Phones: the word stands on its side along the right edge, as tall as the
 * links. The layer has a definite size, so `100cqh` is its real height and
 * becomes the word's length once rotated. The band is 160/1000 of that
 * (16cqh) thick, so shifting the centre to `W − 8cqh` puts its edge exactly
 * on the right edge.
 */
function MobileWatermark() {
  return (
    <div
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden md:hidden"
      style={{ containerType: 'size' }}
    >
      <Watermark
        className="absolute right-0 top-1/2"
        style={{
          width: '100cqh',
          transform: 'translate(calc(50cqh - 8cqh), -50%) rotate(-90deg)',
        }}
      />
    </div>
  )
}
