'use client'

import { Plus } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { useHubPanel } from '@/hooks/useHubPanel'

export function AddConnectionButton({ projectId }: { projectId: string | null }) {
  const panel = useHubPanel()
  return (
    <Button
      className="gap-1.5 rounded-full bg-primary px-4 text-white hover:bg-primary/90"
      onClick={() => panel.open({ kind: 'connections', projectId })}
    >
      <Plus size={14} weight="bold" />
      Add connection
    </Button>
  )
}
