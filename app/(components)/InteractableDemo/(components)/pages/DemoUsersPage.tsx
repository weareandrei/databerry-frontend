'use client'

import { useState } from 'react'
import { SearchBar } from '@/components/SearchBar'
import { DemoPeople } from '../projects/DemoPeople'
import { PageBody } from '@/app/hub/(components)/layout/PageBody'

export function DemoUsersPage() {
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
      <DemoPeople search={search} />
    </PageBody>
  )
}
