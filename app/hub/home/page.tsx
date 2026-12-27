'use client'

/**
 * All projects together: the totals, the chat (or what's new), each project's graph,
 * then the widgets pinned from them. Once something is asked, the chat block grows
 * a little to hold the conversation; the rest of the page stays as it is.
 */

import { Suspense, useCallback, useEffect, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { HelpImproveCard, SuggestFeatureDialog } from '@/app/hub/(components)/feedback/SuggestFeature'
import { PAGE_SHEET, PageBody, PageSheet } from '@/app/hub/(components)/layout/PageBody'
import { PinnedWidgetsView } from '@/app/hub/(components)/views/PinnedWidgetsView'
import { SkeletonBlock } from '@/app/hub/(components)/widgets/(components)/WidgetSkeleton'
import { AgentChat } from '@/app/hub/agent-chat/AgentChat'
import { GettingStarted } from '@/app/hub/home/(components)/GettingStarted'
import {
  EXPAND_EASE,
  EXPAND_SECONDS,
  HomeChatLinks,
  useRestingHeight,
  type HomeChatLink,
} from '@/app/hub/home/(components)/HomeChatExpand'
import { HomeInsights } from '@/app/hub/home/(components)/HomeInsights'
import { HomeProjects } from '@/app/hub/home/(components)/HomeProjects'
import { HomeSideCard, type HomeTab } from '@/app/hub/home/(components)/HomeSideCard'
import { HomeTotals } from '@/app/hub/home/(components)/HomeTotals'
import { WelcomeEmpty } from '@/app/hub/home/(components)/WelcomeEmpty'
import { useDashboard } from '@/contexts/DashboardContext'
import { cn } from '@/lib/utils'

/** The chat shown on Home; a new `key` is a new one. Home starts on a new conversation. */
type ChatSession = HomeChatLink & { key: number }

/** How much taller the chat block gets with a conversation in it. */
const GROWTH = 1.3

export default function HomePage() {
  const { projects: projectsCtx, pins: pinsCtx } = useDashboard()
  const reduceMotion = useReducedMotion()
  const [tab, setTab] = useState<HomeTab>('ask')
  const [suggestOpen, setSuggestOpen] = useState(false)
  const [session, setSession] = useState<ChatSession>({ key: 0, fresh: true })
  const [expanded, setExpanded] = useState(false)
  const [sheet, setSheet] = useState<HTMLDivElement | null>(null)
  const resting = useRestingHeight(sheet, expanded)

  const expand = useCallback(() => {
    setTab('ask')
    setExpanded(true)
  }, [])
  const openLink = useCallback(
    (link: HomeChatLink) => {
      setSession(s => ({ ...link, key: s.key + 1 }))
      expand()
    },
    [expand],
  )
  // Back to everything, with a new conversation in the box; the one before is kept.
  const back = useCallback(() => {
    setExpanded(false)
    setSession(s => ({ key: s.key + 1, fresh: true }))
  }, [])

  // A conversation opened from further down the page: bring the chat into view.
  useEffect(() => {
    if (expanded) sheet?.scrollIntoView({ block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' })
  }, [expanded, sheet, reduceMotion])

  // One that's still being created has nothing to load yet.
  const projects = projectsCtx.projects.filter(p => !p.id.startsWith('temp-'))
  const loading = projectsCtx.loading && projects.length === 0

  return (
    <>
      <PageBody title="Home" split>
        <Suspense>
          <HomeChatLinks onOpen={openLink} />
        </Suspense>
        {!loading && projects.length === 0 ? (
          <PageSheet>
            <WelcomeEmpty onCreate={() => projectsCtx.openModal()} />
          </PageSheet>
        ) : (
          <>
            <PageSheet className="@container shrink-0">
              <HomeTotals />
            </PageSheet>

            {/* The chat, what's new, or what to do first: one centred block. */}
            <motion.div
              ref={setSheet}
              initial={false}
              animate={{
                height: expanded && resting > 0 ? Math.round(resting * GROWTH) : 'auto',
              }}
              transition={reduceMotion ? { duration: 0 } : { duration: EXPAND_SECONDS, ease: EXPAND_EASE }}
              className={cn(
                PAGE_SHEET,
                '@container relative flex shrink-0 flex-col overflow-hidden p-4 md:p-6 lg:p-8',
                // The conversation starts near the top.
                expanded && 'pt-3 md:pt-4 lg:pt-5',
              )}
            >
              <HomeSideCard
                tab={tab}
                onSelect={setTab}
                expanded={expanded}
                ask={
                  <AgentChat
                    key={session.key}
                    initialQuery={session.initialQuery}
                    chatId={session.chatId}
                    fresh={session.fresh}
                    onActive={expand}
                    onBack={expanded ? back : undefined}
                  />
                }
                insights={<HomeInsights />}
                gettingStarted={<GettingStarted project={projects[0]} />}
              />
            </motion.div>

            {loading ? (
              <PageSheet>
                <SkeletonBlock className="h-[320px] w-full rounded-[20px]" />
              </PageSheet>
            ) : (
              <HomeProjects projects={projects} />
            )}

            {pinsCtx.pinnedViews.length > 0 && (
              <PinnedWidgetsView
                pins={pinsCtx.pinnedViews}
                projects={projects}
                onUnpin={pinsCtx.unpinView}
                onConnectionAssigned={pinsCtx.replacePin}
              />
            )}
          </>
        )}
        {/* On a computer this is in the bottom bar's menu. */}
        <div className="lg:hidden">
          <HelpImproveCard onSuggest={() => setSuggestOpen(true)} />
        </div>
      </PageBody>
      <SuggestFeatureDialog open={suggestOpen} onOpenChange={setSuggestOpen} />
    </>
  )
}
