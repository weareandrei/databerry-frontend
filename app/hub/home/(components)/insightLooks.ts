import { Bug, MegaphoneSimple, TrendDown, TrendUp, type Icon } from '@phosphor-icons/react'

/** Icon and colour per kind of insight. */
export const INSIGHT_LOOKS: Record<
  'up' | 'down' | 'ads' | 'error',
  { icon: Icon; iconClassName?: string }
> = {
  up: { icon: TrendUp, iconClassName: 'bg-emerald-50 text-emerald-700' },
  down: { icon: TrendDown, iconClassName: 'bg-red-50 text-red-700' },
  ads: { icon: MegaphoneSimple },
  error: { icon: Bug },
}
