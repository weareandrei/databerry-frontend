'use client'

/** What's inside one folder: the folders in it and its widgets. */

import Link from 'next/link'
import { CaretLeft } from '@phosphor-icons/react'
import { FoldersView } from '@/app/hub/(components)/views/FoldersView'
import { PageBody } from '@/app/hub/(components)/layout/PageBody'
import { WidgetBoard } from '@/app/hub/(components)/widgets/(components)/WidgetBoard'
import { SkeletonBlock } from '@/app/hub/(components)/widgets/(components)/WidgetSkeleton'
import { boardItem } from '@/app/hub/(components)/widgets/renderers/WidgetTile'
import { useCreateView } from '@/hooks/useCreateView'
import type { Folder } from '@/types/folder'
import type { Project } from '@/types/project'
import { useProjectView } from './useProjectView'

export function FolderView({ project, folder }: { project: Project; folder: Folder }) {
  const view = useProjectView(project, folder.id)
  const createView = useCreateView(project.id, folder.id)

  return (
    <PageBody title={folder.name} onCreateView={createView}>
      <Link
        href={view.parentPath}
        className="-m-1.5 flex w-fit max-w-full items-center gap-2 rounded-lg p-1.5 text-base font-semibold text-foreground outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <CaretLeft size={14} weight="bold" aria-label="Back from" className="shrink-0 text-subtle" />
        <span className="truncate">{folder.name}</span>
      </Link>
      {view.subFolders.length > 0 && (
        <FoldersView
          folders={view.subFolders}
          onDeleteFolder={view.foldersCtx.deleteFolder}
          onRenameFolder={view.foldersCtx.renameFolder}
          onCreateSubfolder={view.foldersCtx.openModal}
          onFolderClick={view.openFolder}
        />
      )}
      {view.loading ? (
        <SkeletonBlock className="h-[140px] w-full rounded-[20px]" />
      ) : view.boardViews.length > 0 ? (
        <WidgetBoard
          sortable
          onReorder={view.handleReorder}
          items={view.boardViews.map(widget =>
            boardItem({
              widget,
              dateFrom: view.dateFrom,
              dateTo: view.dateTo,
              bucketSize: view.bucketSize,
              tz: view.tz,
              isRange: view.isRange,
              onUntrack: view.handleUntrack,
              onPin: view.handlePin,
              onConnectionAssigned: view.handleConnectionAssigned,
            }),
          )}
        />
      ) : (
        <p className="text-sm text-muted-foreground">Nothing in this folder yet.</p>
      )}
    </PageBody>
  )
}
