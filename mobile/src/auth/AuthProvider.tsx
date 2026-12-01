/**
 * Supabase session for the app. The shared API client reads the same
 * client (`@/lib/supabase/client` → the mobile version), so once a
 * session exists every shared hook is authenticated.
 */
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { AppState } from 'react-native'
import type { Session } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/client'
import { getQueryClient } from '@/lib/queries/queryClient'

type AuthValue = {
  session: Session | null
  /** True until the stored session has been read. */
  restoring: boolean
  signIn: (email: string, password: string) => Promise<string | null>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [restoring, setRestoring] = useState(true)

  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setRestoring(false)
    })
    const { data: listener } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next)
      // Another account's data must never show after a sign-out.
      if (event === 'SIGNED_OUT') getQueryClient().clear()
    })

    // Refresh tokens only while the app is in the foreground (Supabase's
    // recommendation for React Native).
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') supabase.auth.startAutoRefresh()
      else supabase.auth.stopAutoRefresh()
    })
    return () => {
      listener.subscription.unsubscribe()
      sub.remove()
    }
  }, [])

  const value = useMemo<AuthValue>(
    () => ({
      session,
      restoring,
      signIn: async (email, password) => {
        const { error } = await createClient().auth.signInWithPassword({ email, password })
        return error ? error.message : null
      },
      signOut: async () => {
        await createClient().auth.signOut()
      },
    }),
    [session, restoring],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
