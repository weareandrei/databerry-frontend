import { useMemo } from 'react'
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import { toast } from 'sonner-native'
import { usePeopleList, useSyncPeople } from '@/lib/queries/people'
import { formatRelativeAgo } from '@/lib/formatRelative'
import { Notice } from '@/ui/components'
import { PersonAvatar, countryFlag } from '@/project/PersonAvatar'
import { useHasPeopleSource } from '@/project/useHasPeopleSource'
import { color, space, type } from '@/ui/theme'

export default function PeopleScreen() {
  const { projectId } = useLocalSearchParams<{ projectId: string }>()
  const list = usePeopleList(projectId)
  const sync = useSyncPeople(projectId)
  const hasSource = useHasPeopleSource(projectId)

  const people = useMemo(() => list.data?.people ?? [], [list.data])
  const syncing = sync.isPending || list.isResyncing

  const runSync = () => {
    sync.mutateAsync().catch(err => toast.error(err instanceof Error ? err.message : 'Sync failed'))
  }

  if (list.isPending) {
    return (
      <View style={styles.center}>
        <ActivityIndicator />
      </View>
    )
  }

  return (
    <FlatList
      contentInsetAdjustmentBehavior="automatic"
      data={people}
      keyExtractor={p => p.id}
      contentContainerStyle={styles.list}
      refreshControl={
        <RefreshControl refreshing={syncing} onRefresh={hasSource ? runSync : () => void list.refetch()} />
      }
      ListHeaderComponent={
        people.length > 0 ? (
          <Text style={styles.header}>
            {people.length.toLocaleString()} {people.length === 1 ? 'person' : 'people'}
            {list.data?.lastSyncedAt ? ` · synced ${formatRelativeAgo(list.data.lastSyncedAt)}` : ''}
          </Text>
        ) : undefined
      }
      ItemSeparatorComponent={() => <View style={styles.separator} />}
      ListEmptyComponent={
        list.error ? (
          <Notice
            tone="problem"
            icon="exclamationmark.triangle"
            title="Couldn’t load people"
            detail={list.error.message}
            action={{ label: 'Try again', onPress: () => list.refetch() }}
          />
        ) : hasSource ? (
          <Notice
            icon="person.2"
            title="No people yet"
            detail="Sync to pull visitors and customers from this project’s connections."
            action={{ label: syncing ? 'Syncing…' : 'Sync people', onPress: runSync, busy: syncing }}
          />
        ) : (
          <Notice
            icon="link"
            title="No people sources linked"
            detail="Link PostHog or Stripe to this project to see who visits and pays."
            action={{
              label: 'Open connections',
              onPress: () => router.navigate(`/project/${projectId}/connections`),
            }}
          />
        )
      }
      renderItem={({ item }) => {
        const name = item.displayName || item.primaryEmail || 'Anonymous visitor'
        const meta = [
          item.displayName && item.primaryEmail ? item.primaryEmail : null,
          item.initialSource,
        ].filter(Boolean)
        return (
          <View style={styles.row}>
            <PersonAvatar seed={item.id} size={40} />
            <View style={styles.rowText}>
              <Text style={styles.name} numberOfLines={1}>
                {[countryFlag(item.country), name].filter(Boolean).join(' ')}
              </Text>
              {meta.length > 0 && (
                <Text style={styles.meta} numberOfLines={1}>
                  {meta.join(' · ')}
                </Text>
              )}
            </View>
            <Text style={styles.seen}>
              {item.lastSeenAt ? formatRelativeAgo(item.lastSeenAt) : '—'}
            </Text>
          </View>
        )
      }}
    />
  )
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  list: { paddingHorizontal: space.lg, paddingBottom: 120 },
  header: { ...type.caption, color: color.muted, paddingTop: space.md, paddingBottom: space.sm },
  separator: { height: StyleSheet.hairlineWidth, backgroundColor: color.stroke, marginLeft: 40 + space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  rowText: { flex: 1, gap: 2 },
  name: { ...type.bodyStrong, color: color.foreground },
  meta: { ...type.caption, color: color.muted },
  seen: { ...type.caption, color: color.subtle, fontVariant: ['tabular-nums'] },
})
