'use client'

import { QueryClientProvider } from '@tanstack/react-query'
import { getQueryClient } from './queryClient'

/**
 * Mounted once in the root layout so every surface — hub, onboarding,
 * landing (pricing table) and the landing demo — shares one cache.
 */
export function QueryProvider({ children }: { children: React.ReactNode }) {
  const queryClient = getQueryClient()

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
}
