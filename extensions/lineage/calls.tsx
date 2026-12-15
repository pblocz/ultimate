/** The notify tool as what it did: one flat row with the conversation it waits on as a link. */
import { BellIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Tool, ToolStatusIcon } from '@/components/ai/tool'
import { useUltimate } from '@/sdk'
import type { ToolCallView } from '@/sdk'
import { ConversationRef } from '@ultimate/ext/conversations/ui.tsx'

const failed = (call: ToolCallView) => call.status === 'error' || call.status === 'interrupted'

/** A `notify` request: one flat row, with the conversation it waits on as a link. */
export function NotifyCall({ call, core }: { call: ToolCallView; core: ReactNode }) {
  const { switchConversation } = useUltimate()
  if (failed(call)) return core
  const id = typeof call.args.id === 'number' ? call.args.id : undefined
  return (
    <Tool>
      <div className="flex h-8 min-w-0 items-center gap-2 px-2.5 text-muted-foreground">
        <ToolStatusIcon icon={BellIcon} state={call.status} />
        <span className="shrink-0 text-foreground">Notify when</span>
        {id !== undefined && (
          <button
            className="min-w-0 cursor-pointer overflow-hidden text-foreground/85 hover:underline"
            onClick={() => switchConversation(id)}
            title={`Open #${id}`}
            type="button"
          >
            <ConversationRef id={id} />
          </button>
        )}
        <span className="shrink-0">finishes</span>
        {call.args.wake === false && (
          <span className="ml-auto shrink-0 text-[11px]" title="Leaves a note instead of waking">
            <span className="hidden sm:inline">as a note, </span>no wake-up
          </span>
        )}
      </div>
    </Tool>
  )
}
