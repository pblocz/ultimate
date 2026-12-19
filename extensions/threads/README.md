# Threads

A thread is an ordinary conversation forked at a message of another conversation. The user opens one to follow a tangent
beside the conversation it came from: the source stays usable, the thread has its own composer in the right panel, and a
line under the source message leads back to it.

A thread has no lifecycle of its own. It is not a coding branch: it has no intent, no worktree and no branch coordinator.
[Kinds of conversation](../../docs/architecture/conversations-and-branches.md#kinds-of-conversation) says when to use a
thread and when to use a branch. The
ordinary conversation actions apply. The panel's close X concludes it, and its reports reach it directly, because nothing
rewrites the starter of what it starts.

## Storage

The extension keeps no document. A thread is a conversation with:

- the metadata label `thread` and the title `Thread`, which the ordinary summary pipeline may replace;
- the fork origin `branchOf: {conversationId, at}` that `forkConversation` writes, where `at` is the message and the tool
  results that close it;
- one hidden `conversations.identity` entry, read before its first input, that says it is a thread of its source and that
  the source keeps running.

The concluded conversations (`ext.conversations.concluded`) say which threads are closed.

## Action

`StartAction` (`start`, `refs.ts`) is user-only. The caller's conversation is the source; `at` is a message of it, and
without `at` the action forks at the source's last finished answer, or at its newest complete message entry when there
is no finished answer. A message entry is complete when each tool call it makes has a tool result after it. While a
question card is parked, that entry is the message before the card, and the card stays open and unchanged. `text` and
the resolved images from the action call's `images` option (`ActionContext.images`) become the thread's first input,
submitted by the durable `threads.start` task after the fork commits: a text block when the text is not empty, then the
image blocks in order, or only the image blocks for an image-only draft. The task stores the resolved images, not the
references. Before the fork commits, the thread's model (the source conversation's model that the fork copies) checks
the images against its `inputLimits`; over a limit fails with the model's limit message and creates no thread. A thread
refuses to start a thread. The action reads the conversation's metadata label `thread` and refuses it, because a thread
of a thread would nest without end and its line would stop naming one thread.

## UI (`web.tsx`)

- **The line** (`entries`, for `pi.user`, `pi.assistant` and `board.message`): a line under the message a thread was forked
  at, reading `Thread · <title>`, `· replying…` while the thread works and `· closed` once it is concluded. It is the only
  trace of a thread in its source. A thread's fork origin is the entry that closes its message, which is a tool result when
  the message called tools, so `threadsByMessage` matches each origin to the message before it.
- **The message action** (`messageActions`): the thread icon sits in a message's hover actions, always shown on a touch
  screen. A click forks a thread at once at that message, or opens the thread the message already has.
- **The panel** (`panels`, `tab: false`): the application's right panel, opened with `openPanel('threads')`, holding the
  thread's transcript and composer in a `ConversationScope`. Its header names the thread and its source and carries the
  close X. On a narrow screen the panel is the drawer the shell already draws. The open thread is the durable UI state
  `ext.threads.open`, so a reload reopens the same thread.
- **The composer mode** (`ComposerModes`): `Thread` follows `Normal` in a conversation's composer, never in a thread's own
  composer. Its send forks a thread at the source's last finished answer, or at its newest complete message entry when
  there is no finished answer (while a card is parked, the message before the card; the card stays open). It passes the
  draft's text and uploaded image references to `start` (the action call's `images` option, omitted when there are no
  images), posts the draft as the thread's first message and opens the panel. An image-only draft starts a thread whose
  first input holds the image blocks and no text block. A start with images over the thread model's limits fails with
  the model's limit message and creates no thread.
- **Sidebar rows** (`conversations.under-row`): an open thread is a row under its source's own row, in the ordinary chat list,
  the pinned list, the header rows and In flight. The two-bubble icon is in the brand colour, then the title, then the age, at most
  three rows and then `+N more`. A concluded thread leaves the list.
- **Claimed conversations** (`conversations.listed`): every thread, and every stored side chat of the earlier design, is named here, so no
  section draws one as a branch, in In flight, in Earlier or in Concluded.

`logic.ts` holds the parts the tests exercise without a store: `unlistedIds`, `threadsBySource`, `threadsByMessage`,
`lineText`, `showsEnd`, `rowWindow`, `messageCalls`, `resultCalls` and `isCompleteMessage`. It is browser-safe.

## Tests

- `test/threads.test.ts`: the action over the real harness, for the fork origin (a plain answer and one that calls tools),
  a send without `at` preferring the newest finished answer when one exists, the fallback when there is no finished answer
  (at the newest complete message entry, the message before a parked `ask_user` card, which stays open, and a message in
  an older scan page), the finished answer that still wins when a complete message and a parked card follow it, a
  branch with only inherited messages refusing as no finished turn, the four sources and the refusal, and a send's fork
  point and stored input.
- `test/web/threads.test.ts`: the panel, the line in its three states, the message action, the composer mode, the sidebar
  rows and the close, on the real store.
