// Must run before anything that calls `crypto.getRandomValues` (uuid).
import 'react-native-get-random-values'

import { useEffect, type ReactNode } from 'react'
import { Stack } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { Provider as ReduxProvider } from 'react-redux'
import { QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from 'sonner-native'

import { store } from '@/store'
import { getQueryClient } from '@/lib/queries/queryClient'
import { DashboardProvider } from '@/contexts/DashboardContext'
import { AuthProvider, useAuth } from '@/auth/AuthProvider'
import { color } from '@/ui/theme'

SplashScreen.preventAutoHideAsync()

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ReduxProvider store={store}>
        <QueryClientProvider client={getQueryClient()}>
          <AuthProvider>
            <StatusBar style="dark" />
            <AppStack />
            <Toaster position="top-center" />
          </AuthProvider>
        </QueryClientProvider>
      </ReduxProvider>
    </GestureHandlerRootView>
  )
}

function AppStack() {
  const { session, restoring } = useAuth()

  useEffect(() => {
    if (!restoring) SplashScreen.hideAsync()
  }, [restoring])

  if (restoring) return null

  const signedIn = !!session
  return (
    <SignedInData enabled={signedIn}>
      <Stack
        screenOptions={{
          headerTintColor: color.foreground,
          headerShadowVisible: false,
          headerStyle: { backgroundColor: color.background },
          contentStyle: { backgroundColor: color.background },
        }}
      >
        <Stack.Protected guard={signedIn}>
          <Stack.Screen
            name="index"
            options={{ title: 'Projects', headerLargeTitle: true, headerLargeTitleShadowVisible: false }}
          />
          <Stack.Screen name="project/[projectId]" options={{ title: '', headerBackTitle: 'Projects' }} />
        </Stack.Protected>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="sign-in" options={{ headerShown: false }} />
        </Stack.Protected>
      </Stack>
    </SignedInData>
  )
}

/** Loads projects, connections and folders (the web's dashboard state) once signed in. */
function SignedInData({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  return enabled ? <DashboardProvider>{children}</DashboardProvider> : <>{children}</>
}
