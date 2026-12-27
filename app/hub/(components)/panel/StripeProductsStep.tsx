'use client'

/**
 * Which Stripe products count toward a connection's revenue. Opens right
 * after Stripe is connected. "All products" is the default; closing without
 * saving keeps it. While the last 90 days of payments come in, products show
 * up as they're found.
 */

import { useEffect, useMemo, useRef, useState } from 'react'
import { Warning } from '@phosphor-icons/react'
import { toast } from 'sonner'
import { useDashboard } from '@/contexts/DashboardContext'
import { ALGORITHM, type StripeProductOption, type StripeProductsForConnection } from '@/lib/api'
import { cn } from '@/lib/utils'
import { PANEL_SCROLL, PanelButton, PanelFooter, PanelHeading, PanelNote, PanelToggle } from './PanelParts'

type Backfill = StripeProductsForConnection['backfillStatus']

export function StripeProductsStep({
  connectionId,
  onDone,
}: {
  connectionId: string
  onDone: () => void
}) {
  const { connections } = useDashboard()
  const [products, setProducts] = useState<StripeProductOption[] | null>(null)
  const [accountId, setAccountId] = useState<string | null>(null)
  const [backfill, setBackfill] = useState<Backfill>(null)
  const [backfillError, setBackfillError] = useState<string | null>(null)
  const [all, setAll] = useState(true)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [saving, setSaving] = useState(false)

  const importing = backfill === 'pending' || backfill === 'in_progress'
  const failed = backfill === 'error'
  const settledBackfill = !importing

  // Read when the step goes away: closing without saving keeps "All products".
  const latest = useRef({ loaded: false, settled: false, reload: connections.loadConnections })
  useEffect(() => {
    latest.current.reload = connections.loadConnections
  })

  useEffect(() => {
    let cancelled = false
    ALGORITHM.getStripeProducts(connectionId)
      .then(res => {
        if (cancelled) return
        latest.current.loaded = true
        setProducts(res.products)
        setAccountId(res.stripeAccountId)
        setBackfill(res.backfillStatus)
        setBackfillError(res.backfillError)
        // A filter already saved shows as it is; none means all of them.
        setAll(res.selectedProductIds.length === 0)
        setSelected(new Set(res.selectedProductIds))
      })
      .catch(() => {
        if (cancelled) return
        toast.error('Couldn’t load your Stripe products.')
        latest.current.settled = true
        onDone()
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connectionId])

  // While payments come in, check every few seconds; once done, the last few products.
  useEffect(() => {
    if (!accountId || settledBackfill) return
    const timer = setInterval(async () => {
      try {
        const status = await ALGORITHM.getStripeAccountStatus(accountId)
        setBackfill(status.backfillStatus)
        setBackfillError(status.backfillError)
        if (status.backfillStatus === 'complete' || status.backfillStatus === 'error') {
          clearInterval(timer)
          const res = await ALGORITHM.getStripeProducts(connectionId)
          setProducts(res.products)
        }
      } catch {
        // It still works with what it has.
      }
    }, 5000)
    return () => clearInterval(timer)
  }, [accountId, settledBackfill, connectionId])

  useEffect(() => {
    const state = latest.current
    return () => {
      if (state.settled || !state.loaded) return
      state.settled = true
      // An empty filter is also what an untouched connection has: all products.
      ALGORITHM.saveStripeProducts(connectionId, []).then(
        () => void state.reload(),
        () => {},
      )
    }
  }, [connectionId])

  // Active ones first, then by name.
  const sorted = useMemo(
    () =>
      [...(products ?? [])].sort((a, b) =>
        a.active !== b.active ? (a.active ? -1 : 1) : a.name.localeCompare(b.name),
      ),
    [products],
  )
  const none = products !== null && settledBackfill && sorted.length === 0

  const pick = (id: string) => {
    const next = new Set(all ? [] : selected)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setAll(false)
    setSelected(next)
  }

  const save = async () => {
    const ids = all ? [] : [...selected]
    setSaving(true)
    latest.current.settled = true
    try {
      await ALGORITHM.saveStripeProducts(connectionId, ids)
      toast.success(
        ids.length === 0
          ? 'Stripe connected. Every product counts.'
          : `Stripe connected. ${ids.length} product${ids.length === 1 ? '' : 's'} count.`,
      )
      void connections.loadConnections()
      onDone()
    } catch {
      latest.current.settled = false
      toast.error('Couldn’t save that. Try again.')
      setSaving(false)
    }
  }

  return (
    <>
      <div className={cn(PANEL_SCROLL, 'flex flex-col gap-8 pt-2')}>
        {failed && (
          <section>
            <PanelHeading icon={<Warning size={16} weight="bold" aria-hidden className="text-amber-300" />}>
              Couldn’t bring in your payments
            </PanelHeading>
            <div className="-mt-2 space-y-2 text-[13px] leading-snug text-pretty text-white/60">
              {backfillError && <p className="break-words">{backfillError}</p>}
              <p>
                Your Stripe key may not be allowed to read Products and Charges, or it was turned off. Fix
                it in Stripe, then connect Stripe again.
              </p>
            </div>
          </section>
        )}

        {products === null ? (
          <div aria-hidden className="flex animate-pulse flex-col gap-3">
            <div className="h-[52px] rounded-2xl bg-white/[0.06]" />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {[0, 1, 2, 3].map(i => (
                <div key={i} className="h-[52px] rounded-2xl bg-white/[0.06]" />
              ))}
            </div>
          </div>
        ) : none ? (
          !failed && (
            <section>
              <PanelHeading>No products on this Stripe account</PanelHeading>
              <ul className="-mt-2 list-disc space-y-1.5 pl-4 text-[13px] leading-snug text-pretty text-white/60">
                <li>Using a test key? Your products need to be in Stripe’s test mode.</li>
                <li>Check that your key is allowed to read Products.</li>
                <li>Don’t use products? Save anyway and every payment counts.</li>
              </ul>
            </section>
          )
        ) : (
          <>
            <div className="flex">
              <PanelToggle
                label="All products"
                value={sorted.length > 0 ? String(sorted.length) : undefined}
                on={all}
                onToggle={() => setAll(a => !a)}
              />
            </div>
            <section>
              <PanelHeading>Or only these</PanelHeading>
              {sorted.length === 0 ? (
                <PanelNote>Products show up here as we find them.</PanelNote>
              ) : (
                <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {sorted.map(p => (
                    <li key={p.id} className={cn('flex', !p.active && 'opacity-60')}>
                      <PanelToggle
                        label={p.name}
                        value={p.active ? undefined : 'Archived'}
                        on={!all && selected.has(p.id)}
                        onToggle={() => pick(p.id)}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </div>
      <PanelFooter
        note={
          importing
            ? 'Bringing in the last 90 days of payments. It takes about 3 minutes.'
            : 'You can change this later.'
        }
      >
        <PanelButton
          disabled={products === null || saving || (!all && selected.size === 0)}
          onClick={() => void save()}
        >
          {saving ? 'Saving…' : 'Save'}
        </PanelButton>
      </PanelFooter>
    </>
  )
}
