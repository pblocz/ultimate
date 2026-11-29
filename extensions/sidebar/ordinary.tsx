import { PlusIcon } from 'lucide-react'
import { useEffect, useMemo } from 'react'
import {
  cn,
  formatAgo,
  useAction,
  useConversations,
  useNow,
  useStore,
  useSystem,
  useUiState,
  useUltimate,
} from '@/sdk'
import type { ConversationSummary } from '@/sdk'
import { chats, DEFAULT_RECENT, isUnseen, landing, nextSeenAt, splitChats } from './chats.ts'
import { ConfigAction } from './refs.ts'
import { Section } from './section.tsx'
import { useShell, useSidebarState } from './state.tsx'

/** One ordinary conversation row in the sidebar: busy/unseen dot, title and relative activity age. */
function OrdinaryRow({
  conversation,
  shown,
  unseen,
  now,
  onOpen,
}: {
  conversation: ConversationSummary
  shown: boolean
  unseen: boolean
  now: number
  onOpen: () => void
}) {
  const latest = Math.max(conversation.inputAt ?? 0, conversation.answerAt ?? 0)
  const dotLabel = conversation.busy ? 'Working' : unseen ? 'New answer' : undefined
  return (
    <button
      aria-current={shown ? 'page' : undefined}
      className={cn(
        'mx-2 flex h-7 min-w-0 cursor-pointer items-center gap-1.5 rounded-md px-1.5 text-left outline-none focus-visible:ring-1 focus-visible:ring-ring',
        shown ? 'bg-sidebar-accent' : 'hover:bg-sidebar-accent/50',
      )}
      data-conversation={conversation.id}
      data-ui="ordinary-row"
      onClick={onOpen}
      type="button"
    >
      <span
        aria-label={dotLabel}
        className={cn(
          'size-1.5 shrink-0 rounded-full',
          conversation.busy
            ? 'animate-pulse-dot bg-brand'
            : unseen
              ? 'bg-amber-400'
              : 'bg-transparent',
        )}
        data-status={conversation.busy ? 'working' : unseen ? 'waiting' : undefined}
        role={dotLabel ? 'img' : undefined}
        title={dotLabel}
      />
      <span
        className={cn(
          'min-w-0 flex-1 truncate text-[13px]',
          conversation.title
            ? shown
              ? 'text-foreground'
              : 'text-foreground/85'
            : 'text-muted-foreground',
        )}
      >
        {conversation.title ?? 'Untitled conversation'}
      </span>
      {latest > 0 && (
        <span
          className="shrink-0 font-mono text-[10.5px] text-muted-foreground/80"
          title={new Date(latest).toLocaleString()}
        >
          {formatAgo(latest, now)}
        </span>
      )}
    </button>
  )
}

/**
 * The ordinary conversation list at the sidebar's bottom: New conversation, the most recent chats directly below it
 * (up to `recent`, default 5, configurable in `settings.json`), and any older overflow tucked into a folded-by-default
 * "Conversations" section.
 */
export function OrdinaryConversations() {
  const conversations = useConversations()
  const list = chats(conversations)
  const actions = useShell()
  // Beside another surface (Memory) no conversation shows, so no row is highlighted.
  const shownConversation = useStore((state) => state.view?.conversation.id ?? state.requested)
  const shownId = actions.surface === 'agent' ? shownConversation : undefined
  const [seen, setSeen] = useSidebarState<Record<string, number>>('seen', {})
  const shownSummary =
    shownId === undefined ? undefined : conversations.find((item) => item.id === shownId)
  const seenUpdate = shownId === undefined ? undefined : nextSeenAt(shownSummary, seen[shownId])
  useEffect(() => {
    if (shownId === undefined || seenUpdate === undefined) return
    setSeen((previous) => {
      const next = nextSeenAt(shownSummary, previous[shownId])
      return next === undefined ? previous : { ...previous, [shownId]: next }
    })
  }, [shownId, shownSummary, seenUpdate, setSeen])
  const now = useNow(60_000)
  const loadedAt = useSystem()?.extensions.find((extension) => extension.name === 'sidebar')?.server
    ?.loadedAt
  const config = useAction(ConfigAction, null, { on: [loadedAt] })
  const { recent, overflow } = splitChats(list, config.data?.recent ?? DEFAULT_RECENT)
  const overflowIndicator = overflow.some((chat) => chat.busy)
    ? 'working'
    : overflow.some((chat) => isUnseen(chat, seen, shownId))
      ? 'unseen'
      : undefined
  return (
    <nav
      aria-label="Ordinary conversations"
      className="flex flex-col gap-px border-t border-border/60 pt-2"
    >
      <button
        className="mx-2 flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-1.5 text-left text-[13px] text-foreground/85 outline-none hover:bg-sidebar-accent/50 focus-visible:ring-1 focus-visible:ring-ring"
        onClick={() => actions.runCommand('ultimate.new')}
        type="button"
      >
        <PlusIcon className="size-3.5 shrink-0" />
        New conversation
      </button>
      {list.length === 0 ? (
        <p className="px-4 py-1 text-[12px] text-muted-foreground">No conversations yet.</p>
      ) : (
        <>
          {recent.map((conversation) => (
            <OrdinaryRow
              conversation={conversation}
              key={conversation.id}
              now={now}
              onOpen={() => actions.switchConversation(conversation.id)}
              shown={conversation.id === shownId}
              unseen={isUnseen(conversation, seen, shownId)}
            />
          ))}
          {overflow.length > 0 && (
            <Section
              count={overflow.length}
              defaultOpen={false}
              id="conversations"
              indicator={overflowIndicator}
              label="Conversations"
            >
              {overflow.map((conversation) => (
                <OrdinaryRow
                  conversation={conversation}
                  key={conversation.id}
                  now={now}
                  onOpen={() => actions.switchConversation(conversation.id)}
                  shown={conversation.id === shownId}
                  unseen={isUnseen(conversation, seen, shownId)}
                />
              ))}
            </Section>
          )}
        </>
      )}
    </nav>
  )
}

/** The ordinary conversations, which the coding tree leaves to this list (`Unlisted`). */
export function useChatIds(): ReadonlySet<number> {
  const conversations = useConversations()
  return useMemo(() => new Set(chats(conversations).map((chat) => chat.id)), [conversations])
}

/** With no conversation selected, open the latest ordinary one; with none, the empty new-chat screen stays. */
export function OpenLatest() {
  const loaded = useStore((state) => state.shared !== undefined)
  const [chosen] = useUiState<number | null>('shell.conversation', null)
  const conversations = useConversations()
  const { switchConversation } = useUltimate()
  const target = landing(loaded, chosen ?? undefined, conversations)
  useEffect(() => {
    if (target !== undefined) switchConversation(target, { replace: true })
  }, [target, switchConversation])
  return null
}
