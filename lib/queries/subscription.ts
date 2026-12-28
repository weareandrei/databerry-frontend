'use client'

/**
 * The signed-in user's subscription (`/billing/subscription`) — what
 * Settings → Subscription shows — and its cancel / resume actions. Both
 * actions re-read the account too, since cancelling or resuming can
 * change whether data keeps updating.
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/contexts/AuthContext'
import { ALGORITHM, withSignal, type MySubscription } from '@/lib/api'
import { accountKeys } from './account'
import { getQueryClient } from './queryClient'

export const subscriptionKeys = {
  all: ['subscription'] as const,
  me: (userId: string) => ['subscription', userId] as const,
}

export function useSubscriptionQuery() {
  const { user } = useAuth()
  const userId = user?.id ?? null
  return useQuery({
    queryKey: subscriptionKeys.me(userId ?? ''),
    queryFn: ({ signal }) => withSignal(signal, () => ALGORITHM.getSubscription()),
    enabled: !!userId,
  })
}

/** Cancel at period end / resume a pending cancellation. */
export function useSubscriptionMutations() {
  const qc = useQueryClient()
  const { user } = useAuth()

  const settle = (subscription: MySubscription) => {
    if (user?.id) qc.setQueryData(subscriptionKeys.me(user.id), subscription)
    void qc.invalidateQueries({ queryKey: subscriptionKeys.all })
    void qc.invalidateQueries({ queryKey: accountKeys.all })
  }

  const cancel = useMutation({
    mutationFn: () => ALGORITHM.cancelSubscription(),
    onSuccess: settle,
  })
  const resume = useMutation({
    mutationFn: () => ALGORITHM.resumeSubscription(),
    onSuccess: settle,
  })

  return { cancel, resume }
}

/** Re-read the subscription everywhere (after returning from checkout). */
export function invalidateSubscription(): Promise<void> {
  return getQueryClient().invalidateQueries({ queryKey: subscriptionKeys.all })
}
