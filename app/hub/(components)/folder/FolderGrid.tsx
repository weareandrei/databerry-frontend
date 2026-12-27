import { FolderSimplePlus } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { FolderCard } from './(components)/FolderCard'
import type { Folder } from '@/types/folder'

interface FolderGridProps {
  folders: Folder[]
  onDeleteFolder: (id: string) => void
  onCreateSubfolder: (parentId: string, projectId: string) => void
  /**
   * Optional rename handler — passes through to each `FolderCard`.
   * When omitted, cards drop the Rename menu item.
   */
  onRenameFolder?: (folderId: string, newName: string) => void | Promise<void>
  onFolderClick?: (id: string) => void
  onCreateFolder?: () => void
}

export function FolderGrid({
  folders,
  onDeleteFolder,
  onCreateSubfolder,
  onRenameFolder,
  onFolderClick,
  onCreateFolder,
}: FolderGridProps) {
  if (folders.length === 0 && !onCreateFolder) return null

  return (
    <div className="flex flex-wrap items-start gap-2">
      {folders.map(folder => (
        <FolderCard
          key={folder.id}
          folder={folder}
          onDelete={onDeleteFolder}
          onCreateSubfolder={onCreateSubfolder}
          onRename={onRenameFolder}
          onClick={onFolderClick}
        />
      ))}
      {onCreateFolder && (
        <Button
          variant="ghost"
          size="lg"
          onClick={onCreateFolder}
          className="w-fit rounded-md px-2.5 text-subtle hover:bg-hover-fill"
        >
          <FolderSimplePlus size={14} weight="bold" className="shrink-0" />
          New folder
        </Button>
      )}
    </div>
  )
}
