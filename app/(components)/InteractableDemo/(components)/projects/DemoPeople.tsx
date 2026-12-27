'use client'

/**
 * The people behind the project: who, where from, and when last seen.
 * Clicking one opens them in the panel the bottom bar grows into.
 */

import { PersonAvatar } from '@/app/hub/project/(components)/PersonAvatar'
import { PersonLastSeen } from '@/app/hub/project/(components)/PersonLastSeen'
import { SourceIcon } from '@/app/hub/(components)/widgets/(components)/SourceIcon'
import { CountryFlag } from '@/components/CountryFlag'
import { Pressable } from '@/components/ui/Pressable'
import { useDemoContext } from '../context/DemoContext'
import { DEMO_COUNTRY_NAMES, DEMO_PEOPLE } from '../demoPeopleData'

const COL_HEAD =
  'px-3 py-2 text-left text-[10px] font-semibold uppercase tracking-wider text-subtle'
const CELL = 'px-3 py-2.5 align-middle whitespace-nowrap'

export function DemoPeople({ search }: { search: string }) {
  const { openPanel } = useDemoContext()
  const needle = search.trim().toLowerCase()
  const people = needle
    ? DEMO_PEOPLE.filter(p => `${p.name ?? ''} ${p.email ?? ''}`.toLowerCase().includes(needle))
    : DEMO_PEOPLE

  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr>
              <th className={COL_HEAD}>Person</th>
              <th className={COL_HEAD}>Source</th>
              <th className={COL_HEAD}>Country</th>
              <th className={COL_HEAD}>Last seen</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stroke">
            {people.map(p => (
              <tr
                key={p.id}
                onClick={() => openPanel({ kind: 'person', id: p.id })}
                className="cursor-pointer hover:bg-surface/60 transition-colors"
              >
                <td className={CELL}>
                  <div className="flex items-center gap-2.5">
                    <PersonAvatar seed={p.id} name={p.name ?? p.email} size={28} />
                    {/* For the keyboard: its click reaches the row, which does the opening. */}
                    <Pressable
                      press="none"
                      aria-haspopup="dialog"
                      className="flex min-w-0 flex-col rounded-md text-left leading-tight focus-visible:ring-foreground/30 focus-visible:ring-offset-2"
                    >
                      {p.name && <span className="font-medium text-foreground">{p.name}</span>}
                      {p.email && (
                        <span className={p.name ? 'text-xs text-subtle' : 'text-muted-foreground'}>
                          {p.email}
                        </span>
                      )}
                    </Pressable>
                  </div>
                </td>
                <td className={`${CELL} text-muted-foreground`}>
                  <span className="inline-flex items-center gap-1.5">
                    <SourceIcon sourceKey={p.source} label={p.source} size={18} />
                    {p.source === 'direct' ? 'Direct' : p.source}
                  </span>
                </td>
                <td className={`${CELL} text-muted-foreground`}>
                  <span className="inline-flex items-center gap-1.5">
                    <CountryFlag code={p.country} name={DEMO_COUNTRY_NAMES[p.country] ?? p.country} />
                    {DEMO_COUNTRY_NAMES[p.country] ?? p.country}
                  </span>
                </td>
                <td className={CELL}>
                  <PersonLastSeen iso={p.lastSeen} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {people.length === 0 && (
          <p className="px-3 py-6 text-sm text-muted-foreground">No one matches “{search.trim()}”.</p>
        )}
      </div>
    </div>
  )
}
