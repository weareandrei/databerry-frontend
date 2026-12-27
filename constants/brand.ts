/**
 * The brand colour. Change this one line and everything drawn in code follows:
 * buttons, links, charts, gradients, the logo and the browser icon. (The CSS
 * reads it through `BRAND_CSS_VARS`, set on <html> in the root layout.)
 *
 * Two files in `/public` are screenshots and have to be retaken by hand:
 * `x_preview.png` (the link preview) and `mobile_demo_preview_3.png`.
 */
export const BRAND_COLOR = '#FF5B42'

/** The second brand colour: the line over brand-coloured bars. */
export const BRAND_SECONDARY = '#565085'

/** `BRAND_COLOR` made lighter (+) or darker (−) by this many points of HSL lightness. */
function shade(points: number): string {
  const [r, g, b] = channels(BRAND_COLOR).map(v => v / 255) as [number, number, number]
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const chroma = max - min
  const lightness = (max + min) / 2
  const saturation = chroma === 0 ? 0 : chroma / (1 - Math.abs(2 * lightness - 1))
  let hue = 0
  if (chroma !== 0) {
    if (max === r) hue = ((g - b) / chroma + 6) % 6
    else if (max === g) hue = (b - r) / chroma + 2
    else hue = (r - g) / chroma + 4
  }

  const l = Math.min(1, Math.max(0, lightness + points / 100))
  const a = saturation * Math.min(l, 1 - l)
  // Standard HSL → RGB: each channel is the same curve, read at its own offset.
  const channel = (offset: number) => {
    const k = (offset + hue * 2) % 12
    const value = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))
    return Math.round(value * 255)
      .toString(16)
      .padStart(2, '0')
  }
  return `#${channel(0)}${channel(8)}${channel(4)}`
}

function channels(hex: string): number[] {
  return [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
}

/** Lighter brand colour — the far end of chart and funnel gradients. */
export const BRAND_COLOR_LIGHT = shade(9)

/** `BRAND_COLOR` mixed with white: 0 is the colour itself, 1 is white. */
function tint(white: number): string {
  const mixed = channels(BRAND_COLOR).map(v => Math.round(v + (255 - v) * white))
  return `#${mixed.map(v => v.toString(16).padStart(2, '0')).join('')}`
}

/**
 * Paler and paler shades of the brand colour, for ranked data: the biggest
 * source, page or country is the brand colour itself.
 */
export const BRAND_TINTS = [BRAND_COLOR, tint(0.28), tint(0.51), tint(0.7)] as const

/** `r, g, b`, for `rgba(…)`. */
export const BRAND_RGB = channels(BRAND_COLOR).join(', ')

/**
 * The animated backdrop. The scene's lighting lifts colours, so these are set
 * deeper than what shows: on screen they average out to `BRAND_COLOR`.
 */
export const BRAND_SHADER_COLORS = [shade(6), shade(-8), shade(-3)] as const

/** Still version of the backdrop, matched to how the shader looks on screen. */
export const BRAND_GRADIENT = `linear-gradient(135deg, ${shade(10)} 0%, ${BRAND_COLOR} 55%, ${shade(-6)} 100%)`

/** Set on <html>; `globals.css` builds every brand token from these. */
export const BRAND_CSS_VARS = {
  '--brand': BRAND_COLOR,
  '--brand-light': BRAND_COLOR_LIGHT,
  '--brand-secondary': BRAND_SECONDARY,
} as React.CSSProperties

/** Primary Databerry mark — served by `app/databerry_logo_v3.svg/route.ts`. */
export const DATABERRY_LOGO_PATH = '/databerry_logo_v3.svg' as const

export const DATABERRY_SITE_ORIGIN = 'https://databerry.app' as const

export const DATABERRY_LOGO_URL = `${DATABERRY_SITE_ORIGIN}${DATABERRY_LOGO_PATH}` as const
