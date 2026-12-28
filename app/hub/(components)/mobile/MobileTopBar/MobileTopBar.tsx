'use client'

/**
 * The bar at the top on a phone: the logo (back to all projects), the menu,
 * where you are, and the dates on pages that have them. On a computer the floating bar does this.
 */

import Image from 'next/image'
import { CaretDown, List } from '@phosphor-icons/react'
import { Button, ButtonLink } from '@/components/ui/button'
import { DATABERRY_LOGO_PATH } from '@/constants/brand'
import { ProjectIcon } from '@/app/hub/(components)/icons/ProjectIcon'
import { projectDisplayLabel } from '@/app/hub/project/(components)/projectViewUtils'
import { useGlobalDates } from '@/hooks/useGlobalDates'
import { useHubPanel } from '@/hooks/useHubPanel'
import { HUB_PAGE_NAMES, useHubRoute, type HubPage } from '@/hooks/useHubRoute'
import { useProject } from '@/hooks/useProject'
import { formatPeriod } from '@/utils/dateHelpers'

const PAGES_WITHOUT_DATES: ReadonlySet<HubPage> = new Set<HubPage>([
  'agent',
  'users',
  'connections',
  'settings',
])

export function MobileTopBar() {
  const { page, projectId } = useHubRoute()
  const project = useProject(projectId)
  const dates = useGlobalDates()
  const panel = useHubPanel()

  return (
    <header className="fixed top-0 right-0 left-0 z-30 flex h-[60px] items-center gap-2.5 border-b border-stroke bg-white px-3 lg:hidden">
      <ButtonLink href="/hub/home" variant="ghost" size="icon-lg" pill aria-label="All projects">
        <Image src={DATABERRY_LOGO_PATH} alt="" width={28} height={28} />
      </ButtonLink>
      <Button
        variant="outline"
        size="icon-lg"
        pill
        onClick={() => panel.open({ kind: 'menu' })}
        aria-label="Open menu"
      >
        <List size={16} weight="bold" />
      </Button>

      {project && <ProjectIcon websiteUrl={project.websiteUrl ?? null} size={20} pill={false} />}
      <p className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">
        {project ? projectDisplayLabel(project) : page === 'home' ? '' : HUB_PAGE_NAMES[page]}
      </p>

      {!PAGES_WITHOUT_DATES.has(page) && (
        <Button
          variant="outline"
          size="lg"
          pill
          onClick={() => panel.open({ kind: 'dates' })}
          aria-label="Change dates"
          className="tabular-nums"
        >
          {formatPeriod(dates.period, { from: dates.from, to: dates.periodEnd })}
          <CaretDown size={10} weight="bold" className="size-2.5 text-subtle" aria-hidden />
        </Button>
      )}
    </header>
  )
}
