'use client'

/** A webhook connection's events, keys and settings (the connection's detail dialog). */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ALGORITHM, withSignal, type WebhookEventsResponse, type WebhookKey } from '@/lib/api'

export const webhookKeys = {
  events: (connectionId: string) => ['webhooks', connectionId, 'events'] as const,
  keys: (connectionId: string) => ['webhooks', connectionId, 'keys'] as const,
}

/** Refreshes every 30 s while open, so a test call shows up without a reload. */
export function useWebhookEvents(connectionId: string) {
  return useQuery({
    queryKey: webhookKeys.events(connectionId),
    queryFn: ({ signal }) => withSignal(signal, () => ALGORITHM.getWebhookEvents(connectionId, 50)),
    refetchInterval: 30_000,
  })
}

export function useWebhookApiKeys(connectionId: string) {
  return useQuery({
    queryKey: webhookKeys.keys(connectionId),
    queryFn: ({ signal }) => withSignal(signal, () => ALGORITHM.getWebhookKeys(connectionId)),
  })
}

export function useWebhookMutations(connectionId: string) {
  const qc = useQueryClient()

  const setPush = useMutation({
    mutationFn: (pushNotifications: boolean) =>
      ALGORITHM.updateWebhookSettings(connectionId, { pushNotifications }),
    onMutate: async pushNotifications => {
      const key = webhookKeys.events(connectionId)
      await qc.cancelQueries({ queryKey: key })
      const before = qc.getQueryData<WebhookEventsResponse>(key)
      qc.setQueryData<WebhookEventsResponse>(key, d => (d ? { ...d, pushNotifications } : d))
      return { before }
    },
    onError: (_e, _v, ctx) => qc.setQueryData(webhookKeys.events(connectionId), ctx?.before),
  })

  const createKey = useMutation({
    mutationFn: (name: string) => ALGORITHM.createWebhookKey(connectionId, name),
    onSuccess: ({ key: _secret, ...made }) =>
      qc.setQueryData<WebhookKey[]>(webhookKeys.keys(connectionId), list => [
        ...(list ?? []),
        { ...made, revokedAt: null },
      ]),
  })

  const revokeKey = useMutation({
    mutationFn: (keyId: string) => ALGORITHM.revokeWebhookKey(connectionId, keyId).then(() => keyId),
    onSuccess: keyId =>
      qc.setQueryData<WebhookKey[]>(webhookKeys.keys(connectionId), list =>
        (list ?? []).map(k => (k.id === keyId ? { ...k, revokedAt: new Date().toISOString() } : k)),
      ),
  })

  return { setPush, createKey, revokeKey }
}
