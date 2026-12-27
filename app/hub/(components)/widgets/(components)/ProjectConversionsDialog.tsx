'use client'

import { useEffect, useState } from 'react'
import { CaretDown, Check, X as XIcon } from '@phosphor-icons/react'
import { toast } from 'sonner'
import { useQueryClient } from '@tanstack/react-query'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/Dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useDashboard } from '@/contexts/DashboardContext'
import { ConnectionIcon } from '@/app/hub/(components)/connections/(components)/ConnectionIcon'
import { CONNECTION_DISPLAY_NAMES } from '@/constants/connectionLabels'
import { PROJECT_OVERVIEW, PROJECT_SETTINGS, type ProjectSettings } from '@/lib/api'
import { projectSettingsKeys, useProjectSettings } from '@/lib/queries/projectSettings'
import { SkeletonBlock } from './WidgetSkeleton'
import { cn } from '@/lib/utils'
import { Pressable, pressable } from '@/components/ui/Pressable'

const CONVERSION_TYPES = ['posthog', 'google_analytics'] as const

interface ProjectConversionsDialogProps {
  projectId: string
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The sign-up event (or its connection) changed. */
  onSaved?: () => void
}

export function ProjectConversionsDialog({
  projectId,
  open,
  onOpenChange,
  onSaved,
}: ProjectConversionsDialogProps) {
  const { connections } = useDashboard()
  const queryClient = useQueryClient()
  // Shared with the rest of the project, so it's usually there before the dialog opens.
  const { data: settings, isPending: settingsLoading, isError: settingsFailed } =
    useProjectSettings(projectId)
  const [events, setEvents] = useState<{ name: string }[] | null>(null)
  const [eventsLoading, setEventsLoading] = useState(false)
  const [saving, setSaving] = useState(false)

  const eligible = connections.connections.filter(c =>
    CONVERSION_TYPES.includes(c.type as (typeof CONVERSION_TYPES)[number]),
  )

  const connectionId = settings?.conversionConnectionId ?? null
  const eventName = settings?.conversionEvent ?? null
  const selectedConnection = eligible.find(c => c.id === connectionId) ?? null

  // Load events for the chosen connection
  useEffect(() => {
    if (!open || !connectionId) {
      setEvents(null)
      return
    }
    let cancelled = false
    setEventsLoading(true)
    PROJECT_OVERVIEW.getConversionEvents(connectionId)
      .then(res => {
        if (!cancelled) setEvents(res.events)
      })
      .catch(() => {
        if (!cancelled) {
          setEvents([])
          toast.error('Failed to load events for this connection')
        }
      })
      .finally(() => {
        if (!cancelled) setEventsLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [open, connectionId])

  /** Everything on screen that counts sign-ups reads again: settings, numbers, graphs, journey. */
  const refreshProject = (saved: ProjectSettings) => {
    queryClient.setQueryData(projectSettingsKeys.project(projectId), saved)
    void queryClient.invalidateQueries({
      predicate: q => q.queryKey[0] === 'view-data' && JSON.stringify(q.queryKey).includes(projectId),
    })
    onSaved?.()
  }

  const saveConnection = async (id: string | null) => {
    setSaving(true)
    try {
      const saved = await PROJECT_SETTINGS.update(projectId, {
        conversionConnectionId: id,
        conversionEvent: null,
      })
      refreshProject(saved)
    } catch {
      toast.error('Failed to save')
    } finally {
      setSaving(false)
    }
  }

  const saveEvent = async (name: string | null) => {
    setSaving(true)
    try {
      const saved = await PROJECT_SETTINGS.update(projectId, { conversionEvent: name })
      refreshProject(saved)
      if (name) {
        toast.success('Sign-up event saved')
        // Picking the event is the whole job: nothing left to do here.
        onOpenChange(false)
      }
    } catch {
      toast.error('Failed to save')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Conversions</DialogTitle>
          <DialogDescription>
            Pick the connection and event that represent a conversion for this project. Used by the
            conversion-rate overlay on the overview chart.
          </DialogDescription>
        </DialogHeader>

        {settingsLoading ? (
          <div className="space-y-4 pt-2" aria-busy="true" aria-label="Loading conversion settings">
            {['Connection', 'Event'].map(label => (
              <div key={label}>
                <p className="mb-1.5 text-xs text-subtle">{label}</p>
                <SkeletonBlock className="h-[42px] w-full" />
              </div>
            ))}
          </div>
        ) : settingsFailed ? (
          <p className="pt-2 text-[13px] text-muted-foreground">
            Couldn&apos;t load this project&apos;s settings. Close this and try again.
          </p>
        ) : (
        <div className="space-y-4 pt-2">
          {/* Connection */}
          <div>
            <p className="text-xs text-subtle mb-1.5">Connection</p>
            <DropdownMenu>
              <PickerTrigger
                disabled={saving}
                onClear={connectionId ? () => void saveConnection(null) : undefined}
              >
                {selectedConnection ? (
                  <ConnectionIcon
                    type={selectedConnection.type}
                    size={16}
                    className="shrink-0 text-muted-foreground"
                  />
                ) : null}
                <span className="flex-1 truncate">
                  {selectedConnection ? selectedConnection.name : 'Choose a connection…'}
                </span>
              </PickerTrigger>
              <DropdownMenuContent align="start" className="min-w-[260px]">
                {eligible.length === 0 ? (
                  <DropdownMenuItem disabled className="text-xs text-subtle">
                    No PostHog or Google Analytics connections yet.
                  </DropdownMenuItem>
                ) : (
                  eligible.map(c => (
                    <DropdownMenuItem
                      key={c.id}
                      onClick={() => saveConnection(c.id)}
                      className="gap-2 text-sm"
                    >
                      <span className="w-4 shrink-0">
                        {connectionId === c.id && <Check size={12} weight="bold" />}
                      </span>
                      <ConnectionIcon type={c.type} size={14} className="shrink-0 text-muted-foreground" />
                      <span className="flex-1 truncate">{c.name}</span>
                      <span className="text-[10px] text-subtle shrink-0">
                        {CONNECTION_DISPLAY_NAMES[c.type] ?? c.type}
                      </span>
                    </DropdownMenuItem>
                  ))
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* Event */}
          {connectionId && (
            <div>
              <p className="text-xs text-subtle mb-1.5">Event</p>
              <DropdownMenu>
                <PickerTrigger
                  disabled={saving}
                  onClear={eventName ? () => void saveEvent(null) : undefined}
                >
                  {/* The saved event is known before the list of events arrives. */}
                  <span className="flex-1 truncate">
                    {eventName ?? (eventsLoading ? 'Loading events…' : 'Choose an event…')}
                  </span>
                </PickerTrigger>
                <DropdownMenuContent
                  align="start"
                  className="min-w-[260px] max-h-72 overflow-y-auto"
                >
                  {events === null || eventsLoading ? (
                    <div className="space-y-1.5 p-1.5" aria-busy="true" aria-label="Loading events">
                      {[0, 1, 2, 3].map(i => (
                        <SkeletonBlock key={i} className="h-7 w-full" />
                      ))}
                    </div>
                  ) : events.length === 0 ? (
                    <DropdownMenuItem disabled className="text-xs text-subtle">
                      No events found for this connection.
                    </DropdownMenuItem>
                  ) : (
                    events.map(e => (
                      <DropdownMenuItem
                        key={e.name}
                        onClick={() => saveEvent(e.name)}
                        className="gap-2 text-sm"
                      >
                        <span className="w-4 shrink-0">
                          {eventName === e.name && <Check size={12} weight="bold" />}
                        </span>
                        <span className="flex-1 truncate">{e.name}</span>
                      </DropdownMenuItem>
                    ))
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          )}
        </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

/**
 * A picker's trigger, with an × beside it that clears the choice. The × sits
 * over the trigger's right side but outside it: a button can't hold a button.
 */
function PickerTrigger({
  disabled,
  onClear,
  children,
}: {
  disabled: boolean
  onClear?: () => void
  children: React.ReactNode
}) {
  return (
    <div className="relative">
      <DropdownMenuTrigger
        disabled={disabled}
        className={cn(
          pressable('none'),
          'flex w-full items-center gap-2 rounded-lg border border-stroke bg-white px-3 py-2.5 text-left text-[13px] font-medium text-foreground hover:bg-surface',
          onClear && 'pr-12',
        )}
      >
        {children}
        <CaretDown size={10} weight="bold" className="ml-auto shrink-0 text-muted-foreground" />
      </DropdownMenuTrigger>
      {onClear && (
        <Pressable
          onClick={onClear}
          disabled={disabled}
          className="absolute top-1/2 right-7 -translate-y-1/2 rounded-sm p-0.5 text-subtle hover:text-foreground"
          aria-label="Clear"
        >
          <XIcon size={12} weight="bold" />
        </Pressable>
      )}
    </div>
  )
}
