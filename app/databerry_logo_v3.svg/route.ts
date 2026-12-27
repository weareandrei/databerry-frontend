import { DATABERRY_LOGO_SVG } from '@/constants/brandLogo'

/** The logo, built from the brand colour instead of kept as a file. */
export const dynamic = 'force-static'

export function GET() {
  return new Response(DATABERRY_LOGO_SVG, {
    headers: { 'Content-Type': 'image/svg+xml' },
  })
}
