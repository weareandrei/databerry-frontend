'use client'

/** Stripe connection detail: product filter picker with backfill status polling. */
import { useEffect, useMemo, useState } from 'react'
import { ArrowsClockwise, Check, Warning } from '@phosphor-icons/react'
import { toast } from 'sonner'
import { ALGORITHM, type StripeProductOption } from '@/lib/api'
import type { Connection } from '@/types/connection'
import type { DetailUIState } from './detailUI'

// ── Stripe ────────────────────────────────────────────────────────────────

export function useStripeDetailUI({
  connection,
  onClose,
}: {
  connection: Connection
  onClose: () => void
}): DetailUIState {
  const [products, setProducts] = useState<StripeProductOption[] | null>(null)
  const [allProducts, setAllProducts] = useState(true)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [initialKey, setInitialKey] = useState<string>('')
  const [stripeAccountId, setStripeAccountId] = useState<string | null>(null)
  const [backfillStatus, setBackfillStatus] = useState<
    'pending' | 'in_progress' | 'complete' | 'error' | null
  >(null)
  const [backfillError, setBackfillError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const serialise = (all: boolean, ids: Set<string>) =>
    all ? '<all>' : Array.from(ids).sort().join(',')

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    ALGORITHM.getStripeProducts(connection.id)
      .then(res => {
        if (cancelled) return
        setProducts(res.products)
        setStripeAccountId(res.stripeAccountId)
        setBackfillStatus(res.backfillStatus)
        setBackfillError(res.backfillError)
        if (res.selectedProductIds.length === 0) {
          setAllProducts(true)
          setSelected(new Set())
          setInitialKey(serialise(true, new Set()))
        } else {
          setAllProducts(false)
          const ids = new Set(res.selectedProductIds)
          setSelected(ids)
          setInitialKey(serialise(false, ids))
        }
      })
      .catch(() => toast.error('Failed to load Stripe products'))
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [connection.id])

  // Backfill polling — fetch fresh status every 5s until it resolves.
  useEffect(() => {
    if (!stripeAccountId) return
    if (backfillStatus === 'complete' || backfillStatus === 'error' || backfillStatus === null)
      return
    const handle = setInterval(async () => {
      try {
        const status = await ALGORITHM.getStripeAccountStatus(stripeAccountId)
        setBackfillStatus(status.backfillStatus)
        setBackfillError(status.backfillError)
        if (status.backfillStatus === 'complete') {
          const refreshed = await ALGORITHM.getStripeProducts(connection.id)
          setProducts(refreshed.products)
        }
      } catch {
        /* soft-fail */
      }
    }, 5000)
    return () => clearInterval(handle)
  }, [stripeAccountId, backfillStatus, connection.id])

  const sortedProducts = useMemo(() => {
    if (!products) return []
    return [...products].sort((a, b) => {
      if (a.active !== b.active) return a.active ? -1 : 1
      return a.name.localeCompare(b.name)
    })
  }, [products])

  const toggleProduct = (id: string) => {
    setSelected(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const dirty = !loading && serialise(allProducts, selected) !== initialKey

  const save = async () => {
    const ids = allProducts ? [] : Array.from(selected)
    if (!allProducts && ids.length === 0) {
      toast.error('Pick at least one product, or switch on "All products".')
      return
    }
    setSaving(true)
    try {
      await ALGORITHM.saveStripeProducts(connection.id, ids)
      // Reset initialKey *before* closing — onOpenChange runs through the
      // dirty-arbitration check, and we don't want a stale dirty flag to
      // trigger a bounce on the close that follows a successful save.
      setInitialKey(serialise(allProducts, selected))
      toast.success(
        ids.length === 0
          ? 'Tracking all products on this connection.'
          : `Tracking ${ids.length} product${ids.length === 1 ? '' : 's'}.`,
      )
      onClose()
    } catch {
      toast.error('Failed to save selection. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  const cancel = () => {
    // Restore initial selection.
    if (initialKey === '<all>') {
      setAllProducts(true)
      setSelected(new Set())
    } else {
      setAllProducts(false)
      setSelected(new Set(initialKey.split(',').filter(Boolean)))
    }
  }

  const isImporting = backfillStatus === 'pending' || backfillStatus === 'in_progress'
  const hasError = backfillStatus === 'error'
  const isComplete = backfillStatus === 'complete' || backfillStatus === null
  const hasNoProducts = !loading && isComplete && sortedProducts.length === 0
  const hasProducts = sortedProducts.length > 0
  const showProductChooser = hasProducts || isImporting || loading

  const body = (
    <div className="space-y-4">
      <div>
        <p className="text-sm font-semibold text-foreground">Selected products</p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Databerry will filter your revenue and other data only based on selected products.
        </p>
      </div>

      {isImporting && (
        <div className="flex items-center gap-2 rounded-md border border-stroke bg-surface px-3 py-2">
          <ArrowsClockwise
            size={14}
            weight="bold"
            className="text-muted-foreground animate-spin shrink-0"
          />
          <p className="text-xs text-muted-foreground">
            Importing 90 days of payment history… (~3 minutes). Products appear as we discover them.
          </p>
        </div>
      )}

      {hasError && (
        <div className="flex items-start gap-2 rounded-md border border-stroke bg-surface px-3 py-2">
          <Warning size={14} weight="bold" className="text-destructive shrink-0 mt-0.5" />
          <div className="text-xs text-muted-foreground space-y-1">
            <p className="font-medium text-foreground">Couldn&rsquo;t finish importing.</p>
            {backfillError && <p className="break-words">{backfillError}</p>}
            <p>
              Common causes: the API key is missing the{' '}
              <span className="font-mono">Products → Read</span> or{' '}
              <span className="font-mono">Charges → Read</span> scope, or the key was revoked. Fix
              the key in Stripe and re-create this connection to retry.
            </p>
          </div>
        </div>
      )}

      {/* Loading state — distinct from "no products". A blank "no products
          found" while we're still fetching is misleading; we show a clear
          spinner row instead and reserve the empty state for when the
          backend has confirmed there really are zero products. */}
      {loading && !isImporting && !hasError && (
        <div className="flex items-center gap-2 rounded-md border border-stroke bg-surface px-3 py-2.5">
          <ArrowsClockwise
            size={14}
            weight="bold"
            className="text-muted-foreground animate-spin shrink-0"
          />
          <p className="text-xs text-muted-foreground">Loading products…</p>
        </div>
      )}

      {hasNoProducts && !hasError && (
        <div className="rounded-md border border-stroke bg-surface px-3 py-3 space-y-2">
          <p className="text-sm font-medium">No products found on this Stripe account.</p>
          <ul className="text-xs text-muted-foreground space-y-1 list-disc pl-4">
            <li>
              If you&rsquo;re using a <span className="font-mono">rk_test_…</span> key, products
              must exist in <strong>test mode</strong> — live-mode products won&rsquo;t show up.
              Toggle test mode in your Stripe Dashboard to confirm.
            </li>
            <li>
              Make sure your Restricted Key has <span className="font-mono">Products → Read</span>{' '}
              enabled (under Core resources).
            </li>
            <li>
              If you don&rsquo;t use Stripe Products, you can still save — every charge will count
              as &ldquo;all products&rdquo;.
            </li>
          </ul>
        </div>
      )}

      {showProductChooser && (
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => setAllProducts(v => !v)}
            className={`flex w-full items-center gap-3 rounded-md border px-3 py-2.5 text-left transition-colors ${
              allProducts ? 'border-foreground bg-muted' : 'border-stroke hover:bg-surface'
            }`}
          >
            <span
              className={`flex h-4 w-4 items-center justify-center rounded-sm border ${
                allProducts ? 'border-foreground bg-foreground text-background' : 'border-stroke'
              }`}
            >
              {allProducts && <Check size={10} weight="bold" />}
            </span>
            <div className="flex-1">
              <p className="text-sm font-medium">
                All products
                {sortedProducts.length > 0 && (
                  <span className="ml-1 text-xs font-normal text-muted-foreground">
                    ({sortedProducts.length})
                  </span>
                )}
              </p>
              <p className="text-xs text-muted-foreground">
                Every charge on this Stripe account counts. Default and recommended.
              </p>
            </div>
          </button>

          {!loading && sortedProducts.length > 0 && (
            <div className="max-h-72 overflow-y-auto pr-1 space-y-1.5">
              {sortedProducts.map(p => {
                const checked = allProducts ? true : selected.has(p.id)
                const interactive = !allProducts
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => interactive && toggleProduct(p.id)}
                    disabled={!interactive}
                    className={`flex w-full items-center gap-3 rounded-md border px-3 py-2 text-left transition-colors ${
                      checked ? 'border-foreground bg-muted' : 'border-stroke'
                    } ${interactive ? 'hover:bg-surface cursor-pointer' : 'cursor-default opacity-70'} ${
                      p.active ? '' : 'opacity-60'
                    }`}
                  >
                    <span
                      className={`flex h-4 w-4 items-center justify-center rounded-sm border ${
                        checked
                          ? 'border-foreground bg-foreground text-background'
                          : 'border-stroke'
                      }`}
                    >
                      {checked && <Check size={10} weight="bold" />}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{p.name}</p>
                      <p className="text-xs text-muted-foreground truncate">
                        {p.active ? p.id : `${p.id} · archived`}
                      </p>
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </div>
      )}
    </div>
  )

  return { dirty, saving, save, cancel, body }
}
