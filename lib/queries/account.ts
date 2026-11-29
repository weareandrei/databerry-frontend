'use client'

/**
 * Account query.
 *
 * `/accounts/me` used to be fetched by every `useAccount()` instance (and
 * `AuthContext`) independently — ~10 identical requests per hub page. Now
 * they all read one cache entry keyed by user id, and
 * `broadcastAccountRefresh()` is a cache invalidation.
 */

import { queryOptions, useQuery } from '@tanstack/react-query'
import { ALGORITHM, withSignal, type MyAccount } from '@/lib/api'
import { captureError, EVENT } from '@/lib/posthog'
import { getQueryClient } from './queryClient'

export const accountKeys = {
  all: ['account'] as const,
  me: (userId: string) => ['account', 'me', userId] as const,
}

export function accountQueryOptions(userId: string) {
  return queryOptions({
    queryKey: accountKeys.me(userId),
    queryFn: async ({ signal }) => {
      try {
        return await withSignal(signal, () => ALGORITHM.getMyAccount())
      } catch (err) {
        // REPORT the failure before consumers degrade to the 'free'
        // fallback. The old silent `catch → 'free'` masked a months-long
        // prod regression (almost no signups got an accounts row).
        if (!signal.aborted) {
          captureError(EVENT.ACCOUNT_ENSURE_FAILED, err, { source: 'accountQuery' })
        }
        throw err
      }
    },
  })
}

export function useAccountQuery(userId: string | null) {
  return useQuery({
    ...accountQueryOptions(userId ?? ''),
    enabled: !!userId,
  })
}

/** Re-fetch the account everywhere it's shown (after an upgrade, trial start…). */
export function invalidateAccount(): Promise<void> {
  return getQueryClient().invalidateQueries({ queryKey: accountKeys.all })
}

/**
 * Write an account row a mutation endpoint just returned straight into the
 * cache, so consumers that mount next (e.g. `OnboardingGate` right after
 * onboarding finishes) never read the pre-mutation copy.
 */
export function setAccountData(account: MyAccount): void {
  getQueryClient().setQueryData(accountKeys.me(account.userId), account)
}
