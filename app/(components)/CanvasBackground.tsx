'use client'
import { useEffect, useState } from 'react'
import dynamic from 'next/dynamic'
import { BRAND_GRADIENT } from '@/constants/brand'

// Client-only and code-split: the shader pulls in three.js, which is heavy
// and useless during SSR. Until it arrives the static gradient below shows.
const ShaderGradientLayer = dynamic(() => import('./ShaderGradientLayer'), {
  ssr: false,
})

/**
 * Sections that let this fixed backdrop show through mark themselves with
 * this attribute. The shader redraws the whole screen every frame, so it
 * only runs while one of them is on (or about to come on) screen — behind
 * the white sections it is invisible and was pure GPU cost.
 */
const WINDOW_SELECTOR = '[data-canvas-window]'
/** Start the shader one screen early so it is already running on arrival. */
const WARM_UP_MARGIN = '100% 0px'

export function CanvasBackground() {
  const visible = useCanvasVisible()

  return (
    // The static gradient is what shows while the shader is stopped or
    // still starting up — the colours the shader renders to, so the swap is not a flash.
    <div
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      style={{ background: BRAND_GRADIENT }}
    >
      {visible && <ShaderGradientLayer />}
    </div>
  )
}

const useCanvasVisible = () => {
  const [visible, setVisible] = useState(true)

  useEffect(() => {
    const windows = document.querySelectorAll(WINDOW_SELECTOR)
    // A page with no marked sections (e.g. the auth screens) shows the
    // backdrop everywhere — leave it running.
    if (windows.length === 0) return

    const onScreen = new Set<Element>()
    const observer = new IntersectionObserver(
      entries => {
        for (const entry of entries) {
          if (entry.isIntersecting) onScreen.add(entry.target)
          else onScreen.delete(entry.target)
        }
        setVisible(onScreen.size > 0)
      },
      { rootMargin: WARM_UP_MARGIN },
    )
    windows.forEach(el => observer.observe(el))
    return () => observer.disconnect()
  }, [])

  return visible
}
