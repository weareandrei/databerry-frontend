'use client'

/** Top of Overview: revenue and visitors, then the tiles picked for this project. */

import { useSelector } from 'react-redux'
import { HeadlineNumbers } from '@/app/hub/(components)/widgets/overview/HeadlineNumbers'
import { KeyTilesRow } from '@/app/hub/(components)/widgets/overview/KeyTilesRow'
import { useHubPanel } from '@/hooks/useHubPanel'
import type { OverviewRange } from '@/lib/queries/overview'
import { useProjectSettings } from '@/lib/queries/projectSettings'
import type { RootState } from '@/store'
import type { BucketSize } from '@/types/dates'
import { keyTileIds, useKeyTiles } from './useKeyTiles'
import { useProjectHeadlines } from './useProjectHeadlines'

export function ProjectKeyNumbers({ range }: { range: OverviewRange & { bucketSize: BucketSize } }) {
  const panel = useHubPanel()
  const editing = useSelector((s: RootState) => s.ui.panel?.kind === 'numbers')
  const settings = useProjectSettings(range.projectId)
  const headlines = useProjectHeadlines(range)
  // Nothing until the pick is known, so the wrong tiles never flash by.
  const { tiles } = useKeyTiles(range, settings.isPending ? [] : keyTileIds(settings.data?.keyTiles))

  return (
    <KeyTilesRow
      lead={<HeadlineNumbers {...headlines} />}
      tiles={tiles}
      editing={editing}
      onEdit={() => panel.open({ kind: 'numbers', projectId: range.projectId })}
    />
  )
}
