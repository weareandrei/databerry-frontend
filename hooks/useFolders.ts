import { useCallback, useMemo } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { toast } from 'sonner'
import { v4 as uuidv4 } from 'uuid'
import type { RootState, AppDispatch } from '@/store'
import { addFolder, removeFolder, setFolders, updateFolder } from '@/store/slices/foldersSlice'
import { openCreateFolderModal, closeCreateFolderModal } from '@/store/slices/uiSlice'
import { ALGORITHM } from '@/lib/api'
import type { Folder } from '@/types/folder'

// TODO(tanstack-query): folders still live in Redux (read via
// `useSelector`/`useDashboard` in many places). Move the list to a query
// when those readers are migrated.
export function useFolders() {
  const dispatch = useDispatch<AppDispatch>()
  const folders = useSelector((state: RootState) => state.folders.items)
  const loading = useSelector((state: RootState) => state.folders.loading)
  const isModalOpen = useSelector((state: RootState) => state.ui.createFolderModalOpen)
  const createFolderParentId = useSelector((state: RootState) => state.ui.createFolderParentId)
  const createFolderProjectId = useSelector((state: RootState) => state.ui.createFolderProjectId)

  const loadFolders = useCallback(async () => {
    try {
      const data = await ALGORITHM.getFolders()
      dispatch(setFolders(data))
    } catch {
      toast.error('Failed to load folders')
    }
  }, [dispatch])

  const createFolder = useCallback(async (name: string, parentId: string | null, projectId: string) => {
    const now = new Date().toISOString()
    const tempId = `temp-${uuidv4()}`
    const optimistic: Folder = {
      id: tempId,
      name,
      parentId,
      projectId,
      userId: '',
      createdAt: now,
      updatedAt: now,
    }

    dispatch(addFolder(optimistic))
    dispatch(closeCreateFolderModal())

    try {
      const created = await ALGORITHM.createFolder({ name, parentId, projectId })
      dispatch(removeFolder(tempId))
      dispatch(addFolder(created))
      // Returning the row lets callers track analytics with the real
      // folder id (the optimistic `tempId` wouldn't be useful).
      return created
    } catch {
      dispatch(removeFolder(tempId))
      toast.error('Failed to create folder')
      return null
    }
  }, [dispatch])

  const renameFolder = useCallback(async (folderId: string, name: string) => {
    const existing = folders.find(f => f.id === folderId)
    if (!existing) return

    dispatch(updateFolder({ ...existing, name }))

    try {
      const updated = await ALGORITHM.updateFolder(folderId, { name })
      dispatch(updateFolder(updated))
    } catch {
      dispatch(updateFolder(existing))
      toast.error('Failed to rename folder')
    }
  }, [dispatch, folders])

  const deleteFolder = useCallback(async (folderId: string) => {
    const snapshot = folders
    dispatch(removeFolder(folderId))
    const descendants = folders.filter(f => isDescendant(f, folderId, folders))
    descendants.forEach(f => dispatch(removeFolder(f.id)))

    try {
      await ALGORITHM.deleteFolder(folderId)
    } catch {
      // Restore the pre-delete list as a whole. (Re-adding every snapshot
      // item with `addFolder` appended them to the surviving list and
      // duplicated every folder.)
      dispatch(setFolders(snapshot))
      toast.error('Failed to delete folder')
    }
  }, [dispatch, folders])

  const getChildFolders = useCallback(
    (parentId: string) => folders.filter(f => f.parentId === parentId),
    [folders],
  )

  const openModal = useCallback(
    (parentId: string | null, projectId: string) =>
      dispatch(openCreateFolderModal({ parentId, projectId })),
    [dispatch],
  )
  const closeModal = useCallback(() => dispatch(closeCreateFolderModal()), [dispatch])

  return useMemo(
    () => ({
      folders,
      loading,
      isModalOpen,
      createFolderParentId,
      createFolderProjectId,
      loadFolders,
      createFolder,
      renameFolder,
      deleteFolder,
      getChildFolders,
      openModal,
      closeModal,
    }),
    [
      folders,
      loading,
      isModalOpen,
      createFolderParentId,
      createFolderProjectId,
      loadFolders,
      createFolder,
      renameFolder,
      deleteFolder,
      getChildFolders,
      openModal,
      closeModal,
    ],
  )
}

function isDescendant(folder: Folder, ancestorId: string, all: Folder[]): boolean {
  if (!folder.parentId) return false
  if (folder.parentId === ancestorId) return true
  const parent = all.find(f => f.id === folder.parentId)
  return parent ? isDescendant(parent, ancestorId, all) : false
}
