'use client'

import { ArrowUp, CardsThree, Sparkle } from '@phosphor-icons/react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'

const LINE_PX = 26
const TEXT = 'min-w-0 flex-1 pr-10 text-base leading-[26px] text-foreground'

/** Where a question goes, as wide as its place. Only writing and sending happen in here. */
export function ChatBox({
  value,
  onChange,
  onAsk,
  rows = 4,
  busy = false,
  playing = false,
  onTakeOver,
  autoFocus = false,
  className,
  footer,
}: {
  value: string
  onChange: (next: string) => void
  onAsk: () => void
  rows?: number
  /** An answer is on its way: keep writing, but nothing can be sent yet. */
  busy?: boolean
  /** Demo only: it's typing by itself; a click in the box takes over. */
  playing?: boolean
  onTakeOver?: () => void
  autoFocus?: boolean
  className?: string
  /** Small controls in the bottom-left corner, beside the send button. */
  footer?: React.ReactNode
}) {
  const canAsk = value.trim().length > 0 && !busy && !playing
  return (
    <form
      onSubmit={e => {
        e.preventDefault()
        if (canAsk) onAsk()
      }}
      className={cn(
        'relative flex w-full grow flex-col rounded-[20px] border border-stroke bg-surface text-left transition-[border-color] duration-150 ease-out focus-within:border-foreground/20',
        className,
      )}
    >
      {/* The label fills the box, so clicking anywhere in it starts typing. */}
      <label
        onClick={playing ? onTakeOver : undefined}
        className={cn('flex grow cursor-text items-start gap-3 px-5 pt-5', footer ? 'pb-14' : 'pb-4')}
      >
        <Sparkle size={20} weight="fill" aria-hidden className="mt-[3px] shrink-0 text-primary" />
        <span className="sr-only">Ask anything</span>
        {playing ? (
          // A textarea shows no caret without focus, so the typing is drawn.
          <span className={TEXT} style={{ minHeight: rows * LINE_PX }}>
            {value ? (
              <>
                {value}
                <span
                  aria-hidden
                  className="ml-0.5 inline-block h-[1.1em] w-px animate-pulse bg-foreground align-text-bottom"
                />
              </>
            ) : (
              <span className="text-muted-foreground">Ask anything</span>
            )}
          </span>
        ) : (
          <textarea
            value={value}
            autoFocus={autoFocus}
            onChange={e => onChange(e.target.value)}
            onKeyDown={e => {
              // Enter sends, Shift+Enter starts a new line.
              if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return
              e.preventDefault()
              if (canAsk) onAsk()
            }}
            placeholder="Ask anything"
            rows={rows}
            className={cn(TEXT, 'block resize-none bg-transparent outline-none placeholder:text-muted-foreground')}
          />
        )}
      </label>
      {footer && <div className="absolute bottom-3 left-3 flex items-center gap-1.5">{footer}</div>}
      <Button
        type="submit"
        size="icon-lg"
        disabled={!canAsk}
        aria-label="Ask"
        className="absolute right-3 bottom-3 rounded-xl"
      >
        <ArrowUp size={16} weight="bold" aria-hidden />
      </Button>
    </form>
  )
}

/** Goes under an empty chat box: questions to start with, and the connections. */
export function ChatStarters({
  questions,
  onAsk,
  onConnections,
}: {
  /** `short` is what the pill says, `question` what it asks. */
  questions: readonly { question: string; short: string }[]
  onAsk: (question: string) => void
  onConnections: () => void
}) {
  return (
    <div className="flex flex-wrap justify-center gap-2">
      {questions.map(({ question, short }) => (
        <Button key={question} variant="outline" size="lg" pill onClick={() => onAsk(question)}>
          {short}
        </Button>
      ))}
      <Button variant="outline" size="lg" pill onClick={onConnections}>
        <CardsThree size={16} aria-hidden className="text-muted-foreground" />
        Connections
      </Button>
    </div>
  )
}


