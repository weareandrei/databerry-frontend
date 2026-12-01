import { useState } from 'react'
import { Pressable, RefreshControl, SectionList, StyleSheet, Text, View } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { Image } from 'expo-image'
import { SymbolView, type SymbolViewProps } from 'expo-symbols'
import * as WebBrowser from 'expo-web-browser'
import { useDashboard } from '@/contexts/DashboardContext'
import { CONNECTION_DISPLAY_NAMES } from '@/constants/connectionLabels'
import type { Connection, ConnectionStatus } from '@/types/connection'
import { Notice } from '@/ui/components'
import { color, radius, space, type } from '@/ui/theme'

const WEB_URL = process.env.EXPO_PUBLIC_WEB_URL ?? 'https://www.databerry.app'

const LOGOS: Record<string, number> = {
  posthog: require('@/assets/images/connections/posthog_icon.png'),
  stripe: require('@/assets/images/connections/stripe_icon.png'),
  stripe_manual: require('@/assets/images/connections/stripe_icon.png'),
  google_analytics: require('@/assets/images/connections/ga_icon.png'),
  calendly: require('@/assets/images/connections/calendly_icon.png'),
  sentry: require('@/assets/images/connections/sentry_icon.png'),
  vercel: require('@/assets/images/connections/vercel_icon.png'),
}

const FALLBACK_SYMBOL: Record<string, SymbolViewProps['name']> = {
  mcp: 'server.rack',
  webhook: 'arrow.down.left.arrow.up.right',
}

const STATUS: Record<ConnectionStatus, { label: string; tint: string }> = {
  ok: { label: 'Connected', tint: color.success },
  needs_reauth: { label: 'Needs reconnecting', tint: color.warning },
  needs_setup: { label: 'Needs setup', tint: color.warning },
  error: { label: 'Failing', tint: color.danger },
}

export default function ConnectionsScreen() {
  const { projectId } = useLocalSearchParams<{ projectId: string }>()
  const { connections } = useDashboard()
  const [refreshing, setRefreshing] = useState(false)

  const own = connections.connections.filter(c => c.projectId === projectId)
  const common = connections.connections.filter(c => c.projectId == null)
  const sections = [
    { key: 'project', title: 'This project', data: own },
    { key: 'common', title: 'Common', hint: 'Available to every project', data: common },
  ].filter(s => s.data.length > 0)

  const refresh = async () => {
    setRefreshing(true)
    await connections.loadConnections()
    setRefreshing(false)
  }

  const manage = () => WebBrowser.openBrowserAsync(`${WEB_URL}/hub/project/${projectId}/connections`)

  return (
    <SectionList
      contentInsetAdjustmentBehavior="automatic"
      sections={sections}
      keyExtractor={c => c.id}
      contentContainerStyle={styles.list}
      stickySectionHeadersEnabled={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
      renderSectionHeader={({ section }) => (
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>{section.title}</Text>
          {'hint' in section && <Text style={styles.sectionHint}>{section.hint}</Text>}
        </View>
      )}
      ItemSeparatorComponent={() => <View style={styles.separator} />}
      renderItem={({ item }) => <ConnectionRow connection={item} />}
      ListEmptyComponent={
        connections.loading ? undefined : (
          <Notice
            icon="link"
            title="Nothing connected yet"
            detail="Connect PostHog, Stripe or Google Analytics on databerry.app — they show up here."
            action={{ label: 'Open on the web', onPress: manage }}
          />
        )
      }
      ListFooterComponent={
        sections.length > 0 ? (
          <Pressable onPress={manage} style={({ pressed }) => [styles.manage, pressed && { opacity: 0.6 }]}>
            <Text style={styles.manageLabel}>Add or manage on databerry.app</Text>
            <SymbolView name="arrow.up.right" size={12} tintColor={color.muted} weight="semibold" />
          </Pressable>
        ) : undefined
      }
    />
  )
}

function ConnectionRow({ connection }: { connection: Connection }) {
  const logo = LOGOS[connection.type]
  const typeName = CONNECTION_DISPLAY_NAMES[connection.type] ?? connection.type
  const status = connection.status ? STATUS[connection.status] : null
  return (
    <View style={styles.row}>
      <View style={styles.logo}>
        {logo ? (
          <Image source={logo} style={{ width: 24, height: 24 }} contentFit="contain" />
        ) : (
          <SymbolView name={FALLBACK_SYMBOL[connection.type] ?? 'link'} size={18} tintColor={color.muted} />
        )}
      </View>
      <View style={styles.rowText}>
        <Text style={styles.name} numberOfLines={1}>
          {connection.name || typeName}
        </Text>
        <Text style={styles.meta} numberOfLines={1}>
          {connection.name && connection.name !== typeName ? typeName : 'Connection'}
        </Text>
      </View>
      {status && (
        <View style={styles.status}>
          <View style={[styles.statusDot, { backgroundColor: status.tint }]} />
          <Text style={[styles.statusLabel, connection.status !== 'ok' && { color: status.tint }]}>
            {status.label}
          </Text>
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: space.lg, paddingBottom: 120 },
  sectionHeader: { paddingTop: space.lg, paddingBottom: space.xs, gap: 2 },
  sectionTitle: { ...type.bodyStrong, color: color.foreground },
  sectionHint: { ...type.caption, color: color.muted },
  separator: { height: StyleSheet.hairlineWidth, backgroundColor: color.stroke, marginLeft: 40 + space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  logo: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderColor: color.stroke,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: { flex: 1, gap: 2 },
  name: { ...type.bodyStrong, color: color.foreground },
  meta: { ...type.caption, color: color.muted },
  status: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  statusLabel: { ...type.caption, color: color.muted },
  manage: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: space.xl,
    paddingVertical: space.md,
  },
  manageLabel: { ...type.caption, fontWeight: '500', color: color.muted },
})
