'use client'

import { useState } from 'react'
import { cn } from '@/lib/utils'
import type { Connection } from '@/types/connection'
import { PANEL_SCROLL, PanelButton, PanelCard, PanelFooter } from '../PanelParts'
import { EventSelect, FORM_FIELD, FormField } from './formParts'

interface RetentionConfig {
  startEvent: string
  returnEvent: string
  period: 'day' | 'week'
  cohortCount: number
  retentionPeriods: number
}

const clamp = (value: string) => Math.max(1, Math.min(30, Number(value) || 1))

export function RetentionForm({
  connection,
  saving,
  onAdd,
}: {
  connection: Connection
  saving: boolean
  onAdd: (config: RetentionConfig) => void
}) {
  const [config, setConfig] = useState<RetentionConfig>({
    startEvent: '$pageview',
    returnEvent: '$pageview',
    period: 'day',
    cohortCount: 7,
    retentionPeriods: 7,
  })
  const set = (patch: Partial<RetentionConfig>) => setConfig(c => ({ ...c, ...patch }))
  const unit = config.period === 'day' ? 'days' : 'weeks'

  return (
    <>
      <div className={cn(PANEL_SCROLL, 'pt-2')}>
        <PanelCard>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <FormField label="First they do this">
              {id => (
                <EventSelect
                  id={id}
                  connectionId={connection.id}
                  value={config.startEvent}
                  onChange={startEvent => set({ startEvent })}
                />
              )}
            </FormField>
            <FormField label="They’re back when they do this">
              {id => (
                <EventSelect
                  id={id}
                  connectionId={connection.id}
                  value={config.returnEvent}
                  onChange={returnEvent => set({ returnEvent })}
                />
              )}
            </FormField>
            <FormField label="Counted by">
              {id => (
                <select
                  id={id}
                  value={config.period}
                  onChange={e => set({ period: e.target.value as RetentionConfig['period'] })}
                  className={FORM_FIELD}
                >
                  <option value="day">Day</option>
                  <option value="week">Week</option>
                </select>
              )}
            </FormField>
            <div className="grid grid-cols-2 gap-3">
              <FormField label={`Groups (${unit})`}>
                {id => (
                  <input
                    id={id}
                    type="number"
                    min={1}
                    max={30}
                    value={config.cohortCount}
                    onChange={e => set({ cohortCount: clamp(e.target.value) })}
                    className={FORM_FIELD}
                  />
                )}
              </FormField>
              <FormField label={`Followed (${unit})`}>
                {id => (
                  <input
                    id={id}
                    type="number"
                    min={1}
                    max={30}
                    value={config.retentionPeriods}
                    onChange={e => set({ retentionPeriods: clamp(e.target.value) })}
                    className={FORM_FIELD}
                  />
                )}
              </FormField>
            </div>
          </div>
        </PanelCard>
      </div>
      <PanelFooter note="Shows how many people come back later.">
        <PanelButton
          disabled={!config.startEvent || !config.returnEvent || saving}
          onClick={() => onAdd(config)}
        >
          {saving ? 'Adding…' : 'Add view'}
        </PanelButton>
      </PanelFooter>
    </>
  )
}
