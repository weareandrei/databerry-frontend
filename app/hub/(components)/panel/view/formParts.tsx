'use client'

import { useId } from 'react'
import { useQuery } from '@tanstack/react-query'
import { posthogEventDefinitionsQueryOptions } from '@/lib/queries/connections'

export const FORM_FIELD =
  'h-10 w-full rounded-lg border border-stroke bg-white px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-primary'

export function FormField({
  label,
  hint,
  children,
}: {
  label: string
  hint?: React.ReactNode
  children: (id: string) => React.ReactNode
}) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {children(id)}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

export function EventSelect({
  connectionId,
  value,
  onChange,
  ...props
}: {
  connectionId: string
  value: string
  onChange: (eventName: string) => void
  id?: string
  'aria-label'?: string
}) {
  const { data: events, isError } = useQuery(posthogEventDefinitionsQueryOptions(connectionId))
  return (
    <select
      {...props}
      value={value}
      onChange={e => onChange(e.target.value)}
      disabled={!events}
      className={FORM_FIELD}
    >
      <option value="">
        {events ? 'Pick an event' : isError ? 'Couldn’t load your events' : 'Loading your events…'}
      </option>
      {/* A default that isn't in the list still has to show. */}
      {value && !events?.some(e => e.name === value) && <option value={value}>{value}</option>}
      {events?.map(e => (
        <option key={e.id ?? e.name} value={e.name}>
          {e.name}
        </option>
      ))}
    </select>
  )
}
