import { View } from 'react-native'
import { Image } from 'expo-image'
import { color } from '@/ui/theme'

const WEB_URL = process.env.EXPO_PUBLIC_WEB_URL ?? 'https://www.databerry.app'

/** Same pastel-per-seed chip as the web avatar. */
function pastelBg(seed: string): string {
  let h = 0
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0
  return `hsl(${h % 360}, 65%, 90%)`
}

/** The web's generated face for this person (`/api/avatar/[seed]`). */
export function PersonAvatar({ seed, size = 32 }: { seed: string; size?: number }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        overflow: 'hidden',
        backgroundColor: pastelBg(seed),
        borderWidth: 1,
        borderColor: color.stroke,
      }}
    >
      <Image
        source={`${WEB_URL}/api/avatar/${encodeURIComponent(seed)}`}
        style={{ width: '100%', height: '100%' }}
        cachePolicy="disk"
        recyclingKey={seed}
      />
    </View>
  )
}

/** ISO alpha-2 → flag emoji ('' when unknown). */
export function countryFlag(code: string | null | undefined): string {
  if (!code || code.length !== 2) return ''
  return String.fromCodePoint(...[...code.toUpperCase()].map(c => 0x1f1e6 + c.charCodeAt(0) - 65))
}
