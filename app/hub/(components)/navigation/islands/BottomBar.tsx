'use client'

/**
 * Contents of the floating bottom bar (`MorphIsland` draws it): project,
 * dates, the page's main action and the ⋮ menu. It only holds what the
 * current page needs, and hugs it.
 */

import { Fragment } from 'react'
import {
  CalendarBlank,
  CaretLeft,
  CaretRight,
  CaretUpDown,
  Check,
  DotsThreeVertical,
  Plus,
  SquaresFour,
  type Icon,
} from '@phosphor-icons/react'
import { motion, useReducedMotion } from 'framer-motion'
import { ProjectIcon } from '@/app/hub/(components)/icons/ProjectIcon'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Pressable, pressable } from '@/components/ui/Pressable'
import { PERIOD_OPTIONS } from '@/components/BucketSizeControls'
import type { DatePeriod } from '@/types/dates'
import { formatPeriod } from '@/utils/dateHelpers'
import {
  ISLAND_FOCUS,
  ISLAND_ICON_BUTTON,
  ISLAND_MENU,
  ISLAND_SPRING,
  IslandDivider,
  IslandIconButton,
  IslandReveal,
} from './Island'

export interface BottomBarProject {
  id: string
  label: string
  websiteUrl: string | null
  logoSrc?: string
}

export interface BottomBarDates {
  period: DatePeriod
  /** The period's first and last day. */
  from: string
  periodEnd: string
  /** Nothing later to show. */
  atEnd: boolean
  onShift: (direction: 1 | -1) => void
  onPeriod: (period: DatePeriod) => void
}

export interface BottomBarAction {
  id: string
  label: string
  run: () => void
}

export interface BottomBarMenuItem {
  label: string
  icon: Icon
  run: () => void
  destructive?: boolean
}

interface BottomBarProps {
  projects: ProjectPickerProps
  dates: BottomBarDates
  showDates: boolean
  /** Every action the bar can hold; only `activeActionId` is shown. */
  actions: readonly BottomBarAction[]
  activeActionId: string | null
  /** The ⋮ menu, in groups with a line between them. */
  menu: readonly (readonly BottomBarMenuItem[])[]
}

export function BottomBar({
  projects,
  dates,
  showDates,
  actions,
  activeActionId,
  menu,
}: BottomBarProps) {
  return (
    <div className="flex w-max items-center p-1.5">
      <ProjectPicker {...projects} />

      <IslandReveal open={showDates}>
        <IslandDivider />
        <DatePart {...dates} />
      </IslandReveal>

      {actions.map(action => (
        <IslandReveal key={action.id} open={action.id === activeActionId} className="pl-2">
          {/* As tall as everything else in the island. */}
          <Button
            pill
            onClick={action.run}
            className={cn('h-10 pr-4 pl-3.5 font-semibold @max-[830px]:px-[13px]', ISLAND_FOCUS)}
          >
            <Plus size={14} weight="bold" aria-hidden className="size-3.5" />
            {/* In a narrow frame the open bar only fits with the icon alone. */}
            <span className="@max-[830px]:sr-only">{action.label}</span>
          </Button>
        </IslandReveal>
      ))}

      <MoreMenu groups={menu} />
    </div>
  )
}

// ── Project ─────────────────────────────────────────────────────────────

interface ProjectPickerProps {
  projects: readonly BottomBarProject[]
  activeId: string | null
  onSelect: (projectId: string) => void
  onAll: () => void
  onNew: () => void
}

