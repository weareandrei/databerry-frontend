'use client'

import { useMemo } from 'react'
import { CampaignsTable } from '@/app/hub/(components)/widgets/campaigns/ProjectCampaignsWidget'
import { useDemoContext } from '../context/DemoContext'
import { demoCampaigns } from '../context/demoMarketing'
import { PageBody } from '@/app/hub/(components)/layout/PageBody'

export function DemoCampaignsPage() {
  const { globalDate } = useDemoContext()
  const data = useMemo(() => demoCampaigns(globalDate), [globalDate])

  return (
    <PageBody title="Marketing campaigns">
      <div className="@container">
        <CampaignsTable data={data} />
      </div>
    </PageBody>
  )
}
