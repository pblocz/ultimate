import { PlusIcon } from 'lucide-react'
import { useEffect, useMemo } from 'react'
import {
  ParkedRuns,
  Provided,
  useAction,
  useConversations,
  useDocOf,
  useNow,
  useStore,
  useSystem,
  useTasks,
  useUiState,
  useUltimate,
  useViewport,
} from '@/sdk'
import type { ConversationSummary } from '@/sdk'
import { useOverview } from '@ultimate/ext/conversations/ui.tsx'
import { emptyMessages, MessagesDoc } from '@ultimate/ext/messages/ui.tsx'
import { SubagentFold, useCoordinator } from '@ultimate/ext/subagents/ui.tsx'
import {
  chatBusy,
  chats,
  DEFAULT_RECENT,
  isUnseen,
  landing,
  nextSeenAt,
  splitChats,
  splitPinned,
} from './chats.ts'
import { ConfigAction } from './refs.ts'
import { OrdinaryRow } from './row.tsx'
import { Section } from './section.tsx'
import { usePins, useShell, useSidebarState } from './state.tsx'
import { UnderRow } from '@ultimate/ext/conversations/ui.tsx'

/**
 * The ordinary conversation list at the sidebar's bottom: New conversation, the most recent chats directly below it
 * (up to `recent`, default 5, configurable in `settings.json`), and any older overflow tucked into a folded-by-default
 * "Conversations" section.
 */
export function OrdinaryConversations() {
  return (
    <Provided input={null} point={ParkedRuns}>
      {(parked) => <ChatList parked={parked} />}
    </Provided>
  )
}

function ChatList({ parked }: { parked?: ReadonlySet<number> }) {
  const { conversations, docked, list, log, now, overview, primary, seen, setSeen, shownId } =
    useChatRows(parked)
  const [pins] = usePins()
  // A pinned chat leaves the ordinary list, where it would show a second time.
  const { rest } = splitPinned(list, pins)
  const actions = useShell()
  const shownSummary =
    shownId === undefined
      ? undefined
      : (list.find((item) => item.id === shownId) ??
        conversations.find((item) => item.id === shownId))
  const seenUpdate = shownId === undefined ? undefined : nextSeenAt(shownSummary, seen[shownId])
  useEffect(() => {
    if (shownId === undefined || seenUpdate === undefined) return
    setSeen((previous) => {
      const next = nextSeenAt(shownSummary, previous[shownId])
      return next === undefined ? previous : { ...previous, [shownId]: next }
    })
  }, [shownId, shownSummary, seenUpdate, setSeen])
  const loadedAt = useSystem()?.extensions.find((extension) => extension.name === 'sidebar')?.server
    ?.loadedAt
  const config = useAction(ConfigAction, null, { on: [loadedAt] })
  const { recent, overflow } = splitChats(rest, config.data?.recent ?? DEFAULT_RECENT)
  const overflowIndicator = overflow.some((chat) => chat.busy)
    ? 'working'
    : overflow.some((chat) => isUnseen(chat, seen, shownId))
      ? 'unseen'
      : undefined
  const renderRow = (conversation: ConversationSummary) => (
    <div key={conversation.id}>
      <OrdinaryRow
        conversation={conversation}
        docked={docked}
        log={log}
        now={now}
        onOpen={() => actions.switchConversation(conversation.id)}
        overview={overview[conversation.id]}
        parked={parked?.has(conversation.id)}
        primary={primary}
        shown={conversation.id === shownId}
        unseen={isUnseen(conversation, seen, shownId)}
      />
      <SubagentFold conversation={conversation.id} />
      <UnderRow id={conversation.id} />
    </div>
  )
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
          {recent.map(renderRow)}
          {overflow.length > 0 && (
            <Section
              count={overflow.length}
              defaultOpen={false}
              id="conversations"
              indicator={overflowIndicator}
              label="Conversations"
            >
              {overflow.map(renderRow)}
            </Section>
          )}
        </>
      )}
    </nav>
  )
}

/**
 * What every chat row reads: the ordinary chats with their live busy state, the chat on show, the answers the user has
 * seen, the clock, and the fields a row adds to its own summary. The pinned group (`pinned.tsx`) and the ordinary list
 * both use it, so a chat reads the same in either place.
 */
export function useChatRows(parked?: ReadonlySet<number>) {
  // Opening a chat closes the phone overlay on the first click. Use its menu for Rename there.
  const docked = useViewport() !== 'phone'
  const conversations = useConversations()
  const overview = useOverview()
  const log = useDocOf(1, MessagesDoc) ?? emptyMessages
  const primary = useCoordinator()?.id
  const tasks = useTasks()
  const foreground = useMemo(
    () =>
      new Set<number>(
        Object.values(tasks?.tasks ?? {})
          .filter((task) => !task.background)
          .map((task) => task.conversationId),
      ),
    [tasks],
  )
  const list = useMemo(
    () =>
      chats(conversations).map((chat) => {
        const busy = chatBusy(chat.id, overview[chat.id]?.runState, foreground, parked)
        return busy === chat.busy ? chat : { ...chat, busy }
      }),
    [conversations, overview, foreground, parked],
  )
  // Beside another surface (Memory) no conversation shows, so no row is highlighted.
  const shownConversation = useStore((state) => state.view?.conversation.id ?? state.requested)
  const shownId = useUltimate().surface === 'agent' ? shownConversation : undefined
  const [seen, setSeen] = useSidebarState<Record<string, number>>('seen', {})
  const now = useNow(60_000)
  return { conversations, docked, list, log, now, overview, primary, seen, setSeen, shownId }
}

/** The ordinary chats this list claims for its rows (`conversations.listed`). */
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
