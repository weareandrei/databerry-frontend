'use client'

/**
 * The middle of Home: one centred block, with a switch on top between the
 * chat, what's new, and what to do first. The block keeps the chat's height
 * whichever is open; a longer list scrolls inside it. `expanded`: a
 * conversation is open, so the chat takes the whole block and the switch goes.
 */

import { useId } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { cn } from '@/lib/utils'
import { Pressable } from '@/components/ui/Pressable'

const TABS = [
  { id: 'ask', label: 'Ask' },
  { id: 'insights', label: 'Insights' },
  { id: 'start', label: 'Getting started' },
] as const
export type HomeTab = (typeof TABS)[number]['id']

export function HomeSideCard({
  tab,
  onSelect,
  ask,
  insights,
  gettingStarted,
  expanded = false,
}: {
  tab: HomeTab
  onSelect: (tab: HomeTab) => void
  ask: React.ReactNode
  insights: React.ReactNode
  gettingStarted: React.ReactNode
  expanded?: boolean
}) {
  const id = useId()
  const reduceMotion = useReducedMotion()
  return (
    <section
      className={cn(
        'mx-auto flex w-full flex-col items-center',
        expanded ? 'min-h-0 flex-1' : 'max-w-[720px] gap-4 pb-2 md:pb-4',
      )}
    >
      <AnimatePresence initial={false}>
        {!expanded && (
          <motion.div
            key="switch"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={reduceMotion ? { duration: 0 } : { duration: 0.3, ease: [0.32, 0.72, 0, 1] }}
            className="flex justify-center"
          >
            <Switch tabs={TABS} active={tab} onSelect={onSelect} idPrefix={id} />
          </motion.div>
        )}
      </AnimatePresence>

      {/* The chat is always laid out, hidden when another is open, so the height never changes. */}
      <div className={cn('relative w-full', expanded && 'flex min-h-0 flex-1 flex-col')}>
        <Panel id={`${id}-ask`} open={tab === 'ask'} inFlow fill={expanded}>
          {ask}
        </Panel>
        <Panel id={`${id}-insights`} open={tab === 'insights' && !expanded}>
          <Grey>{insights}</Grey>
        </Panel>
        <Panel id={`${id}-start`} open={tab === 'start' && !expanded}>
          <Grey>{gettingStarted}</Grey>
        </Panel>
      </div>
    </section>
  )
}

/** A track with the open choice on a white pill that slides between them. */
function Switch({
  tabs,
  active,
  onSelect,
  idPrefix,
}: {
  tabs: typeof TABS
  active: HomeTab
  onSelect: (tab: HomeTab) => void
  idPrefix: string
}) {
  const reduceMotion = useReducedMotion()
  return (
    <div role="tablist" aria-label="Show" className="inline-flex rounded-full bg-surface p-1">
      {tabs.map(t => {
        const on = t.id === active
        return (
          <Pressable
            key={t.id}
            role="tab"
            aria-selected={on}
            aria-controls={`${idPrefix}-${t.id}`}
            onClick={() => onSelect(t.id)}
            className={cn(
              'relative h-9 rounded-full px-4 text-sm font-medium',
              on ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {on && (
              <motion.span
                layoutId={`${idPrefix}-pill`}
                transition={reduceMotion ? { duration: 0 } : { type: 'spring', duration: 0.3, bounce: 0.1 }}
                className="absolute inset-0 rounded-full bg-white shadow-[0_1px_2px_rgba(27,27,27,0.08),0_0_0_1px_rgba(27,27,27,0.04)]"
              />
            )}
            <span className="relative">{t.label}</span>
          </Pressable>
        )
      })}
    </div>
  )
}

/** One choice's content. `inFlow`: it sets the block's height; the others fill that height. */
function Panel({
  id,
  open,
  inFlow = false,
  fill = false,
  children,
}: {
  id: string
  open: boolean
  inFlow?: boolean
  /** Takes all the height there is. */
  fill?: boolean
  children: React.ReactNode
}) {
  return (
    <div
      id={id}
      role="tabpanel"
      inert={!open}
      className={cn(
        inFlow ? 'relative' : 'absolute inset-0',
        fill && 'flex min-h-0 flex-1 flex-col',
        !open && 'invisible',
      )}
    >
      {children}
    </div>
  )
}

/** Insights and Getting started sit on grey; a long list scrolls inside. */
function Grey({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-full flex-col gap-3 overflow-y-auto overscroll-contain rounded-[20px] bg-surface p-5">
      {children}
    </div>
  )
}
