import { PageBody } from '@/app/hub/(components)/layout/PageBody'

/** While one of a project's pages loads. */
export default function ProjectPageLoading() {
  return (
    <PageBody title="Loading">
      <div aria-hidden className="flex animate-pulse flex-col gap-4">
        <div className="h-24 rounded-2xl bg-surface" />
        <div className="h-80 rounded-2xl bg-surface" />
      </div>
    </PageBody>
  )
}
