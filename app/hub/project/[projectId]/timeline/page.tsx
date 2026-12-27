'use client'

/**
 * `/hub/project/[id]/timeline`: everything people did in the picked dates, as
 * days × time of day. Not in the menu any more, the address still works.
 */

import { useParams } from 'next/navigation'
import { PageBody } from '@/app/hub/(components)/layout/PageBody'
import { ProjectActivityTimeline } from '@/app/hub/project/(components)/activity-timeline/ProjectActivityTimeline'

export default function ProjectTimelinePage() {
  const { projectId } = useParams<{ projectId: string }>()
  return (
    <PageBody title="Timeline">
      <ProjectActivityTimeline projectId={projectId} />
    </PageBody>
  )
}
