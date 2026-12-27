'use client'

import { useMemo } from 'react'
import { useDashboard } from '@/contexts/DashboardContext'
import type { Connection, ConnectionType } from '@/types/connection'

export interface ProjectConnections {
  connections: Connection[]
  /** This project's own connection of a type, else one shared by all projects. */
  find: (type: ConnectionType) => Connection | undefined
  loading: boolean
}

/** What a project can read from: its own connections and the shared ones. */
export function useProjectConnections(projectId: string | null): ProjectConnections {
  const { connections: ctx } = useDashboard()
  const { connections: all, loading } = ctx

  return useMemo(() => {
    const connections = projectId
      ? all.filter(c => c.projectId === projectId || !c.projectId)
      : all
    const find = (type: ConnectionType) => {
      const ofType = connections.filter(
        c => c.type === type || (type === 'stripe_manual' && c.type === 'stripe'),
      )
      return ofType.find(c => c.projectId) ?? ofType[0]
    }
    return { connections, find, loading }
  }, [all, projectId, loading])
}
