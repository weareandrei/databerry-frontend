/**
 * Everything that happened in the project, newest first — the same data as
 * the web timeline (`useActivityTimeline`), laid out as a feed for a phone.
 */
import { useMemo, useState } from 'react'
import { ActivityIndicator, Pressable, ScrollView, SectionList, StyleSheet, Text, View } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { useSelector } from 'react-redux'
import { toast } from 'sonner-native'
import type { RootState } from '@/store'
import type { PersonRow } from '@/lib/api'
import { useActivityTimeline, useSyncPeople } from '@/lib/queries/people'
import { countByCategory, rangeInstants } from '@/app/hub/project/(components)/activity-timeline/activityLayout'
import {
  CATEGORY_STYLE,
  DRAWN_CATEGORIES,
  formatAmount,
  formatSpan,
  formatTime,
  personLabel,
  type DrawnCategory,
} from '@/app/hub/project/(components)/activity-timeline/activityStyle'
import { Notice, PeriodBar } from '@/ui/components'
import { buildFeed, type FeedItem } from '@/project/buildFeed'
import { useHasPeopleSource } from '@/project/useHasPeopleSource'
import { color, radius, space, type } from '@/ui/theme'

const DOT: Record<DrawnCategory, string> = {
  visit: '#0EA5E9',
  signup: '#8B5CF6',
  customer: color.primary,
  payment: '#10B981',
  payment_failed: '#EF4444',
  event: '#A1A1AA',
}

export default function TimelineScreen() {
  const { projectId } = useLocalSearchParams<{ projectId: string }>()
  const dateFrom = useSelector((s: RootState) => s.ui.globalDateFrom)
  const dateTo = useSelector((s: RootState) => s.ui.globalDateTo)
  const { from, to } = useMemo(() => rangeInstants(dateFrom, dateTo), [dateFrom, dateTo])

  const { data, isPending, error, refetch, isRefetching } = useActivityTimeline(projectId, from, to)
  const sync = useSyncPeople(projectId)
  const hasSource = useHasPeopleSource(projectId)
  const [hidden, setHidden] = useState<Set<DrawnCategory>>(new Set())

  const counts = useMemo(() => countByCategory(data?.events ?? []), [data])
  const peopleById = useMemo(() => new Map((data?.people ?? []).map(p => [p.id, p] as const)), [data])
  const sections = useMemo(() => buildFeed(data?.events ?? [], hidden), [data, hidden])
  const present = DRAWN_CATEGORIES.filter(c => (counts.get(c) ?? 0) > 0)

  const toggle = (c: DrawnCategory) =>
    setHidden(prev => {
      const next = new Set(prev)
      if (next.has(c)) next.delete(c)
      else next.add(c)
      return next
    })

  const runSync = () => {
    sync.mutateAsync().catch(err => toast.error(err instanceof Error ? err.message : 'Sync failed'))
  }

  const header = (
    <View style={styles.header}>
      <PeriodBar />
      {present.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {present.map(c => {
            const off = hidden.has(c)
            return (
              <Pressable
                key={c}
                onPress={() => toggle(c)}
                accessibilityState={{ selected: !off }}
                style={({ pressed }) => [styles.chip, off && styles.chipOff, pressed && { transform: [{ scale: 0.97 }] }]}
              >
                <View style={[styles.chipDot, { backgroundColor: DOT[c] }, off && { opacity: 0.3 }]} />
                <Text style={[styles.chipLabel, off && { color: color.subtle }]}>{CATEGORY_STYLE[c].label}</Text>
                <Text style={styles.chipCount}>{(counts.get(c) ?? 0).toLocaleString()}</Text>
              </Pressable>
            )
          })}
        </ScrollView>
      )}
      {data?.truncated && (
        <Text style={styles.truncated}>
          Showing the first {data.events.length.toLocaleString()} events — pick a shorter period to see everything.
        </Text>
      )}
    </View>
  )

  return (
    <SectionList
      contentInsetAdjustmentBehavior="automatic"
      sections={sections}
      keyExtractor={item => item.key}
      stickySectionHeadersEnabled
      contentContainerStyle={styles.list}
      onRefresh={hasSource ? runSync : () => void refetch()}
      refreshing={sync.isPending || isRefetching}
      ListHeaderComponent={header}
      renderSectionHeader={({ section }) => (
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>{section.title}</Text>
          <Text style={styles.sectionCount}>{section.data.length}</Text>
        </View>
      )}
      renderItem={({ item, index, section }) => (
        <FeedRow item={item} peopleById={peopleById} last={index === section.data.length - 1} />
      )}
      ListEmptyComponent={
        isPending ? (
          <ActivityIndicator style={{ marginTop: space.xxl }} />
        ) : error ? (
          <Notice tone="problem" icon="exclamationmark.triangle" title="Couldn’t load the timeline" detail={error.message} />
        ) : hasSource ? (
          <Notice
            icon="calendar"
            title="Nothing happened in this period"
            detail="Pick another period, or sync to pull the latest activity."
            action={{ label: sync.isPending ? 'Syncing…' : 'Sync now', onPress: runSync, busy: sync.isPending }}
          />
        ) : (
          <Notice
            icon="link"
            title="No people sources linked"
            detail="Link PostHog or Stripe to this project to see visits, sign-ups and payments here."
          />
        )
      }
    />
  )
}

