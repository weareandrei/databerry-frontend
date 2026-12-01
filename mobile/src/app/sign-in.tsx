import { useRef, useState, type ComponentRef } from 'react'
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Image } from 'expo-image'
import { useAuth } from '@/auth/AuthProvider'
import { color, radius, space, type } from '@/ui/theme'

export default function SignInScreen() {
  const { signIn } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null)

  const submit = async () => {
    if (!email.trim() || !password || busy) return
    setBusy(true)
    setError(null)
    const message = await signIn(email.trim(), password)
    setBusy(false)
    if (message) setError(message)
  }

  const ready = !!email.trim() && !!password

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView behavior="padding" style={styles.body}>
        <View style={styles.brand}>
          <Image source={require('@/assets/images/icon.png')} style={styles.logo} />
          <Text style={styles.title}>Sign in to Databerry</Text>
          <Text style={styles.subtitle}>Use the email and password you use on the web.</Text>
        </View>

        <View style={styles.form}>
          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder="Email"
            placeholderTextColor={color.subtle}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            textContentType="username"
            returnKeyType="next"
            onSubmitEditing={() => passwordRef.current?.focus()}
            style={styles.input}
          />
          <TextInput
            ref={passwordRef}
            value={password}
            onChangeText={setPassword}
            placeholder="Password"
            placeholderTextColor={color.subtle}
            secureTextEntry
            autoComplete="current-password"
            textContentType="password"
            returnKeyType="go"
            onSubmitEditing={submit}
            style={styles.input}
          />
          {error && <Text style={styles.error}>{error}</Text>}
          <Pressable
            onPress={submit}
            disabled={!ready || busy}
            style={({ pressed }) => [
              styles.button,
              (!ready || busy) && styles.buttonDisabled,
              pressed && styles.buttonPressed,
            ]}
          >
            {busy ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.buttonLabel}>Sign in</Text>
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: color.background },
  body: { flex: 1, justifyContent: 'center', paddingHorizontal: space.xl, gap: space.xxl },
  brand: { alignItems: 'center', gap: space.sm },
  logo: { width: 64, height: 64, borderRadius: 16, marginBottom: space.sm },
  title: { ...type.title, fontSize: 22, color: color.foreground },
  subtitle: { ...type.caption, color: color.muted, textAlign: 'center' },
  form: { gap: space.md },
  input: {
    height: 50,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderColor: color.stroke,
    backgroundColor: color.surface,
    paddingHorizontal: space.lg,
    fontSize: 16,
    color: color.foreground,
  },
  error: { ...type.caption, color: color.danger },
  button: {
    height: 50,
    borderRadius: radius.md,
    backgroundColor: color.foreground,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: space.xs,
  },
  buttonDisabled: { opacity: 0.35 },
  buttonPressed: { transform: [{ scale: 0.98 }] },
  buttonLabel: { ...type.bodyStrong, color: '#fff' },
})
