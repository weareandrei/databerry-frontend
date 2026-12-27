/** The tools a project can connect, and the few steps each one takes. */

import { TOOLS, type Tool } from '@/constants/tools'

export interface DemoTool extends Tool {
  /** Tools that need a key pasted; the rest open their own sign-in. */
  keyField?: { label: string; placeholder: string }
  steps: React.ReactNode[]
}

const Out = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <a
    href={href}
    target="_blank"
    rel="noopener noreferrer"
    className="font-medium text-white underline decoration-white/35 underline-offset-[3px] transition-colors duration-150 hover:decoration-white"
  >
    {children}
  </a>
)

const signIn = (name: string) => [
  `${name} opens in a new tab.`,
  'Approve read access, and you’re back here.',
]

const SETUP: Record<string, Pick<DemoTool, 'keyField' | 'steps'>> = {
  stripe_manual: {
    keyField: { label: 'Restricted key', placeholder: 'rk_live_…' },
    steps: [
      <>
        Create a <Out href="https://dashboard.stripe.com/apikeys/create">restricted key</Out> in
        Stripe.
      </>,
      'Give it Read access to Charges, Customers, Subscriptions and Products.',
      'Paste it here.',
    ],
  },
  google_analytics: {
    steps: signIn('Google'),
  },
  posthog: {
    keyField: { label: 'Personal API key', placeholder: 'phx_…' },
    steps: [
      <>
        Create a <Out href="https://app.posthog.com/settings/user-api-keys">personal API key</Out>{' '}
        in PostHog.
      </>,
      'Give it Read access to Project, Query, Event definition and Person.',
      'Paste it here.',
    ],
  },
  calendly: {
    steps: signIn('Calendly'),
  },
  sentry: { steps: signIn('Sentry') },
  webhook: {
    steps: [
      'You get a private URL and a key.',
      'Point any tool at it: Zapier, a cron job, your own backend.',
    ],
  },
}

export const DEMO_TOOLS: readonly DemoTool[] = TOOLS.map(tool => ({ ...tool, ...SETUP[tool.type]! }))

export const demoTool = (type: string) => DEMO_TOOLS.find(t => t.type === type)
