import { BRAND_COLOR } from '@/constants/brand'

/**
 * Bars in simple chart views are the brand colour whatever tool they come
 * from: the logo in the header already says which one it is.
 */
const BAR = { base: BRAND_COLOR, hover: BRAND_COLOR }

export const INTEGRATION_BAR_COLORS: Record<string, { base: string; hover: string }> = {
  stripe_manual: BAR,
  stripe: BAR,
  google_analytics: BAR,
  posthog: BAR,
  webhook: BAR,
  composite: BAR,
}

export const FALLBACK_INTEGRATION_BAR = BAR
