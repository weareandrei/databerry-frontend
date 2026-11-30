'use client'

import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'

import { BRAND_LOCKUP_MORPH as MORPH, BrandLockup } from './BrandLockup'

/** Seconds from the start of the sequence until the tagline has landed
 *  and been on screen for one more `hold`. */
const SEQUENCE_MS = (MORPH.delay + 2 * MORPH.duration + 2 * MORPH.hold) * 1000

export function LoadingScreen() {
  const [show, setShow] = useState(true)
  const [playing, setPlaying] = useState(false)

  useEffect(() => {
    // The sequence waits for the page to finish loading: while the page is
    // still loading, the browser is too busy to draw it smoothly (in dev it
    // would play half-frozen, or be over before it was seen). The screen
    // then stays up until the sequence has finished.
    let timer: ReturnType<typeof setTimeout> | undefined

    const start = () => {
      setPlaying(true)
      timer = setTimeout(() => setShow(false), SEQUENCE_MS)
    }

    if (document.readyState === 'complete') {
      start()
    } else {
      window.addEventListener('load', start, { once: true })
    }

    return () => {
      window.removeEventListener('load', start)
      clearTimeout(timer)
    }
  }, [])

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          exit={{ opacity: 0, transition: { duration: 0.55, ease: 'easeInOut' } }}
          className="fixed inset-0 z-[9999] bg-white flex items-center justify-center"
        >
          <BrandLockup playing={playing} />
        </motion.div>
      )}
    </AnimatePresence>
  )
}
