import { ImageResponse } from 'next/og'
import { DATABERRY_LOGO_SVG } from '@/constants/brandLogo'

/**
 * Browser-tab icon, built from the brand colour. `/favicon.ico` points here
 * too (see `next.config.ts`).
 */
export const size = { width: 48, height: 48 }
export const contentType = 'image/png'

export default function Icon() {
  const src = `data:image/svg+xml;base64,${Buffer.from(DATABERRY_LOGO_SVG).toString('base64')}`
  // eslint-disable-next-line @next/next/no-img-element -- drawn to a PNG, not a page
  return new ImageResponse(<img src={src} width={size.width} height={size.height} alt="" />, size)
}
