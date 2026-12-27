'use client'

/** `/hub/project/[id]/users`: everyone who visited, signed up or paid. */

import { useState } from 'react'
import { useParams } from 'next/navigation'
import { PageBody } from '@/app/hub/(components)/layout/PageBody'
import { ProjectPeople } from '@/app/hub/project/(components)/ProjectPeople'
import { SearchBar } from '@/components/SearchBar'

export default function ProjectUsersPage() {
  const { projectId } = useParams<{ projectId: string }>()
  const [search, setSearch] = useState('')

  return (
    <PageBody
      title="Users"
      top={
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="Search by name or email…"
          fullWidth
          className="h-11 max-w-[480px] rounded-full border-transparent bg-white px-5 transition-[border-color] duration-150 ease-out focus-within:border-foreground/20 lg:h-12 lg:px-5"
        />
      }
    >
      <ProjectPeople projectId={projectId} search={search} />
    </PageBody>
  )
}
