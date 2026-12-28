'use client'

import { usePathname } from 'next/navigation'
import { DataPausedNotice } from '@/app/hub/(components)/billing/DataPausedNotice'
import { ProjectScrollBody } from '@/app/hub/project/(components)/ProjectScrollBody'
import { cn } from '@/lib/utils'

/**
 * The white sheets every page's content sits on, over the grey page.
 * Most pages are one sheet; a page with clearly separate parts stacks
 * several (`split` + `PageSheet`).
 */
export const PAGE_SHEET = 'mx-auto w-full max-w-[1200px] rounded-[20px] bg-white lg:rounded-[28px]'

/** One part of a `split` page. */
export function PageSheet({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn(PAGE_SHEET, 'relative shrink-0 p-4 md:p-6 lg:p-8', className)}>{children}</div>
  )
}

/**
 * Scrolling page under the floating islands. The left margin and the
 * bottom space are what the resting islands cover, so nothing ends up
 * stuck behind them; the right margin matches the left.
 *
 * Every hub page shows `DataPausedNotice` first when the account's data
 * is paused: inside the page's sheet, or in a sheet of its own on a
 * `split` page. The landing's demo reuses this frame, so only `/hub`
 * routes get it.
 */
export function PageBody({
  title,
  action,
  top,
  split = false,
  children,
  onCreateView,
}: {
  /** For screen readers only: the menu already shows where you are. */
  title: string
  /** Sits above the content. */
  action?: React.ReactNode
  /** Sits on the grey page, above the sheet. */
  top?: React.ReactNode
  /** The children bring their own `PageSheet`s instead of sharing one. */
  split?: boolean
  children: React.ReactNode
  onCreateView?: () => void
}) {
  const inHub = usePathname()?.startsWith('/hub') ?? false
  return (
    <ProjectScrollBody
      onCreateView={onCreateView}
      className={cn(
        'relative dotted-backdrop p-2 md:p-3 lg:px-[88px] lg:py-4',
        split && 'gap-2 pb-24 md:gap-3 md:pb-24 lg:gap-4 lg:pb-28',
      )}
    >
      <h1 className="sr-only">{title}</h1>
      {top && <div className="mx-auto w-full max-w-[1200px] shrink-0">{top}</div>}
      {split ? (
        <>
          {inHub && <PausedSheet />}
          {children}
        </>
      ) : (
        <PageSheet className="flex grow flex-col gap-6 pb-24 md:pb-24 lg:pb-28">
          {inHub && <DataPausedNotice />}
          {action}
          {children}
        </PageSheet>
      )}
    </ProjectScrollBody>
  )
}

/** The paused notice in a sheet of its own, for `split` pages. Nothing when data is flowing. */
function PausedSheet() {
  return (
    <div className={cn(PAGE_SHEET, 'shrink-0 p-2 empty:hidden md:p-3')}>
      <DataPausedNotice />
    </div>
  )
}
