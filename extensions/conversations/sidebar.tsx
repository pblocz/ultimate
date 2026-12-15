/** The conversation summary line in the sidebar: what the shown conversation is about and whether it is being updated. */
import { useConversations, useUiState } from '@/sdk'
import { useOverview } from './feature.tsx'
import { topOf, useShownId } from './list.tsx'
import { hiddenConversationIds } from './visible.tsx'

/**
 * The shown top-level conversation's summary and its pending or error status. It shows nothing for a standing agent
 * (`agent`), a lander, or a concluded conversation.
 */
export function ConversationSummaryLine() {
  const conversations = useConversations()
  const overview = useOverview()
  const shownId = useShownId()
  const [concluded] = useUiState<number[]>('ext.conversations.concluded', [])
  const shownTop = topOf(shownId, conversations)
  const hidden = hiddenConversationIds(conversations, concluded)
  if (!shownTop) return null
  const summary =
    shownTop.label !== 'agent' && shownTop.label !== 'lander' && !hidden.has(shownTop.id)
      ? overview[shownTop.id]
      : undefined
  if (
    !summary ||
    !(
      summary.summary ||
      [summary.summaryStatus, summary.assessmentStatus].some(
        (status) => status === 'pending' || status === 'error',
      )
    )
  )
    return null
  return (
    <section
      aria-label="Conversation summary"
      className="mx-4 mt-[15px] border-t border-border/60 pt-3"
      data-summary-conversation={shownTop.id}
    >
      <p className="text-xs leading-relaxed break-words text-muted-foreground">
        {summary.summary}
      </p>
      {(summary.summaryStatus === 'pending' || summary.assessmentStatus === 'pending') && (
        <p className="mt-1 text-[10.5px] text-muted-foreground/70" role="status">
          {summary.summaryStatus === 'pending' ? 'Updating summary…' : 'Assessing reply…'}
        </p>
      )}
      {(summary.summaryStatus === 'error' || summary.assessmentStatus === 'error') && (
        <p className="mt-1 text-[10.5px] text-muted-foreground/70" role="status">
          {summary.summaryStatus === 'error'
            ? 'Summary unavailable'
            : 'Assessment unavailable'}{' '}
          · retries after next reply
        </p>
      )}
    </section>
  )
}
