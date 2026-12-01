import { useState } from 'react'
import { ActionSheetIOS, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native'
import { router, Stack } from 'expo-router'
import { SymbolView } from 'expo-symbols'
import { useDashboard } from '@/contexts/DashboardContext'
import { useAuth } from '@/auth/AuthProvider'
import { IconButton, Notice, ProjectIcon, hostOf } from '@/ui/components'
import { color, space, type } from '@/ui/theme'

export default function ProjectsScreen() {
  const { projects, connections } = useDashboard()
  const { session, signOut } = useAuth()
  const [refreshing, setRefreshing] = useState(false)

  const refresh = async () => {
    setRefreshing(true)
    await Promise.all([projects.loadProjects(), connections.loadConnections()])
    setRefreshing(false)
  }

  const openAccount = () =>
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: session?.user.email ?? undefined,
        options: ['Sign out', 'Cancel'],
        destructiveButtonIndex: 0,
        cancelButtonIndex: 1,
      },
      index => {
        if (index === 0) void signOut()
      },
    )

  const items = projects.projects.filter(p => !p.id.startsWith('temp-'))

  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () => <IconButton name="person.crop.circle" label="Account" onPress={openAccount} />,
        }}
      />
      <FlatList
        contentInsetAdjustmentBehavior="automatic"
        data={items}
        keyExtractor={p => p.id}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={
          projects.loading ? undefined : (
            <Notice
              icon="square.stack.3d.up"
              title="No projects yet"
              detail="Create your first project on databerry.app — it shows up here right away."
            />
          )
        }
        renderItem={({ item }) => {
          const host = hostOf(item.websiteUrl)
          const linked = connections.connections.filter(c => c.projectId === item.id).length
          return (
            <Pressable
              onPress={() => router.push({ pathname: '/project/[projectId]', params: { projectId: item.id } })}
              style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
            >
              <ProjectIcon websiteUrl={item.websiteUrl} size={44} />
              <View style={styles.rowText}>
                <Text style={styles.name} numberOfLines={1}>
                  {item.name}
                </Text>
                <Text style={styles.meta} numberOfLines={1}>
                  {[host, linked ? `${linked} connection${linked === 1 ? '' : 's'}` : 'No connections']
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              </View>
              <SymbolView name="chevron.right" size={13} tintColor={color.subtle} weight="semibold" />
            </Pressable>
          )
        }}
      />
    </>
  )
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: space.lg, paddingBottom: space.xxl },
  separator: { height: StyleSheet.hairlineWidth, backgroundColor: color.stroke, marginLeft: 44 + space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  rowPressed: { opacity: 0.6 },
  rowText: { flex: 1, gap: 2 },
  name: { ...type.bodyStrong, fontSize: 16, color: color.foreground },
  meta: { ...type.caption, color: color.muted },
})
