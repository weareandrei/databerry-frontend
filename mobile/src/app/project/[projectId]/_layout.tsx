/**
 * A project: its sections live in the native bottom tab bar.
 */
import { Stack, useLocalSearchParams } from 'expo-router'
import { NativeTabs } from 'expo-router/native-tabs'
import { useDashboard } from '@/contexts/DashboardContext'
import { color } from '@/ui/theme'

export default function ProjectLayout() {
  const { projectId } = useLocalSearchParams<{ projectId: string }>()
  const { projects } = useDashboard()
  const project = projects.projects.find(p => p.id === projectId)

  return (
    <>
      <Stack.Screen options={{ title: project?.name ?? '' }} />
      <NativeTabs tintColor={color.primary} minimizeBehavior="onScrollDown">
        <NativeTabs.Trigger name="index">
          <NativeTabs.Trigger.Label>Overview</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf={{ default: 'chart.bar', selected: 'chart.bar.fill' }} />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="people">
          <NativeTabs.Trigger.Label>People</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf={{ default: 'person.2', selected: 'person.2.fill' }} />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="timeline">
          <NativeTabs.Trigger.Label>Timeline</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf={{ default: 'clock', selected: 'clock.fill' }} />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="connections">
          <NativeTabs.Trigger.Label>Connections</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf={{ default: 'link', selected: 'link' }} />
        </NativeTabs.Trigger>
      </NativeTabs>
    </>
  )
}
