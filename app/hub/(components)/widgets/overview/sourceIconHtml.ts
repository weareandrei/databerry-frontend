import { domainForSource, faviconUrl } from '../(components)/SourceIcon'

/** Names here come from links and referrers, i.e. from anyone: never raw HTML. */
export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

// Phosphor's LinkSimple and Globe — the same icons the Sources list shows.
const LINK =
  'M165.66,90.34a8,8,0,0,1,0,11.32l-64,64a8,8,0,0,1-11.32-11.32l64-64A8,8,0,0,1,165.66,90.34ZM215.6,40.4a56,56,0,0,0-79.2,0L106.34,70.45a8,8,0,0,0,11.32,11.32l30.06-30a40,40,0,0,1,56.57,56.56l-30.07,30.06a8,8,0,0,0,11.31,11.32L215.6,119.6a56,56,0,0,0,0-79.2ZM138.34,174.22l-30.06,30.06a40,40,0,1,1-56.56-56.57l30.05-30.05a8,8,0,0,0-11.32-11.32L40.4,136.4a56,56,0,0,0,79.2,79.2l30.06-30.07a8,8,0,0,0-11.32-11.31Z'
const GLOBE =
  'M128,24h0A104,104,0,1,0,232,128,104.12,104.12,0,0,0,128,24Zm88,104a87.61,87.61,0,0,1-3.33,24H174.16a157.44,157.44,0,0,0,0-48h38.51A87.61,87.61,0,0,1,216,128ZM102,168H154a115.11,115.11,0,0,1-26,45A115.27,115.27,0,0,1,102,168Zm-3.9-16a140.84,140.84,0,0,1,0-48h59.88a140.84,140.84,0,0,1,0,48ZM40,128a87.61,87.61,0,0,1,3.33-24H81.84a157.44,157.44,0,0,0,0,48H43.33A87.61,87.61,0,0,1,40,128ZM154,88H102a115.11,115.11,0,0,1,26-45A115.27,115.27,0,0,1,154,88Zm52.33,0H170.71a135.28,135.28,0,0,0-22.3-45.6A88.29,88.29,0,0,1,206.37,88ZM107.59,42.4A135.28,135.28,0,0,0,85.29,88H49.63A88.29,88.29,0,0,1,107.59,42.4ZM49.63,168H85.29a135.28,135.28,0,0,0,22.3,45.6A88.29,88.29,0,0,1,49.63,168Zm98.78,45.6a135.28,135.28,0,0,0,22.3-45.6h35.66A88.29,88.29,0,0,1,148.41,213.6Z'

/** Brands the Sources list draws with a glyph; here their favicon does. */
const BRAND_DOMAINS: Record<string, string> = {
  youtube: 'youtube.com',
  facebook: 'facebook.com',
  linkedin: 'linkedin.com',
  github: 'github.com',
  instagram: 'instagram.com',
  tiktok: 'tiktok.com',
  hn: 'news.ycombinator.com',
}

/**
 * `<SourceIcon>` as an HTML string, for chart tooltips (ECharts draws them
 * outside React).
 */
export function sourceIconHtml(sourceKey: string, label: string, logo?: string, size = 14): string {
  const domain = BRAND_DOMAINS[sourceKey] ?? domainForSource(sourceKey, label)
  const src = logo ?? (domain ? faviconUrl(domain) : null)
  if (src) {
    return `<img src="${escapeHtml(src)}" alt="" width="${size}" height="${size}" style="border-radius:3px;flex-shrink:0" />`
  }
  return `<svg width="${size}" height="${size}" viewBox="0 0 256 256" fill="#1B1B1B" style="flex-shrink:0"><path d="${sourceKey === 'direct' ? LINK : GLOBE}"/></svg>`
}
