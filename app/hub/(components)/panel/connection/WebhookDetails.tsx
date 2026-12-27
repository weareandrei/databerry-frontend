'use client'

/**
 * A custom webhook: today's use of the daily limit, phone notifications, the
 * events received, and the setup (address, API keys, the code to paste).
 * Switches and keys save at once: nothing here waits for Save.
 */
import { useState } from 'react'
import { Plus } from '@phosphor-icons/react'
import { toast } from 'sonner'
import { WebhookSnippet } from '@/components/connections/WebhookSnippet'
import { Button } from '@/components/ui/button'
import { Pressable } from '@/components/ui/Pressable'
import type { WebhookEvent, WebhookKey } from '@/lib/api'
import { useWebhookApiKeys, useWebhookEvents, useWebhookMutations } from '@/lib/queries/webhooks'
import { cn } from '@/lib/utils'
import type { Connection } from '@/types/connection'
import { SkeletonRows } from '@/app/hub/(components)/widgets/(components)/WidgetSkeleton'
import { CopyField } from '../connect/CopyField'

export function WebhookDetails({ connection }: { connection: Connection }) {
  const backendUrl = process.env.NEXT_PUBLIC_API_URL ?? ''
  const webhookUrl = `${backendUrl}/webhooks/custom/${connection.webhookId}`
  const events = useWebhookEvents(connection.id)
  const { setPush } = useWebhookMutations(connection.id)
  const data = events.data

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2">
        <UsageTile today={data?.usage.today} limit={data?.usage.limit ?? 1000} />
        <div className="flex items-center justify-between gap-3 rounded-xl bg-muted px-4 py-3">
          <div className="min-w-0">
            <p className="text-sm font-medium text-foreground">Phone notifications</p>
            <p className="mt-0.5 text-xs text-muted-foreground">One for every event</p>
          </div>
          <Switch
            label="Phone notifications"
            checked={data?.pushNotifications ?? true}
            disabled={!data || setPush.isPending}
            onChange={on =>
              setPush.mutate(on, {
                onError: err =>
                  toast.error(err instanceof Error ? err.message : 'Couldn’t save. Try again.'),
              })
            }
          />
        </div>
      </div>

      <section>
        <p className="pb-2 text-sm font-semibold text-foreground">Recent events</p>
        <EventList
          loading={events.isLoading}
          failed={events.isError}
          ready={data?.ready ?? true}
          events={data?.events ?? []}
        />
      </section>

      <section className="space-y-4">
        <CopyField label="Webhook URL" value={webhookUrl} />
        <KeyList connectionId={connection.id} />
        <WebhookSnippet url={webhookUrl} />
      </section>
    </div>
  )
}

// ── Usage ────────────────────────────────────────────────────────────────

function UsageTile({ today, limit }: { today: number | undefined; limit: number }) {
  const share = today === undefined ? 0 : Math.min(today / limit, 1)
  const full = share >= 1
  return (
    <div className="rounded-xl bg-muted px-4 py-3">
      <p className="text-sm text-foreground tabular-nums">
        <span className="font-semibold">{today === undefined ? '–' : today.toLocaleString('en-US')}</span>
        <span className="text-muted-foreground"> / {limit.toLocaleString('en-US')} calls today</span>
      </p>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-black/[0.06]">
        <div
          className={cn('h-full rounded-full', full ? 'bg-red-500' : 'bg-primary')}
          style={{ width: `${share * 100}%` }}
        />
      </div>
      <p className="mt-1.5 text-xs text-muted-foreground">
        {full ? 'Limit reached — calls are refused until 00:00 UTC' : 'Resets at 00:00 UTC'}
      </p>
    </div>
  )
}

function Switch({
  label,
  checked,
  disabled,
  onChange,
}: {
  label: string
  checked: boolean
  disabled?: boolean
  onChange: (on: boolean) => void
}) {
  return (
    <Pressable
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn('relative h-6 w-10 shrink-0 rounded-full', checked ? 'bg-primary' : 'bg-black/15')}
    >
      <span
        className={cn(
          'absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow-sm transition-transform duration-200 ease-out motion-reduce:transition-none',
          checked && 'translate-x-4',
        )}
      />
    </Pressable>
  )
}

// ── Events ───────────────────────────────────────────────────────────────

