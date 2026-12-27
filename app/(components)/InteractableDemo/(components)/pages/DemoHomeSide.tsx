'use client'

import { HomeAskBlock } from '@/app/hub/home/(components)/HomeChat'
import { HomeSideCard } from '@/app/hub/home/(components)/HomeSideCard'
import { DemoHomeChat, DemoHomeQuestions } from './DemoHomeChat'
import { useDemoContext } from '../context/DemoContext'
import { DemoGettingStarted } from './DemoGettingStarted'
import { DemoHomeInsights } from './DemoHomeInsights'

export function DemoHomeSide() {
  const { homeTab, setHomeTab } = useDemoContext()
  return (
    <HomeSideCard
      tab={homeTab}
      onSelect={setHomeTab}
      ask={<HomeAskBlock chat={<DemoHomeChat />} questions={<DemoHomeQuestions />} />}
      insights={<DemoHomeInsights />}
      gettingStarted={<DemoGettingStarted />}
    />
  )
}
