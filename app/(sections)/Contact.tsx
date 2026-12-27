'use client'

/**
 * Contact block at the top of the footer. Submits via `POST /contact` to the
 * NestJS backend, which uses Resend (server-side) to forward the
 * message to `team@heavenmade.org` with the visitor's email set as
 * the Reply-To header — so a single "Reply" in the receiving inbox
 * goes straight back to them.
 *
 * SECURITY: the Resend API key lives only in the backend env. The
 * frontend never sees it; we just hit our own API and let the
 * server handle the provider call.
 *
 * Spam mitigation:
 *   - Honeypot field (`website`) — visually hidden, real users
 *     never touch it; bots that auto-fill every input get caught
 *     server-side and silently absorbed.
 *   - Length validation on both client + server; client provides
 *     fast feedback, server is the source of truth.
 *
 * Sits on the brand-coloured canvas, so it uses the hero's colours: white
 * heading, black text, black button, white fields.
 */

import { useState, type FormEvent } from 'react'
import {
  CheckCircle,
  EnvelopeSimple,
  PaperPlaneTilt,
  WarningCircle,
  XLogo,
} from '@phosphor-icons/react'
import { RevealOnScroll } from '@/app/(components)/RevealOnScroll'
import { CtaButton } from '@/components/ui/CtaButton'
import { EVENT, trackEvent } from '@/lib/posthog'

const CONTACT_EMAIL = 'team@heavenmade.org'

// Same regex used in `viewCardCustomerList` etc — good-enough shape
// check; server-side validation has the final say.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// `Status` is a small state machine — keeps the post-submit UI
// branches obvious + prevents impossible combinations (e.g.
// "submitting + error at the same time").
type Status =
  | { kind: 'idle' }
  | { kind: 'submitting' }
  | { kind: 'sent' }
  | { kind: 'error'; message: string }

const FIELD =
  'w-full rounded-xl bg-white px-4 py-3 text-base text-foreground caret-secondary placeholder:text-black/55 outline-none ring-0 ring-black/25 transition-shadow duration-150 ease-out focus:ring-4 disabled:opacity-70 md:text-sm'
const LABEL = 'mb-1.5 block text-sm font-medium text-black'
const DIRECT_LINK =
  'inline-flex items-center gap-2 py-1 font-medium text-black underline-offset-4 hover:underline'

