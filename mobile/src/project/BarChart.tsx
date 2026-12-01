import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import type { OverviewBucket } from '@/lib/api'
import { color, space, type } from '@/ui/theme'

const HEIGHT = 140

/** Visitors per bucket. Tap a bar to read its value. */
export function BarChart({ buckets, loading }: { buckets: OverviewBucket[]; loading: boolean }) {
  const [active, setActive] = useState<number | null>(null)

  if (loading) {
    return <View style={[styles.plot, styles.skeleton]} />
  }
  if (buckets.length === 0) {
    return <Text style={styles.empty}>No visitors in this period.</Text>
  }

  const max = Math.max(1, ...buckets.map(b => b.total))
  const shown = active != null ? buckets[active] : null
  const gap = buckets.length > 20 ? 2 : 4

  return (
    <View style={{ gap: space.sm }}>
      <Text style={styles.readout} numberOfLines={1}>
        {shown ? `${shown.label} · ${shown.total.toLocaleString()} visitors` : ' '}
      </Text>
      <View style={[styles.plot, { gap }]}>
        {buckets.map((b, i) => {
          const h = b.total === 0 ? 2 : Math.max(4, (b.total / max) * HEIGHT)
          const dim = active != null && active !== i
          return (
            <Pressable
              key={`${b.label}-${i}`}
              style={styles.slot}
              onPressIn={() => setActive(i)}
              onPressOut={() => setActive(null)}
              accessibilityLabel={`${b.label}: ${b.total} visitors`}
            >
              <View
                style={[
                  styles.bar,
                  { height: h, backgroundColor: b.total === 0 ? color.stroke : color.primary },
                  dim && { opacity: 0.35 },
                ]}
              />
            </Pressable>
          )
        })}
      </View>
      <View style={styles.axis}>
        <Text style={styles.axisLabel}>{buckets[0].label}</Text>
        <Text style={styles.axisLabel}>{buckets[buckets.length - 1].label}</Text>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  plot: { height: HEIGHT, flexDirection: 'row', alignItems: 'flex-end' },
  skeleton: { borderRadius: 8, backgroundColor: color.surface },
  slot: { flex: 1, height: '100%', justifyContent: 'flex-end' },
  bar: { borderRadius: 3, width: '100%' },
  readout: { ...type.caption, color: color.muted, fontVariant: ['tabular-nums'] },
  axis: { flexDirection: 'row', justifyContent: 'space-between' },
  axisLabel: { ...type.micro, color: color.subtle },
  empty: { ...type.caption, color: color.muted, paddingVertical: space.lg },
})
