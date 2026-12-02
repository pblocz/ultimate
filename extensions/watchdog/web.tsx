import { AlertCircleIcon } from 'lucide-react'
import { defineWebExtension, useUltimate } from '@/sdk'
import { MessageResponse } from '@/components/ai/message'
import { ConversationRef } from '@ultimate/ext/conversations/ui.tsx'
import type { EntryRecord } from '@earendil-works/pi-durable'
import type { Failure } from './refs.ts'

function FailureCard({ entry }: { entry: EntryRecord }) {
  const failure = entry.data as Failure
  const { switchConversation } = useUltimate()
  return (
    <section className="min-w-0 rounded-md border border-border border-l-2 border-l-destructive/60 bg-muted/20">
      <header className="flex flex-wrap items-center gap-2 border-b border-border/60 px-3 py-2 font-mono text-[11px] text-muted-foreground">
        <AlertCircleIcon className="size-3.5 text-destructive" />
        <button
          type="button"
          className="min-w-0 cursor-pointer text-foreground hover:underline"
          onClick={() => switchConversation(failure.conversation)}
        >
          <ConversationRef id={failure.conversation} title={failure.title} />
        </button>
        <span>run failed</span>
      </header>
      <div className="space-y-2 px-3 py-3 text-[13px] leading-relaxed">
        <p className="whitespace-pre-wrap text-destructive">{failure.error}</p>
        <p className="font-mono text-[11px] text-muted-foreground">last step: {failure.step}</p>
        {failure.hint && <MessageResponse>{failure.hint}</MessageResponse>}
        {failure.retried && (
          <p className="text-[11px] text-muted-foreground">
            {failure.retries
              ? `after ${failure.retries} automatic retries`
              : 'after one automatic retry'}
          </p>
        )}
      </div>
    </section>
  )
}

export default defineWebExtension({
  entries: {
    'watchdog.failure': FailureCard,
    'watchdog.standing-failure': FailureCard,
    'watchdog.quiet': ({ entry }) => (
      <p className="text-sm text-muted-foreground">{(entry.data as { text: string }).text}</p>
    ),
    'watchdog.idle': ({ entry }) => (
      <p className="whitespace-pre-line font-mono text-[11px] text-muted-foreground">
        {(entry.data as { text: string }).text}
      </p>
    ),
  },
})