export function Contact() {
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [website, setWebsite] = useState('') // honeypot — see render
  const [status, setStatus] = useState<Status>({ kind: 'idle' })

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()

    const cleanEmail = email.trim()
    const cleanMessage = message.trim()

    // Client-side validation — fast feedback so the user fixes
    // typos before we round-trip to the server. Server validates
    // these same constraints again, with the server's word being
    // final.
    if (!EMAIL_RE.test(cleanEmail)) {
      setStatus({ kind: 'error', message: 'Please enter a valid email address so we can reply.' })
      return
    }
    if (cleanMessage.length < 10) {
      setStatus({ kind: 'error', message: 'Tell us a bit more — even a sentence or two.' })
      return
    }

    setStatus({ kind: 'submitting' })

    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/contact`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: cleanEmail,
          message: cleanMessage,
          // Honeypot — only filled by bots. Server inspects this
          // and silently drops the request when non-empty.
          website,
        }),
      })

      if (!res.ok) {
        // Try to surface the server's error message (it's
        // user-facing copy: "Message is too short", etc.). Fall
        // back to a generic line if the body isn't JSON.
        let detail: string | undefined
        try {
          const body = (await res.json()) as { message?: string }
          detail = body.message
        } catch {
          // intentional empty — generic fallback below
        }
        setStatus({
          kind: 'error',
          message:
            detail ?? `Couldn't send your message. Try again or email ${CONTACT_EMAIL} directly.`,
        })
        return
      }

      setStatus({ kind: 'sent' })
      // Only fire on actual server-accepted submission — not on
      // local-validation failures or 4xx/5xx responses, since those
      // are user errors or transient outages, not "the user filled
      // the form successfully" which is what we actually want to
      // measure. `messageLength` is a useful filter (very short
      // messages are usually spam-y / bot probes).
      trackEvent(EVENT.LANDING_CONTACT_FORM_SUBMITTED, {
        messageLength: cleanMessage.length,
      })
      // Clear the inputs so the user sees an empty form ready for
      // another message. Honeypot stays as-is (it's invisible).
      setEmail('')
      setMessage('')
    } catch {
      // Network failure (offline, DNS, CORS preflight reject, etc).
      setStatus({
        kind: 'error',
        message: `Couldn't reach the server. Try again or email ${CONTACT_EMAIL} directly.`,
      })
    }
  }

  const trackDirectLink = (section: 'contact' | 'creator', label: string, url: string) =>
    trackEvent(EVENT.LANDING_FOOTER_LINK_CLICKED, { section, label, url })

  const submitting = status.kind === 'submitting'

  return (
    <section
      id="contact"
      aria-labelledby="contact-heading"
      className="grid gap-10 lg:grid-cols-2 lg:gap-20"
    >
      <RevealOnScroll y={16}>
        <h2
          id="contact-heading"
          className="text-4xl font-semibold tracking-tight text-white md:text-5xl"
          style={{ fontFamily: 'var(--font-bricolage)' }}
        >
          Contact us
        </h2>
        <p className="mt-5 max-w-md text-base leading-relaxed text-black text-pretty">
          We read every message. Drop your email and what&apos;s on your mind, and we&apos;ll get
          back to you within 48&nbsp;hours.
        </p>
        <div className="mt-6 flex flex-col items-start gap-1 text-sm">
          <a
            href={`mailto:${CONTACT_EMAIL}`}
            onClick={() => trackDirectLink('contact', CONTACT_EMAIL, `mailto:${CONTACT_EMAIL}`)}
            className={DIRECT_LINK}
          >
            <EnvelopeSimple size={16} weight="bold" aria-hidden />
            {CONTACT_EMAIL}
          </a>
          <a
            href="https://x.com/xdrewmiko"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackDirectLink('creator', '@xdrewmiko', 'https://x.com/xdrewmiko')}
            className={DIRECT_LINK}
          >
            <XLogo size={16} weight="bold" aria-hidden />
            @xdrewmiko
          </a>
        </div>
      </RevealOnScroll>

      <RevealOnScroll delay={0.08} y={16}>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div>
            <label htmlFor="contact-email" className={LABEL}>
              Your email
            </label>
            <input
              id="contact-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="you@company.com"
              disabled={submitting}
              className={FIELD}
            />
          </div>

          <div>
            <label htmlFor="contact-message" className={LABEL}>
              Message
            </label>
            <textarea
              id="contact-message"
              required
              rows={4}
              value={message}
              onChange={e => setMessage(e.target.value)}
              placeholder="What would you like to ask or tell us?"
              disabled={submitting}
              className={`${FIELD} block resize-none`}
            />
          </div>

          {/*
            Honeypot — hidden from sight, assistive tech and keyboard
            alike, so only bots that auto-fill every input in the DOM
            get caught here. The name is deliberately generic.
          */}
          <div aria-hidden className="absolute left-[-9999px] h-px w-px overflow-hidden">
            <label htmlFor="contact-website">Website (leave blank)</label>
            <input
              id="contact-website"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={website}
              onChange={e => setWebsite(e.target.value)}
            />
          </div>

          {status.kind === 'error' && <FormNotice tone="error">{status.message}</FormNotice>}
          {status.kind === 'sent' && (
            <FormNotice tone="success">Got it! We&apos;ll reply within 48 hours.</FormNotice>
          )}

          <CtaButton
            type="submit"
            disabled={submitting}
            fullWidth
            icon={submitting ? null : <PaperPlaneTilt size={18} weight="bold" />}
            className="mt-1"
          >
            {submitting ? 'Sending…' : 'Send message'}
          </CtaButton>
        </form>
      </RevealOnScroll>
    </section>
  )
}

/** Result of a submit. On white, because red or green text can't be read on the brand colour. */
function FormNotice({ tone, children }: { tone: 'error' | 'success'; children: React.ReactNode }) {
  const Icon = tone === 'error' ? WarningCircle : CheckCircle
  return (
    <p
      role={tone === 'error' ? 'alert' : 'status'}
      className={`flex items-start gap-2 rounded-xl bg-white px-4 py-3 text-sm font-medium transition-[opacity,translate] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] starting:translate-y-1 starting:opacity-0 motion-reduce:starting:translate-y-0 ${tone === 'error' ? 'text-red-700' : 'text-emerald-700'}`}
    >
      <Icon size={18} weight="bold" className="mt-px shrink-0" aria-hidden />
      {children}
    </p>
  )
}
