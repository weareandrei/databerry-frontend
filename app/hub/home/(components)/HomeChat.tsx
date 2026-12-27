'use client'

/** The demo's Home: the same look as the chat's empty state (`AgentChat`). */

export { QuestionPills } from '@/app/hub/agent-chat/(components)/QuestionPills'

/** The chat box, a word of caution, and questions to pick under it. */
export function HomeAskBlock({ chat, questions }: { chat: React.ReactNode; questions: React.ReactNode }) {
  return (
    <div className="flex w-full flex-col items-center gap-4">
      <h2 className="text-center text-[22px] leading-8 font-semibold tracking-[-0.02em] text-foreground md:text-[26px] md:leading-9">
        Ask anything about your projects
      </h2>
      {chat}
      <p className="text-center text-xs text-muted-foreground">
        Answers come from your connected tools and can be wrong. Double-check anything important.
      </p>
      {questions}
    </div>
  )
}
