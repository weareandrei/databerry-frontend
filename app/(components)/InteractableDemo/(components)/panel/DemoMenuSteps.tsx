'use client'

/** The demo's phone menu and dates, in the panel: the app's own, with the demo's pages. */

import { CardsThree, ChatsTeardrop, CreditCard, Gear, House, Plus, SignOut, SquaresFour } from '@phosphor-icons/react'
import { PROJECT_NAV } from '@/app/hub/(components)/navigation/projectNav'
import { DatesPicker } from '@/app/hub/(components)/panel/DatesStep'
import { MenuCheck, MenuList, MenuProjectLogo, MenuRow } from '@/app/hub/(components)/panel/MenuParts'
import { PANEL_SCROLL, PanelNote, PanelRowCaret } from '@/app/hub/(components)/panel/PanelParts'
import { cn } from '@/lib/utils'
import { TODAY_ISO } from '../context/demoDate'
import { useDemoContext } from '../context/DemoContext'
import type { DemoPage } from '../context/demoContextTypes'
import { demoProjectLabel } from '../demoProjectUtils'

const UNSUPPORTED = "This feature isn't available in the demo."

export function DemoDates() {
  const { globalDate, shiftGlobalPeriod, setGlobalPeriod, closePanel } = useDemoContext()
  return (
    <DatesPicker
      dates={{
        period: globalDate.period,
        from: globalDate.from,
        periodEnd: globalDate.periodEnd,
        atEnd: globalDate.periodEnd >= TODAY_ISO,
        onShift: shiftGlobalPeriod,
        onPeriod: setGlobalPeriod,
      }}
      onDone={closePanel}
    />
  )
}

export function DemoMenu({ onProjects }: { onProjects: () => void }) {
  const { projects, currentProjectId, pageOpen, goToPage, showNotice, closePanel } = useDemoContext()
  const project = projects.find(p => p.id === currentProjectId) ?? null
  const unsupported = () => {
    closePanel()
    showNotice(UNSUPPORTED)
  }
  const pageRow = (page: DemoPage, label: string, Icon: typeof House, projectId: string | null) => (
    <MenuRow
      key={page}
      icon={<Icon size={18} weight={pageOpen === page ? 'fill' : 'regular'} aria-hidden />}
      label={label}
      current={pageOpen === page}
      // Changing page closes the panel.
      onClick={() => goToPage(page, projectId)}
    />
  )

  return (
    <div className={cn(PANEL_SCROLL, 'flex flex-col gap-4 pt-2')}>
      <MenuList label="Project">
        <MenuRow
          icon={
            project ? (
              <MenuProjectLogo websiteUrl={project.websiteUrl} logoSrc={project.logoSrc} />
            ) : (
              <SquaresFour size={18} aria-hidden />
            )
          }
          label={project ? demoProjectLabel(project) : 'Pick a project'}
          onClick={onProjects}
          trailing={<PanelRowCaret />}
        />
      </MenuList>

      <MenuList label="Pages">
        {pageRow('home', project ? 'All projects' : 'Home', House, null)}
        {project
          ? PROJECT_NAV.map(({ id, label, icon }) => pageRow(id, label, icon, project.id))
          : pageRow('agent', 'Ask agent', ChatsTeardrop, null)}
        {/* Connections open over the page, in the panel. */}
        {pageRow('connections', 'Connections', CardsThree, currentProjectId)}
      </MenuList>

      <MenuList label="Account">
        <MenuRow icon={<Gear size={18} aria-hidden />} label="Settings" onClick={unsupported} />
        <MenuRow icon={<CreditCard size={18} aria-hidden />} label="Subscription" onClick={unsupported} />
        <MenuRow icon={<SignOut size={18} aria-hidden />} label="Sign out" onClick={unsupported} />
      </MenuList>
    </div>
  )
}

export function DemoProjects() {
  const { projects, currentProjectId, goToPage, showNotice, closePanel } = useDemoContext()
  return (
    <div className={cn(PANEL_SCROLL, 'flex flex-col gap-4 pt-2')}>
      {projects.length === 0 ? (
        <PanelNote>No projects yet.</PanelNote>
      ) : (
        <MenuList label="Projects">
          {projects.map(p => (
            <MenuRow
              key={p.id}
              icon={<MenuProjectLogo websiteUrl={p.websiteUrl} logoSrc={p.logoSrc} />}
              label={demoProjectLabel(p)}
              current={p.id === currentProjectId}
              trailing={p.id === currentProjectId && <MenuCheck />}
              onClick={() => goToPage('overview', p.id)}
            />
          ))}
        </MenuList>
      )}
      <MenuList>
        <MenuRow
          icon={<Plus size={18} weight="bold" aria-hidden />}
          label="New project"
          onClick={() => {
            closePanel()
            showNotice(UNSUPPORTED)
          }}
        />
      </MenuList>
    </div>
  )
}
