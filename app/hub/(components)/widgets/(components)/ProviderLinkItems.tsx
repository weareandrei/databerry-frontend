'use client'

import { useContext } from 'react'
import { ReactReduxContext, useSelector } from 'react-redux'
import { ArrowUpRight } from '@phosphor-icons/react'
import { DropdownMenuItem } from '@/components/ui/dropdown-menu'
import { providerLinks, type ProviderTarget } from '@/lib/providerLinks'
import type { RootState } from '@/store'

/**
 * The ⋮ menu's "Check in …" items: one per connection the widget reads.
 * Renders nothing on the landing page, whose sample widgets have no store.
 */
export function ProviderLinkItems({ targets }: { targets: ProviderTarget[] }) {
  const hasStore = useContext(ReactReduxContext) != null
  return hasStore && targets.length > 0 ? <Items targets={targets} /> : null
}

function Items({ targets }: { targets: ProviderTarget[] }) {
  const connections = useSelector((s: RootState) => s.connections.items)
  const from = useSelector((s: RootState) => s.ui.globalDateFrom)
  const to = useSelector((s: RootState) => s.ui.globalDateTo)

  return providerLinks(targets, connections, from, to).map(({ label, url }) => (
    <ProviderLinkItem key={url} label={label} url={url} />
  ))
}

export function ProviderLinkItem({ label, url }: { label: string; url: string }) {
  return (
    <DropdownMenuItem
      onClick={() => window.open(url, '_blank', 'noopener')}
      className="gap-2 whitespace-nowrap text-sm"
    >
      <ArrowUpRight size={13} weight="bold" />
      {label}
    </DropdownMenuItem>
  )
}
