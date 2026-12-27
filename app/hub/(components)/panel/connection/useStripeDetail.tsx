'use client'

/** Stripe: which products count, while the payment history is still coming in. */

import { useEffect, useMemo, useState } from 'react'
import { ArrowsClockwise, Warning } from '@phosphor-icons/react'
import { toast } from 'sonner'
import { SkeletonRows } from '@/app/hub/(components)/widgets/(components)/WidgetSkeleton'
import { ALGORITHM, type StripeProductOption } from '@/lib/api'
import type { Connection } from '@/types/connection'
import { CardChoiceRow } from '../PanelParts'
import type { ConnectionDetail } from './ConnectionStep'

type ImportStatus = 'pending' | 'in_progress' | 'complete' | 'error' | null

/** The pick, as text: easy to compare with the saved one. */
const serialise = (all: boolean, ids: Set<string>) => (all ? '<all>' : Array.from(ids).sort().join(','))

export function useStripeDetail(connection: Connection): ConnectionDetail {
  const [products, setProducts] = useState<StripeProductOption[] | null>(null)
  const [allProducts, setAllProducts] = useState(true)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [savedKey, setSavedKey] = useState('')
  const [stripeAccountId, setStripeAccountId] = useState<string | null>(null)
  const [importStatus, setImportStatus] = useState<ImportStatus>(null)
  const [importError, setImportError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let cancelled = false
    ALGORITHM.getStripeProducts(connection.id)
      .then(res => {
        if (cancelled) return
        const ids = new Set(res.selectedProductIds)
        const all = ids.size === 0
        setProducts(res.products)
        setStripeAccountId(res.stripeAccountId)
        setImportStatus(res.backfillStatus)
        setImportError(res.backfillError)
        setAllProducts(all)
        setSelected(ids)
        setSavedKey(serialise(all, ids))
      })
      .catch(() => toast.error('Couldn’t load your Stripe products.'))
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [connection.id])

  // While the history comes in, look again every 5 seconds.
  useEffect(() => {
    if (!stripeAccountId || importStatus === 'complete' || importStatus === 'error' || importStatus === null)
      return
    const handle = setInterval(async () => {
      try {
        const status = await ALGORITHM.getStripeAccountStatus(stripeAccountId)
        setImportStatus(status.backfillStatus)
        setImportError(status.backfillError)
        if (status.backfillStatus === 'complete') {
          const refreshed = await ALGORITHM.getStripeProducts(connection.id)
          setProducts(refreshed.products)
        }
      } catch {
        /* Next time. */
      }
    }, 5000)
    return () => clearInterval(handle)
  }, [stripeAccountId, importStatus, connection.id])

  const sorted = useMemo(
    () =>
      [...(products ?? [])].sort((a, b) =>
        a.active !== b.active ? (a.active ? -1 : 1) : a.name.localeCompare(b.name),
      ),
    [products],
  )

  const toggle = (id: string) =>
    setSelected(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const dirty = !loading && serialise(allProducts, selected) !== savedKey

  const save = async () => {
    const ids = allProducts ? [] : Array.from(selected)
    if (!allProducts && ids.length === 0) {
      toast.error('Pick at least one product, or all of them.')
      return false
    }
    setSaving(true)
    try {
      await ALGORITHM.saveStripeProducts(connection.id, ids)
      setSavedKey(serialise(allProducts, selected))
      toast.success(
        ids.length === 0
          ? 'Counting every product.'
          : `Counting ${ids.length} product${ids.length === 1 ? '' : 's'}.`,
      )
      return true
    } catch {
      toast.error('Couldn’t save your pick. Try again.')
      return false
    } finally {
      setSaving(false)
    }
  }

  const importing = importStatus === 'pending' || importStatus === 'in_progress'
  const importFailed = importStatus === 'error'
  const imported = importStatus === 'complete' || importStatus === null
  const none = !loading && imported && sorted.length === 0

  const body = (
    <div className="space-y-4">
      <div>
        <p className="text-sm font-semibold text-foreground">Products</p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Revenue and the rest only count what’s sold of the products you pick.
        </p>
      </div>

      {importing && (
        <p className="flex items-center gap-2 rounded-lg bg-surface px-3 py-2 text-xs text-muted-foreground">
          <ArrowsClockwise size={14} weight="bold" className="shrink-0 animate-spin" aria-hidden />
          Bringing in the last 90 days of payments, about 3 minutes. Products show up as they’re found.
        </p>
      )}

      {importFailed && (
        <div className="flex items-start gap-2 rounded-lg bg-surface px-3 py-2 text-xs text-muted-foreground">
          <Warning size={14} weight="bold" className="mt-0.5 shrink-0 text-destructive" aria-hidden />
          <div className="space-y-1">
            <p className="font-medium text-foreground">Couldn’t finish bringing in your payments.</p>
            {importError && <p className="break-words">{importError}</p>}
            <p>
              The key may be missing <span className="font-mono">Products → Read</span> or{' '}
              <span className="font-mono">Charges → Read</span>, or it was revoked. Fix the key in
              Stripe, then add Stripe again.
            </p>
          </div>
        </div>
      )}

      {loading && !importing && !importFailed && <SkeletonRows count={4} rowClassName="h-12" />}

      {none && !importFailed && (
        <div className="space-y-2 rounded-lg bg-surface px-3 py-3">
          <p className="text-sm font-medium">This Stripe account has no products.</p>
          <ul className="list-disc space-y-1 pl-4 text-xs text-muted-foreground">
            <li>
              With an <span className="font-mono">rk_test_…</span> key, only products made in test
              mode show up.
            </li>
            <li>
              Check the key has <span className="font-mono">Products → Read</span> (under Core
              resources).
            </li>
            <li>Don’t use products? Save anyway: every charge counts.</li>
          </ul>
        </div>
      )}

      {(sorted.length > 0 || importing) && (
        <div className="space-y-1.5">
          <CardChoiceRow
            on={allProducts}
            title={sorted.length > 0 ? `All products (${sorted.length})` : 'All products'}
            note="Every charge on this account counts. Best for most."
            onClick={() => setAllProducts(v => !v)}
          />
          {sorted.map(p => (
            <CardChoiceRow
              key={p.id}
              on={allProducts || selected.has(p.id)}
              title={p.name}
              note={p.active ? p.id : `${p.id} · archived`}
              disabled={allProducts}
              dim={!p.active}
              onClick={() => toggle(p.id)}
            />
          ))}
        </div>
      )}
    </div>
  )

  return { dirty, saving, save, body }
}
