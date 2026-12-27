/**
 * The agent page of a project or, without one, the chat on Home; with a question
 * it's asked right away. `fresh`: in a new chat, not after the last one
 * (a question asked from Home is a new conversation). `chat`: open that saved chat.
 */
export function agentChatPath(
  projectId: string | null,
  question?: string,
  { fresh = false, chat }: { fresh?: boolean; chat?: string } = {},
): string {
  // The chat about all projects opens on Home (`ask=1`).
  const params = new URLSearchParams(projectId ? {} : { ask: '1' })
  const q = question?.trim()
  if (chat) params.set('chat', chat)
  else if (q) {
    params.set('q', q)
    if (fresh) params.set('new', '1')
  }
  const base = projectId ? `/hub/project/${projectId}/agent-chat` : '/hub/home'
  return params.size > 0 ? `${base}?${params}` : base
}

/** Questions to start with. */
export const CHAT_STARTERS: readonly { question: string; short: string }[] = [
  { question: 'What changed this week compared to last week?', short: 'What changed this week?' },
  { question: 'Where do my paying customers come from?', short: 'Where do customers come from?' },
  { question: 'Which ads earn more than they cost?', short: 'Which ads pay off?' },
]
