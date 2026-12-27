'use client'

/**
 * A floating bar that can grow into a panel, and shrink back. It's one
 * surface all along: the bar's edges move out to hold the panel, the two
 * contents cross-fade inside it.
 *
 * Place it at the bottom centre of `frame`. A click outside or Escape closes.
 */

import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { cn } from '@/lib/utils'
import { ISLAND_SURFACE } from './Island'

export const MORPH_SPRING = { type: 'spring', duration: 0.5, bounce: 0.12 } as const

const BAR_HEIGHT_PX = 52
const PANEL_WIDTH_PX = 720
const PANEL_MAX_HEIGHT_PX = 640
/** Space kept between the panel and the edges of the frame. */
const SIDE_GAP_PX = 12
const TOP_GAP_PX = 110

function useSize(el: HTMLElement | null) {
  const [size, setSize] = useState({ width: 0, height: 0 })
  useEffect(() => {
    if (!el) return
    const read = () => setSize({ width: el.offsetWidth, height: el.offsetHeight })
    read()
    const observer = new ResizeObserver(read)
    observer.observe(el)
    return () => observer.disconnect()
  }, [el])
  return size
}

export function MorphIsland({
  frame,
  open,
  onClose,
  keepOpen = false,
  label,
  bar,
  children,
}: {
  /** What the panel has to fit in. */
  frame: HTMLElement | null
  open: boolean
  onClose: () => void
  /** Something in it isn't saved yet: a click outside or Escape does nothing. */
  keepOpen?: boolean
  /** Name of the panel, for screen readers. */
  label: string
  bar: React.ReactNode
  /** The panel. Use a `min-h-0 overflow-y-auto` part for what may scroll. */
  children: React.ReactNode
}) {
  const reduced = useReducedMotion()
  const [panel, setPanel] = useState<HTMLElement | null>(null)
  const { width: frameWidth, height: frameHeight } = useSize(frame)
  const { height: panelHeight } = useSize(panel)
  const width = Math.min(PANEL_WIDTH_PX, frameWidth - SIDE_GAP_PX * 2)
  const maxHeight = Math.min(PANEL_MAX_HEIGHT_PX, frameHeight - TOP_GAP_PX)

  // Focus goes into the panel, and back to where it was afterwards.
  const returnTo = useRef<HTMLElement | null>(null)
  useEffect(() => {
    if (!open || !panel) return
    returnTo.current = document.activeElement as HTMLElement | null
    panel.focus({ preventScroll: true })
    return () => returnTo.current?.focus({ preventScroll: true })
  }, [open, panel])

  const instant = { duration: 0 }

  return (
    <>
      {/* Always there, so it stops catching clicks the moment the panel closes, not once it has faded. */}
      <motion.div
        aria-hidden
        onClick={keepOpen ? undefined : onClose}
        initial={false}
        animate={{ opacity: open ? 1 : 0 }}
        transition={reduced ? instant : { duration: 0.2, ease: 'easeOut' }}
        className={cn('absolute inset-0 z-40 bg-foreground/15', !open && 'pointer-events-none')}
      />

      <div className="@container pointer-events-none absolute inset-x-0 bottom-[84px] z-50 flex justify-center lg:bottom-5">
        <motion.div
          initial={false}
          animate={{
            width: open ? width : 'auto',
            height: open ? Math.max(BAR_HEIGHT_PX, panelHeight) : BAR_HEIGHT_PX,
          }}
          transition={reduced ? instant : MORPH_SPRING}
          className={cn(
            ISLAND_SURFACE,
            'pointer-events-auto relative flex items-end justify-center overflow-hidden rounded-[28px]',
            // Phones have no bar: only the panel shows.
            'max-lg:transition-opacity max-lg:duration-200',
            !open && 'max-lg:pointer-events-none max-lg:opacity-0',
          )}
        >
          <motion.div
            inert={open}
            initial={false}
            animate={{ opacity: open ? 0 : 1, filter: open ? 'blur(4px)' : 'blur(0px)' }}
            transition={
              reduced ? instant : { duration: open ? 0.12 : 0.2, delay: open ? 0 : 0.14, ease: 'easeOut' }
            }
            className="hidden w-max shrink-0 lg:block"
          >
            {bar}
          </motion.div>

          <AnimatePresence>
            {open && (
              <motion.div
                ref={setPanel}
                role="dialog"
                aria-modal="true"
                aria-label={label}
                tabIndex={-1}
                onKeyDown={e => {
                  if (e.key !== 'Escape') return
                  e.stopPropagation()
                  if (!keepOpen) onClose()
                }}
                initial={{ opacity: 0, filter: 'blur(4px)' }}
                animate={{ opacity: 1, filter: 'blur(0px)' }}
                exit={{ opacity: 0, filter: 'blur(4px)', transition: { duration: reduced ? 0 : 0.12 } }}
                transition={reduced ? instant : { duration: 0.22, delay: 0.1, ease: 'easeOut' }}
                // Its own full width from the start: text never rewraps while the edges move.
                style={{ width, maxHeight, left: `calc(50% - ${width / 2}px)` }}
                className="absolute top-0 flex flex-col outline-none"
              >
                {children}
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>
    </>
  )
}
