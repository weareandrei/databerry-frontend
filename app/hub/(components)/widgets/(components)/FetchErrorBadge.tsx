import { Warning } from '@phosphor-icons/react'

/** The small amber badge a widget shows when its data couldn't load. */
export function FetchErrorBadge({ message }: { message: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-amber-50 border border-amber-200 text-amber-600 text-xs font-medium">
      <Warning size={11} weight="bold" />
      {message}
    </span>
  )
}
