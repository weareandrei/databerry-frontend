'use client'

import { useCallback } from 'react'
import type { ViewOption } from '@/constants/viewOptions'
import { useDemoContext, type DemoConnection } from '../context/DemoContext'
import { INITIAL_VIEWS } from '../context/demoSeedViews'
import {
  MOCK_CALENDLY_MEETINGS,
  MOCK_POSTHOG_EVENTS,
  MOCK_POSTHOG_FUNNEL,
  MOCK_STRIPE_CHARTS,
  MOCK_STRIPE_TOP_CUSTOMERS,
} from '../demoMocks'

/** Adds widgets with sample data to a project. */
export function useCreateDemoView(projectId: string) {
  const { createView } = useDemoContext()

  const add = useCallback(
    (conn: DemoConnection, option: ViewOption) => {
      const base = {
        name: option.name,
        projectId,
        folderId: null,
        connectionId: conn.id,
        connectionType: conn.type,
        pinned: false,
      }
      if (option.type === 'stripe_top_customers') {
        createView({ ...base, kind: 'customers', customers: MOCK_STRIPE_TOP_CUSTOMERS })
        return
      }
      if (option.type === 'calendly_meetings_list') {
        createView({ ...base, kind: 'meetings', meetings: MOCK_CALENDLY_MEETINGS })
        return
      }
      if (option.type === 'posthog_funnel') {
        createView({ ...base, kind: 'funnel', steps: MOCK_POSTHOG_FUNNEL })
        return
      }
      if (option.type === 'sentry_issues_list') {
        const errors = INITIAL_VIEWS.find(
          v => v.kind === 'sentry-issues' && v.projectId === projectId,
        )
        if (errors?.kind === 'sentry-issues') {
          const { mockIssues, period, sort } = errors
          createView({ ...base, kind: 'sentry-issues', mockIssues, period, sort })
          return
        }
      }
      const chart = MOCK_STRIPE_CHARTS[option.type === 'stripe_gross' ? 'stripe_gross_week' : option.type]
      if (conn.type === 'stripe_manual' && chart) {
        createView({
          ...base,
          kind: 'chart',
          mockValue: String(chart.chartTotal),
          chartTotal: chart.chartTotal,
          chartPoints: chart.chartPoints,
          viewType: option.type,
        })
        return
      }
      const sample: Record<string, string> = { stripe_manual: '192000', calendly: '2', sentry: '7' }
      createView({
        ...base,
        kind: 'value',
        mockValue: sample[conn.type] ?? '42',
        viewType: option.type,
      })
    },
    [createView, projectId],
  )

  const addEvents = useCallback(
    (conn: DemoConnection, names: readonly string[]) => {
      for (const name of names) {
        createView({
          kind: 'value',
          name,
          projectId,
          folderId: null,
          connectionId: conn.id,
          connectionType: 'posthog',
          pinned: false,
          mockValue: MOCK_POSTHOG_EVENTS.find(e => e.name === name)?.mockValue ?? '42',
        })
      }
    },
    [createView, projectId],
  )

  return { add, addEvents }
}