function FeedRow({
  item,
  peopleById,
  last,
}: {
  item: FeedItem
  peopleById: Map<string, PersonRow>
  last: boolean
}) {
  const personId = item.kind === 'visits' ? item.personId : item.event.personId
  const person = personLabel(peopleById.get(personId))

  let title: string
  let detail: string | null
  let time: string
  if (item.kind === 'visits') {
    title = item.count === 1 ? 'Visited a page' : `Browsed ${item.count} pages`
    detail = item.paths.slice(0, 3).join('  ') + (item.paths.length > 3 ? `  +${item.paths.length - 3}` : '')
    time = formatSpan(item.from, item.to)
  } else {
    const amount = formatAmount(item.event)
    title = amount ? `${item.event.label} · ${amount}` : item.event.label
    detail = [item.event.path, item.event.detail].filter(Boolean).join(' · ') || null
    time = formatTime(item.t)
  }

  return (
    <View style={styles.row}>
      <View style={styles.rail}>
        <View style={[styles.dot, { backgroundColor: DOT[item.category] }]} />
        {!last && <View style={styles.line} />}
      </View>
      <View style={styles.rowBody}>
        <View style={styles.rowTop}>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          <Text style={styles.time}>{time}</Text>
        </View>
        {!!detail && (
          <Text style={[styles.detail, item.kind === 'visits' && styles.paths]} numberOfLines={1}>
            {detail}
          </Text>
        )}
        <Text style={styles.person} numberOfLines={1}>
          {person} · {item.kind === 'visits' ? item.source : item.event.source}
        </Text>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  list: { paddingBottom: 120 },
  header: { padding: space.lg, paddingBottom: space.sm, gap: space.md },
  chips: { gap: space.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 30,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.stroke,
    backgroundColor: color.background,
  },
  chipOff: { borderStyle: 'dashed' },
  chipDot: { width: 7, height: 7, borderRadius: 4 },
  chipLabel: { ...type.caption, fontWeight: '500', color: color.foreground },
  chipCount: { ...type.caption, color: color.subtle, fontVariant: ['tabular-nums'] },
  truncated: { ...type.caption, color: color.warning },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: space.sm,
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    paddingBottom: space.sm,
    backgroundColor: color.background,
  },
  sectionTitle: { ...type.bodyStrong, color: color.foreground },
  sectionCount: { ...type.caption, color: color.subtle, fontVariant: ['tabular-nums'] },
  row: { flexDirection: 'row', paddingHorizontal: space.lg, gap: space.md },
  rail: { width: 10, alignItems: 'center' },
  dot: { width: 9, height: 9, borderRadius: 5, marginTop: 6 },
  line: { flex: 1, width: StyleSheet.hairlineWidth * 2, backgroundColor: color.stroke, marginTop: 4 },
  rowBody: { flex: 1, paddingBottom: space.lg, gap: 2 },
  rowTop: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
  title: { ...type.bodyStrong, flex: 1, color: color.foreground },
  time: { ...type.caption, color: color.subtle, fontVariant: ['tabular-nums'] },
  detail: { ...type.caption, color: color.muted },
  paths: { fontFamily: 'Menlo', fontSize: 12 },
  person: { ...type.caption, color: color.muted },
})