function EventList({
  loading,
  failed,
  ready,
  events,
}: {
  loading: boolean
  failed: boolean
  ready: boolean
  events: WebhookEvent[]
}) {
  if (loading) return <SkeletonRows count={3} rowClassName="h-12" />
  if (failed) return <Quiet>Couldn’t load the events.</Quiet>
  if (!ready) return <Quiet>Events aren’t being saved yet.</Quiet>
  if (events.length === 0) return <Quiet>No events yet. Send one with the code below.</Quiet>

  return (
    <ul className="max-h-72 divide-y divide-black/5 overflow-y-auto rounded-xl bg-muted">
      {events.map(e => (
        <li key={e.id} className="flex items-baseline justify-between gap-4 px-4 py-2.5">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-foreground">{e.title ?? humanize(e.event)}</p>
            <p className="truncate font-mono text-[11px] text-muted-foreground">{e.event}</p>
          </div>
          <div className="shrink-0 text-right">
            {e.value !== null && (
              <p className="text-sm font-medium text-foreground tabular-nums">
                {formatValue(e.value, e.currency)}
              </p>
            )}
            <p className="text-xs text-muted-foreground tabular-nums">{formatWhen(e.createdAt)}</p>
          </div>
        </li>
      ))}
    </ul>
  )
}

function Quiet({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-xl bg-muted px-4 py-6 text-center text-sm text-muted-foreground">{children}</p>
  )
}

function humanize(event: string): string {
  const words = event.replace(/[_\-.]+/g, ' ').trim()
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : 'Event'
}

function formatValue(value: number, currency: string | null): string {
  if (currency) {
    try {
      return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(value)
    } catch {
      return `${value.toLocaleString()} ${currency}`
    }
  }
  return value.toLocaleString(undefined, { maximumFractionDigits: 2 })
}

function formatWhen(iso: string): string {
  const d = new Date(iso)
  const time = d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
  if (d.toDateString() === new Date().toDateString()) return time
  return `${d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}, ${time}`
}

// ── API keys ─────────────────────────────────────────────────────────────

function KeyList({ connectionId }: { connectionId: string }) {
  const keys = useWebhookApiKeys(connectionId)
  const { createKey, revokeKey } = useWebhookMutations(connectionId)
  // A new key's full value is only known right after it's made.
  const [fresh, setFresh] = useState<string | null>(null)
  // Revoking breaks every caller still using the key, so it takes a second click.
  const [confirming, setConfirming] = useState<string | null>(null)
  const active = (keys.data ?? []).filter((k: WebhookKey) => !k.revokedAt)

  const make = () =>
    createKey.mutate(`Key ${active.length + 1}`, {
      onSuccess: made => setFresh(made.key),
      onError: () => toast.error('Couldn’t create a key. Try again.'),
    })

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-medium">API keys</span>
        <Button
          variant="ghost"
          size="xs"
          pill
          onClick={make}
          disabled={createKey.isPending}
          className="text-muted-foreground"
        >
          <Plus size={12} weight="bold" />
          New key
        </Button>
      </div>

      {fresh && (
        <div className="space-y-1.5 rounded-xl bg-muted p-3">
          <CopyField label="New key — copy it now, it won’t be shown again" value={fresh} />
        </div>
      )}

      {keys.isLoading ? (
        <SkeletonRows count={2} rowClassName="h-11" />
      ) : active.length === 0 ? (
        <p className="text-xs text-muted-foreground">No active keys. Calls are refused until you make one.</p>
      ) : (
        <ul className="divide-y divide-black/5 rounded-xl bg-muted">
          {active.map(k => (
            <li key={k.id} className="flex items-center justify-between gap-3 px-4 py-2">
              <div className="min-w-0">
                <p className="truncate text-sm text-foreground">{k.name}</p>
                <p className="font-mono text-[11px] text-muted-foreground">{k.keyPrefix}…</p>
              </div>
              <Button
                variant="destructive"
                size="xs"
                pill
                onClick={() => {
                  if (confirming !== k.id) return setConfirming(k.id)
                  setConfirming(null)
                  revokeKey.mutate(k.id, {
                    onError: () => toast.error('Couldn’t revoke the key. Try again.'),
                  })
                }}
                onBlur={() => setConfirming(c => (c === k.id ? null : c))}
                disabled={revokeKey.isPending}
                className={cn(confirming === k.id && 'bg-destructive/20')}
              >
                {confirming === k.id ? 'Revoke — sure?' : 'Revoke'}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
