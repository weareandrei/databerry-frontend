'use client'

/** The bar at the top of the demo on a phone, like the dashboard's: the menu, where you are, the dates. */

import { ArrowLeft, CaretDown, List } from '@phosphor-icons/react'
import { ProjectIcon } from '@/app/hub/(components)/icons/ProjectIcon'
import { formatPeriod } from '@/utils/dateHelpers'
import { Button } from '@/components/ui/button'
import { useDemoContext } from './context/DemoContext'

type Variant =
  | { variant: 'home' }
  | {
      variant: 'project'
      projectName: string
      projectWebsiteUrl?: string | null
      projectLogoSrc?: string | null
    }
  | {
      variant: 'page'
      title: string
      rightSlot?: React.ReactNode
      onBack?: () => void
    }

export function DemoMobileTopBar(props: Variant) {
  const { globalDate, openPanel } = useDemoContext()

  const showDateButton = props.variant === 'home' || props.variant === 'project'
  const backHandler = props.variant === 'page' ? props.onBack : undefined
  const showsBurger = !backHandler

  return (
    <header className="lg:hidden fixed top-0 left-0 right-0 z-30 flex h-[60px] shrink-0 items-center gap-2 border-b border-stroke bg-white px-3">
      {showsBurger ? (
        <Button
          variant="outline"
          size="icon-lg"
          pill
          onClick={() => openPanel({ kind: 'menu' })}
          aria-label="Open menu"
        >
          <List size={16} weight="bold" />
        </Button>
      ) : (
        <Button variant="outline" size="icon-lg" pill onClick={backHandler} aria-label="Back">
          <ArrowLeft size={16} weight="bold" />
        </Button>
      )}

      {props.variant === 'project' && (
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <ProjectIcon
            websiteUrl={props.projectWebsiteUrl}
            logoSrc={props.projectLogoSrc}
            size={20}
            pill={false}
          />
          <span className="truncate text-sm font-semibold text-foreground">
            {props.projectName}
          </span>
        </div>
      )}

      {props.variant === 'page' && (
        <span className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">
          {props.title}
        </span>
      )}

      {props.variant === 'home' && <div className="flex-1" />}

      {showDateButton ? (
        <Button
          variant="outline"
          size="lg"
          pill
          onClick={() => openPanel({ kind: 'dates' })}
          aria-label="Change dates"
          className="text-[13px] tabular-nums"
        >
          {formatPeriod(globalDate.period, { from: globalDate.from, to: globalDate.periodEnd })}
          <CaretDown size={10} weight="bold" className="text-subtle" aria-hidden />
        </Button>
      ) : (
        props.variant === 'page' && props.rightSlot
      )}
    </header>
  )
}
