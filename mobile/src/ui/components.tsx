import type { ReactNode } from 'react'
import { Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native'
import { Image } from 'expo-image'
import { SymbolView, type SymbolViewProps } from 'expo-symbols'
import { useDispatch, useSelector } from 'react-redux'
import type { AppDispatch, RootState } from '@/store'
import { setGlobalDateMode, shiftGlobalPeriod } from '@/store/slices/uiSlice'
import { formatIsoDateRange } from '@/utils/dateHelpers'
import { color, radius, space, type } from './theme'

// ── Period bar ─────────────────────────────────────────────────────────────
// Same global period as the web hub (Redux `ui.globalDate*`): Day / Week /
// Month, stepped back and forward.

const MODES = [
  { mode: 'daily', label: 'Day' },
  { mode: 'weekly', label: 'Week' },
  { mode: 'monthly', label: 'Month' },
] as const

export function PeriodBar() {
  const dispatch = useDispatch<AppDispatch>()
  const mode = useSelector((s: RootState) => s.ui.globalDateMode)
  const from = useSelector((s: RootState) => s.ui.globalDateFrom)
  const to = useSelector((s: RootState) => s.ui.globalDateTo)
  const today = new Date().toISOString().slice(0, 10)
  const atLatest = to >= today

  return (
    <View style={styles.periodBar}>
      <View style={styles.segments}>
        {MODES.map(m => {
          const active = m.mode === mode
          return (
            <Pressable
              key={m.mode}
              onPress={() => dispatch(setGlobalDateMode(m.mode))}
              style={[styles.segment, active && styles.segmentActive]}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
            >
              <Text style={[styles.segmentLabel, active && styles.segmentLabelActive]}>
                {m.label}
              </Text>
            </Pressable>
          )
        })}
      </View>
      <View style={styles.stepper}>
        <IconButton name="chevron.left" label="Previous period" onPress={() => dispatch(shiftGlobalPeriod(-1))} />
        <Text style={styles.rangeLabel} numberOfLines={1}>
          {formatIsoDateRange(from, to)}
        </Text>
        <IconButton
          name="chevron.right"
          label="Next period"
          disabled={atLatest}
          onPress={() => dispatch(shiftGlobalPeriod(1))}
        />
      </View>
    </View>
  )
}

export function IconButton({
  name,
  label,
  onPress,
  disabled,
  tint = color.foreground,
}: {
  name: SymbolViewProps['name']
  label: string
  onPress: () => void
  disabled?: boolean
  tint?: string
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={8}
      accessibilityLabel={label}
      style={({ pressed }) => [styles.iconButton, pressed && { opacity: 0.5 }, disabled && { opacity: 0.25 }]}
    >
      <SymbolView name={name} size={15} tintColor={tint} weight="semibold" />
    </Pressable>
  )
}

// ── Surfaces ───────────────────────────────────────────────────────────────

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[styles.card, style]}>{children}</View>
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <View style={styles.sectionTitleRow}>
      <Text style={styles.sectionTitle}>{children}</Text>
      {right}
    </View>
  )
}

/** Empty / setup / problem states — one shape everywhere. */
export function Notice({
  icon,
  title,
  detail,
  tone = 'setup',
  action,
}: {
  icon: SymbolViewProps['name']
  title: string
  detail: string
  tone?: 'setup' | 'problem'
  action?: { label: string; onPress: () => void; busy?: boolean }
}) {
  return (
    <View style={styles.notice}>
      <View style={[styles.noticeIcon, tone === 'problem' && { backgroundColor: '#FDECEC' }]}>
        <SymbolView
          name={icon}
          size={18}
          tintColor={tone === 'problem' ? color.danger : color.foreground}
        />
      </View>
      <Text style={styles.noticeTitle}>{title}</Text>
      <Text style={styles.noticeDetail}>{detail}</Text>
      {action && (
        <Pressable
          onPress={action.onPress}
          disabled={action.busy}
          style={({ pressed }) => [styles.noticeButton, pressed && { transform: [{ scale: 0.97 }] }, action.busy && { opacity: 0.5 }]}
        >
          <Text style={styles.noticeButtonLabel}>{action.label}</Text>
        </Pressable>
      )}
    </View>
  )
}

// ── Project icon (site favicon, like the web's <ProjectIcon>) ───────────────

function hostOf(url: string | null | undefined): string | null {
  if (!url?.trim()) return null
  const withScheme = /^https?:\/\//i.test(url.trim()) ? url.trim() : `https://${url.trim()}`
  try {
    return new URL(withScheme).host
  } catch {
    return null
  }
}

export function ProjectIcon({ websiteUrl, size = 36 }: { websiteUrl?: string | null; size?: number }) {
  const host = hostOf(websiteUrl)
  return (
    <View style={[styles.projectIcon, { width: size, height: size, borderRadius: size * 0.28 }]}>
      {host ? (
        <Image
          source={`https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64`}
          style={{ width: size * 0.56, height: size * 0.56 }}
          contentFit="contain"
        />
      ) : (
        <SymbolView name="cube" size={size * 0.48} tintColor={color.muted} />
      )}
    </View>
  )
}

export { hostOf }

const styles = StyleSheet.create({
  periodBar: { gap: space.sm },
  segments: {
    flexDirection: 'row',
    backgroundColor: color.surface,
    borderRadius: radius.md,
    padding: 3,
  },
  segment: { flex: 1, height: 32, alignItems: 'center', justifyContent: 'center', borderRadius: 9 },
  segmentActive: {
    backgroundColor: color.background,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
  },
  segmentLabel: { ...type.caption, fontWeight: '500', color: color.muted },
  segmentLabelActive: { color: color.foreground, fontWeight: '600' },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rangeLabel: { ...type.caption, fontWeight: '500', color: color.foreground, fontVariant: ['tabular-nums'] },
  iconButton: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  card: {
    backgroundColor: color.background,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderColor: color.stroke,
    padding: space.lg,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: space.sm,
  },
  sectionTitle: { ...type.bodyStrong, color: color.foreground },
  notice: {
    alignItems: 'center',
    paddingVertical: space.xxl,
    paddingHorizontal: space.xl,
    gap: space.xs,
  },
  noticeIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: color.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.sm,
  },
  noticeTitle: { ...type.bodyStrong, color: color.foreground, textAlign: 'center' },
  noticeDetail: { ...type.caption, color: color.muted, textAlign: 'center', maxWidth: 280 },
  noticeButton: {
    marginTop: space.md,
    height: 36,
    paddingHorizontal: space.lg,
    borderRadius: 10,
    backgroundColor: color.foreground,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noticeButtonLabel: { ...type.caption, fontWeight: '600', color: '#fff' },
  projectIcon: {
    backgroundColor: color.surface,
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderColor: color.stroke,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
