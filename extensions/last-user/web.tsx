import { ArrowUpIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { defineWebExtension, events, UserText, useConversation, useTranscript } from '@/sdk'
import { lastUser } from './message.tsx'
import { useRowAbove } from './place.tsx'

/**
 * The newest user message of the shown conversation, pinned at the top of the transcript while its own row is above
 * the view. A click hides the strip before revealing the row, so the row lands below the top pins without its gap.
 */
function LastUserPin() {
  const id = useConversation((conversation) => conversation.id)
  const entries = useTranscript()
  const user = lastUser(entries, id)
  const above = useRowAbove(user?.id)
  const [hiding, setHiding] = useState(false)
  // The reveal moves the row into view in its layout effect, with the strip already gone; this lets the strip return
  // when the row scrolls above the view again.
  useEffect(() => {
    setHiding(false)
  }, [hiding])
  if (!(user && above) || hiding) return null
  const jump = () => {
    setHiding(true)
    events.emit('ultimate:reveal-entry', { conversationId: user.conversation, entryId: user.id })
  }
  return (
    <div className="pointer-events-auto bg-background pb-1 first:pt-2 max-sm:first:pt-2.5">
      <button
        aria-label="Jump to your last message"
        className="flex h-8 w-full cursor-pointer items-center gap-2.5 rounded-md border border-border/80 bg-secondary/80 px-2.5 text-left shadow-sm transition-colors hover:bg-accent max-sm:-mx-3 max-sm:h-[34px] max-sm:w-[calc(100%+1.5rem)] max-sm:rounded-none max-sm:border-x-0 max-sm:px-3 max-sm:shadow-none"
        data-ui="last-user-pin"
        onClick={jump}
        title={user.text}
        type="button"
      >
        <span className="shrink-0 font-mono text-[10.5px] tracking-[0.02em] text-muted-foreground/85">
          You
        </span>
        <UserText
          className="min-w-0 flex-1 truncate whitespace-nowrap text-[13px] leading-[1.4] text-foreground/90"
          text={user.text}
        />
        <ArrowUpIcon aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground/75" />
      </button>
    </div>
  )
}

export default defineWebExtension({
  slots: { 'transcript.top': [{ component: LastUserPin, order: 1 }] },
})
