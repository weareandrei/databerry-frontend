'use client'

/** `/hub/project/[id]/campaigns`: every ad, what it cost and what it brought in. */

import { useParams } from 'next/navigation'
import { useSelector } from 'react-redux'
import { PageBody } from '@/app/hub/(components)/layout/PageBody'
import { CampaignsPanel } from '@/app/hub/(components)/widgets/campaigns/ProjectCampaignsWidget'
import type { RootState } from '@/store'

export default function ProjectCampaignsPage() {
  const { projectId } = useParams<{ projectId: string }>()
  const dateFrom = useSelector((s: RootState) => s.ui.globalDateFrom)
  const dateTo = useSelector((s: RootState) => s.ui.globalDateTo)

  return (
    <PageBody title="Marketing campaigns">
      <CampaignsPanel projectId={projectId} dateFrom={dateFrom} dateTo={dateTo} />
    </PageBody>
  )
}
