'use client'

/**
 * A dialog a few steps deep. The path at the top shows where you are and
 * takes you back; before its first step it closes.
 */

import { Fragment, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { CaretLeft, CaretRight } from '@phosphor-icons/react'
import { IslandIconButton } from '@/app/hub/(components)/navigation/islands/Island'
import { PanelTextButton } from './PanelParts'

export interface PanelNav<Step> {
  go: (next: Step) => void
  /** To the step before this one; from the first one it closes. */
  back: () => void
}

export function PanelFrame<Step extends { id: string }>({
  pageName,
  first,
  titleOf,
  onClose,
  children,
}: {
  /** The page underneath: where the path starts. */
  pageName: string
  first: Step
  titleOf: (step: Step) => string
  onClose: () => void
  children: (step: Step, nav: PanelNav<Step>) => React.ReactNode
}) {
  const reduced = useReducedMotion()
  const [path, setPath] = useState<Step[]>([first])
  const [direction, setDirection] = useState(1)
  const step = path[path.length - 1]!

  const go = (next: Step) => {
    setDirection(1)
    setPath(p => [...p, next])
  }
  const backTo = (depth: number) => {
    if (depth < 0) return onClose()
    setDirection(-1)
    setPath(p => p.slice(0, depth + 1))
  }
  const back = () => backTo(path.length - 2)

  return (
    <>
      <div className="flex shrink-0 items-center gap-1.5 px-3 pt-3 pb-2 sm:px-4 sm:pt-4 sm:pb-3">
        <IslandIconButton onClick={back} aria-label="Back" >
          <CaretLeft size={16} weight="bold" aria-hidden />
        </IslandIconButton>
        <nav aria-label="You are here" className="min-w-0">
          <ol className="flex items-center gap-1 text-sm font-medium whitespace-nowrap">
            {[pageName, ...path.map(titleOf)].map((title, i) => {
              const last = i === path.length
              return (
                <Fragment key={i}>
                  {i > 0 && (
                    <li aria-hidden className="shrink-0 text-white/30">
                      <CaretRight size={11} weight="bold" />
                    </li>
                  )}
                  <li className="min-w-0">
                    {last ? (
                      <span aria-current="step" className="block truncate px-1.5 text-white">
                        {title}
                      </span>
                    ) : (
                      <PanelTextButton
                        onClick={() => backTo(i - 1)}
                        className="block max-w-full truncate px-1.5 py-1"
                      >
                        {title}
                      </PanelTextButton>
                    )}
                  </li>
                </Fragment>
              )
            })}
          </ol>
        </nav>
      </div>

      <motion.div
        key={path.length + step.id}
        initial={reduced || path.length + direction === 2 ? false : { opacity: 0, x: direction * 16 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
        className="flex min-h-0 flex-col"
      >
        {children(step, { go, back })}
      </motion.div>
    </>
  )
}
