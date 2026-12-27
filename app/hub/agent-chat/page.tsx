import { redirect } from 'next/navigation'

/** The chat about all projects lives on Home now; old links open it there. */
export default async function AgentChatPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const given = await searchParams
  const next = new URLSearchParams({ ask: '1' })
  for (const key of ['q', 'new', 'chat']) {
    const value = given[key]
    if (typeof value === 'string') next.set(key, value)
  }
  redirect(`/hub/home?${next}`)
}
