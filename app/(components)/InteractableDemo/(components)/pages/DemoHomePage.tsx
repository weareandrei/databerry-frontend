'use client'

/**
 * The totals, each project's graph, the views pinned from them, then
 * insights and first steps. The chat floats above the bottom bar (`InteractableDemo`).
 */

import { DemoMobileTopBar } from '../DemoMobileTopBar'
import { DemoTotals } from '../DemoTotals'
import { DemoHomeProjects } from './DemoHomeProjects'
import { DemoHomeSide } from './DemoHomeSide'
import { PageBody, PageSheet } from '@/app/hub/(components)/layout/PageBody'
import { DemoPinnedViews } from './DemoPinnedViews'

export function DemoHomePage() {
  return (
    <>
      <DemoMobileTopBar variant="home" />
      <PageBody title="Home" split>
        <PageSheet className="@container shrink-0">
          <DemoTotals />
        </PageSheet>
        {/* The chat, what's new, or what to do first: one centred block. */}
        <PageSheet className="@container shrink-0">
          <DemoHomeSide />
        </PageSheet>
        <DemoHomeProjects />
        <DemoPinnedViews />
      </PageBody>
    </>
  )
}