function ProjectPicker({ projects, activeId, onSelect, onAll, onNew }: ProjectPickerProps) {
  const active = projects.find(p => p.id === activeId) ?? null

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        data-demo-select-project
        className={cn(
          // The menu renders its own button.
          pressable('subtle'),
          'flex h-10 items-center gap-2.5 rounded-full pr-3 text-sm font-semibold text-white',
          'hover:bg-white/10 data-popup-open:bg-white/10',
          ISLAND_FOCUS,
        )}
      >
        <span
          className={cn(
            'flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full',
            active ? 'bg-white' : 'bg-white/10',
          )}
        >
          {active ? (
            <ProjectIcon
              websiteUrl={active.websiteUrl}
              logoSrc={active.logoSrc}
              size={24}
              pill={false}
            />
          ) : (
            <SquaresFour size={18} aria-hidden />
          )}
        </span>
        <span className="max-w-40 truncate">
          {active ? active.label : 'Select project'}
        </span>
        <CaretUpDown size={13} className="shrink-0 text-white/55" aria-hidden />
      </DropdownMenuTrigger>

      <DropdownMenuContent side="top" align="start" sideOffset={14} className={cn(ISLAND_MENU, 'w-60')}>
        {active && (
          <>
            <DropdownMenuItem onClick={onAll} className="cursor-pointer gap-2.5 py-2">
              <SquaresFour size={18} aria-hidden className="mx-[5px]" />
              All projects
            </DropdownMenuItem>
            <DropdownMenuSeparator />
          </>
        )}
        {projects.map(project => (
          <DropdownMenuItem
            key={project.id}
            onClick={() => onSelect(project.id)}
            className="cursor-pointer gap-2.5 py-2"
          >
            {/* Logos are drawn for light backgrounds. */}
            <span className="flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white">
              <ProjectIcon
                websiteUrl={project.websiteUrl}
                logoSrc={project.logoSrc}
                size={18}
                pill={false}
              />
            </span>
            <span className="min-w-0 flex-1 truncate font-medium">{project.label}</span>
            {project.id === active?.id && <Check size={14} weight="bold" aria-label="Open now" />}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={onNew}
          className="cursor-pointer gap-2.5 py-2"
        >
          <Plus size={18} aria-hidden className="mx-[5px]" />
          New project
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

// ── Dates ───────────────────────────────────────────────────────────────

const PERIOD_WIDTH_PX = 56

function DatePart({ period, from, periodEnd, atEnd, onShift, onPeriod }: BottomBarDates) {
  const reduced = useReducedMotion()
  const periodIndex = PERIOD_OPTIONS.findIndex(s => s.value === period)

  return (
    <div className="flex items-center">
      <IslandIconButton aria-label="Earlier" onClick={() => onShift(-1)}>
        <CaretLeft size={14} weight="bold" aria-hidden />
      </IslandIconButton>
      <span
        aria-live="polite"
        className="flex items-center gap-2 px-1 text-sm font-medium whitespace-nowrap text-white tabular-nums"
      >
        <CalendarBlank size={16} className="shrink-0 text-white/55" aria-hidden />
        {formatPeriod(period, { from, to: periodEnd })}
      </span>
      <IslandIconButton aria-label="Later" disabled={atEnd} onClick={() => onShift(1)}>
        <CaretRight size={14} weight="bold" aria-hidden />
      </IslandIconButton>

      <div
        role="radiogroup"
        aria-label="Period"
        className="relative ml-1 flex h-10 items-center rounded-full bg-white/8 p-1"
      >
        <motion.span
          aria-hidden
          initial={false}
          animate={{ x: periodIndex * PERIOD_WIDTH_PX }}
          transition={reduced ? { duration: 0 } : ISLAND_SPRING}
          style={{ width: PERIOD_WIDTH_PX }}
          className="absolute inset-y-1 left-1 rounded-full bg-white/18"
        />
        {PERIOD_OPTIONS.map(s => {
          const active = s.value === period
          return (
            // The highlight slides under it, so it doesn't shrink when pressed.
            <Pressable
              key={s.value}
              press="none"
              role="radio"
              aria-checked={active}
              onClick={() => onPeriod(s.value)}
              style={{ width: PERIOD_WIDTH_PX }}
              className={cn(
                'relative h-full rounded-full text-[13px] font-medium',
                active ? 'text-white' : 'text-white/65 hover:text-white',
                ISLAND_FOCUS,
              )}
            >
              {s.label}
            </Pressable>
          )
        })}
      </div>
    </div>
  )
}

// ── More ────────────────────────────────────────────────────────────────

function MoreMenu({ groups }: { groups: readonly (readonly BottomBarMenuItem[])[] }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="More"
        className={cn(ISLAND_ICON_BUTTON, 'ml-1 data-popup-open:bg-white/10 data-popup-open:text-white')}
      >
        <DotsThreeVertical size={18} weight="bold" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="end" sideOffset={14} className={cn(ISLAND_MENU, 'w-52')}>
        {groups
          .filter(group => group.length > 0)
          .map((group, i) => (
            <Fragment key={group[0]!.label}>
              {i > 0 && <DropdownMenuSeparator />}
              {group.map(({ label, icon: ItemIcon, run, destructive }) => (
                <DropdownMenuItem
                  key={label}
                  onClick={run}
                  className={cn(
                    'cursor-pointer gap-2.5 py-2',
                    destructive && 'text-destructive focus:text-destructive',
                  )}
                >
                  <ItemIcon size={16} aria-hidden />
                  {label}
                </DropdownMenuItem>
              ))}
            </Fragment>
          ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
