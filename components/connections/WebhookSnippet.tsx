'use client'

/**
 * The code a customer pastes into their own product to send an event to
 * a Databerry webhook. Two flavours: JavaScript (server code) and cURL
 * (a quick test from the terminal). The key is read from an environment
 * variable, never pasted into the code.
 */
import { useState } from 'react'
import { Check, Copy } from '@phosphor-icons/react'
import { cn } from '@/lib/utils'
import { Pressable } from '@/components/ui/Pressable'

type Flavour = 'js' | 'curl'

const ENV_NAME = 'DATABERRY_API_KEY'

function jsSnippet(url: string): string {
  return `// Call this where the customer / opportunity is created.
// It never blocks or breaks your own flow if Databerry is unreachable.
fetch('${url}', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'X-API-Key': process.env.${ENV_NAME},
  },
  body: JSON.stringify({
    event: 'new_customer',          // required: a short name you choose
    title: 'New customer: Acme',    // shown in the notification
    value: 1200,                    // optional number
    currency: 'USD',                // optional, makes value money
    properties: { email: 'jane@acme.com', plan: 'pro' }, // anything else
  }),
}).catch(() => {})`
}

function curlSnippet(url: string): string {
  return `curl -X POST '${url}' \\
  -H 'Content-Type: application/json' \\
  -H "X-API-Key: $${ENV_NAME}" \\
  -d '{"event":"new_customer","title":"New customer: Acme","value":1200,"currency":"USD"}'`
}

export function WebhookSnippet({ url }: { url: string }) {
  const [flavour, setFlavour] = useState<Flavour>('js')
  const [copied, setCopied] = useState(false)
  const code = flavour === 'js' ? jsSnippet(url) : curlSnippet(url)

  const copy = () => {
    void navigator.clipboard.writeText(code)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="overflow-hidden rounded-xl bg-muted">
      <div className="flex items-center justify-between gap-3 px-3 pt-2.5">
        <div className="flex gap-1" role="tablist" aria-label="Code language">
          {(
            [
              ['js', 'JavaScript'],
              ['curl', 'cURL'],
            ] as const
          ).map(([id, label]) => (
            <Pressable
              key={id}
              role="tab"
              aria-selected={flavour === id}
              onClick={() => setFlavour(id)}
              className={cn(
                'rounded-full px-2.5 py-1 text-xs font-medium',
                flavour === id
                  ? 'bg-white text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {label}
            </Pressable>
          ))}
        </div>
        <Pressable
          onClick={copy}
          className="flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          {copied ? <Check size={13} weight="bold" /> : <Copy size={13} weight="bold" />}
          {copied ? 'Copied' : 'Copy'}
        </Pressable>
      </div>
      <pre className="overflow-x-auto px-3 pt-2 pb-3 text-[12px] leading-relaxed">
        <code className="font-mono">{code}</code>
      </pre>
      <p className="border-t border-black/5 px-3 py-2 text-xs text-muted-foreground">
        Put the API key in <code className="font-mono text-foreground">{ENV_NAME}</code> on your
        server. Up to 1,000 calls a day per webhook.
      </p>
    </div>
  )
}
