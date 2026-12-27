export interface KeyChange {
  percent: number
  /** Up isn't always good: fewer errors is better. */
  good: boolean
}

/** How much a number moved; `null` when there's nothing to compare with. */
export function changeOf(
  now: number | null | undefined,
  before: number | null | undefined,
  lowerIsBetter = false,
): KeyChange | null {
  if (now == null || !before) return null
  const percent = Math.round(((now - before) / before) * 1000) / 10
  return { percent, good: lowerIsBetter ? percent < 0 : percent > 0 }
}
