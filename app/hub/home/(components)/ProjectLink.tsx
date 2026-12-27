'use client'

import { useRouter } from 'next/navigation'
import { ArrowRight } from '@phosphor-icons/react'
import { ProjectIcon } from '@/app/hub/(components)/icons/ProjectIcon'
import { projectDisplayLabel } from '@/app/hub/project/(components)/projectViewUtils'
import type { Project } from '@/types/project'
import { Pressable } from '@/components/ui/Pressable'

/** Whose numbers these are; opens the project. */
export function ProjectLinkButton({
  label,
  websiteUrl,
  logoSrc,
  onClick,
}: {
  label: string
  websiteUrl: string | null
  logoSrc?: string
  onClick: () => void
}) {
  return (
    <Pressable
      press="none"
      onClick={onClick}
      className="group -m-1.5 flex w-fit max-w-full items-center gap-2.5 rounded-xl p-1.5 text-left"
    >
      {/* Logos come in any shape: a fixed box keeps the columns level. */}
      <span className="flex size-8 shrink-0 items-center justify-center">
        <ProjectIcon
          websiteUrl={websiteUrl}
          logoSrc={logoSrc}
          size={32}
          pill={false}
          className="max-h-full"
        />
      </span>
      <span className="truncate text-sm font-semibold text-foreground">{label}</span>
      <ArrowRight
        size={14}
        weight="bold"
        aria-hidden
        className="shrink-0 text-subtle transition-[translate,color] duration-150 ease-out group-hover:translate-x-0.5 group-hover:text-foreground"
      />
    </Pressable>
  )
}

export function ProjectLink({ project }: { project: Project }) {
  const router = useRouter()
  return (
    <ProjectLinkButton
      label={projectDisplayLabel(project)}
      websiteUrl={project.websiteUrl ?? null}
      onClick={() => router.push(`/hub/project/${project.id}`)}
    />
  )
}
