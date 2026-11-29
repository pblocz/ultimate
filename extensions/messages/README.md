# Messages

Durable messages between conversations, standing agents and the user. Built in and on by default.

The default conversation uses the primary sender colour. Old answers retain the address of the conversation that answered. The coding compact view and remote-project labels keep their coding meaning.

## Messaging

Three tools send messages. Each returns the message ID at once. There is no `message` tool.

| Tool            | Arguments                                     | Use                                                                                          |
| --------------- | --------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `agent_message` | `{ to, text, reply?: true, steer?, images? }` | Send to another conversation. Address it as `#123` or as a standing agent `@name`.           |
| `ask_user`      | `{ text, questions, images?, timeout? }`      | Ask the user structured questions; the call parks and resumes with the answer as its result. |
| `report_user`   | `{ text, images? }`                           | Write a one-way update to the user. It opens no question and starts no Inbox item.           |

Use a normal final answer for a normal chat reply. Automatic branch reports and landing cards keep their own routes.

- **Who may message whom.** `send.ts` checks permission in the admission transaction, also for Codemode calls.
  - The active standing coordinator and branches can use `ask_user` and `report_user`. `coding-workflow` supplies
    this rule through `messages.workflow` (`canMessageUser`).
  - An ordinary user-created chat can use `ask_user`. `questions` supplies this rule through
    `messages.user-question-permission`. The rule reads trusted records: the `chat` label, no owner, and no parent.
  - A subagent can send only to its parent. Its user-facing calls fail and go nowhere else.
  - Side chats, automation runs, and other owned conversations cannot reach the user. A side chat cannot use the
    permission of its main conversation.
  - Automation runs and other top-level conversations can send `agent_message` to any agent. Self-messages and unknown conversations are
    refused. With `coding-workflow`, tallies are also refused (use `note`). The workspaces lander takes no model input.
    An unknown standing name lists the valid ones.
- **Delivery.** An idle recipient wakes. A busy one gets a follow-up after its current run, or steering with
  `steer: true`. With `coding-workflow`, steering stays the default for @ultimate's messages. A message to a concluded
  conversation resumes it.
- **Answers.** With `reply` (the default) the recipient's final answer returns as a `board.reply`, steering the sender;
  an unanswered input returns a `failed` reply, or `stopped` when a person pressed Stop. Answer directly instead of
  messaging the sender: a reply-enabled message back to a sender whose message you have read and owe becomes that
  answer and ends your run. A message still queued is unread and never owed. `reply: false` is one-way: it wakes the
  recipient and returns nothing.
- **Images.** `images` forwards images from the sender's own conversation: `'latest'` takes the newest entry with
  images in the current turn (its input, or a tool result such as a screenshot since) and fails when there is none; an
  entry id names an older one. At most `maxImages`, each at most
  `maxImageBytes`. `branch` takes `images` for its first message too.

### `ask_user`: the answer as the call's result

`ask_user` sends a question card and then **parks**: the tool call holds no invocation, the run waits on it, and the
user's answer becomes the call's own result in the same turn, so the model acts on it immediately instead of in a later
run. A question from another extension's `messages.send` still ends that sender's turn and arrives as an input; the
fallbacks below cover a card whose call is gone.

- **The park.** `ask-user.ts` commits the card through `send()`, which also writes the message's park marker
  (`parked: { task, signalKey, deadline }`, `api.ts`) in the same transaction, and then returns a `ToolPark` sleeping on
  the signal `messages.question-answered` (`parked.ts`), keyed by the message ID, until that deadline. The marker and
  the signal key commit with the card, so a rerun after a restart asks once and `answer()` never races the wait.
- **The timeout.** `timeout` is optional whole seconds to wait for the answer: default 24 hours (`86400`), which is
  also the ceiling; the floor is 30 seconds (`30`). `parkTimeout()` turns it into the wait and refuses anything outside
  those bounds with the guided error. The same wait sets the park's `until`, the marker's `deadline`, and the expiry
  text.
- **The answer.** `answer()` and `dismiss()` still record the answer through `send()`; in that same transaction `send()`
  delivers the signal (`tx.signal()`) with the recorded text and each question's status (`answered`/`skipped`/
  `unanswered`), and then creates **no** delivery task: the answer is no new input. The call wakes, reads the signal
  (`api.readSignal()`), prefers the answer the board recorded, and returns it as its result.
- **The fallback.** A message without a marker, a call that ended or was stopped, or a signal that expired (the
  deadline came first) takes nothing: `tx.signal()` answers `closed` or `not_found`, and `send()` falls back to its
  today's path unchanged: the answer becomes the asker's input, as it does for every card posted through
  `messages.send`. A stopped call therefore never swallows an answer, and the card stays answerable after a timeout.
- **Timeouts.** A call whose deadline came first returns the expiry text, stating the timeout that call chose, and tells the
  model the card is still open: an answer there now arrives as a new input, not as that call's result.
- **Follow-ups while parked.** The tool round does not end while a call sits in it, and what arrives meanwhile does not
  cancel the park. What the model then sees depends on how the message is delivered:
  - **A message the user types** in the conversation is held behind the park and delivered in the same run once the call
    answers, dismisses or times out: the answer's result first, the user's message one entry later.
  - **A follow-up** (an automation's notification, another conversation's message) queues in `pi.inbox`
    (`mode: followUp`) and is delivered only when the **run** ends, not when the park settles: the parked turn never sees
    it, and the next run does. Nothing is lost, but a follow-up waits behind the park until the run ends. The parked
    turn sees that a card is blocking, nothing more.
  - A Stop still ends the park, and the answer then takes the fallback.
- **Codemode.** A script cannot wait, so `ask_user` fails there with a guided error before any card commits, saying so;
  ask outside the script. Codemode's own bridge (`extensions/codemode/server.ts`) still refuses a returned park, as the
  second line of defence.
- **Who can park.** A parked call assumes the user is present. Only conversations that can already reach the user can
  call `ask_user`; an owned conversation (a side chat, an automation run, a subagent) cannot, so it cannot park. Nothing
  ends a park but the answer, the dismissal, the timeout and Stop. An automated unblock is not built yet.

### Coding workflow notes and reports

The optional [coding workflow](../coding-workflow/README.md) supplies the branch rules below. Ordinary child notes stay
in `messages`.

**A one-way message to the conversation that started you is a note, and stopping with nothing under way is your
report.**

- **Notes.** A one-way message from a subagent to its parent, or from a branch to its starter (`board.started`), is
  written with `delivery: 'note'`: it starts no run; the recipient reads it with its next request.
- **Reports.** After each run of a branch, its final answer goes to its starter, unless it already returned as a reply.
  When nothing of the branch is under way (no run, queued input, busy subagent, pending submission or open
  reply-enabled message), it goes as a one-way message with `report: true`, which wakes the starter; otherwise as a
  note, since the branch will run again. A landing concludes the branch and wakes the starter itself, asking through
  the `workspaces.branches` point that `coding-workflow` provides (`starter`, `underway`).
- **Answers back down.** The primary agent's final answer goes to each branch whose reply or report was an input of
  that run (not concluded, not messaged in the run) with `routed: true`, so a weigh-in reaches the branch. The run's
  other inputs (the user's, another Ultimate's, a card) neither receive it nor keep it from a branch.
- **Results to the asker.** A branch started while its starter owed an agent an answer records it as `serves`; once the
  branch is concluded, the starter's final answer goes to that agent instead, another project's Ultimate included.
- **Everything else wakes:** reply-enabled messages and one-way messages from anyone who is not the recipient's child or
  branch.

Routing cannot loop: an answer to a routed answer is an `echo` and routes no further. A branch whose latest report or
reply came after @ultimate's latest message to it shows as `awaiting @ultimate`, as does one with a reply-enabled
message to @ultimate open; @ultimate messaging or concluding it clears that.

### Messages to the user

`ask_user` and `report_user` write a message to `user`. The message shows in the sender's transcript and starts no run.
`ask_user` parks until the answer (see above). `report_user` is one-way, and for @ultimate it is its answer: the run
ends without restating it, unless a reply-enabled message it has read is still open or a branch whose reply or report
the run read still waits for its answer: the run goes on to its final answer, which routing sends there. While a user's
message it has read is open, @ultimate's message to the user answers it and, with `questions`, stays open itself, so it
can ask one card after another.

An `ask_user` message stays open, and its sender shows as awaiting reply, until the user answers that
message: a Reply with `re` (the answer card or a typed Reply). The delivered input reads `Answer to message N:` before
the reply, so an asker with several cards open never guesses which one it answers; a spoken (voice) reply answers no
card while several are open. Dismissing it closes it with a one-way note to the sender. A branch's question also puts an attention pointer (`board.asked`) in @ultimate's conversation, and the user's
answer a `board.answered` note there; neither starts a run. A branch with an open question shows as `waits on you`.

`questions` (checked in `questions.ts`) render under the message as the questions extension's answer card; see
[Questions](../questions/README.md). While a sender has questions open, its next input is preceded by a `board.open`
line listing them; @ultimate's lists every open question to the user and names `settle`.

`/?conversation=<c>&message=<m>`, such as a notification's link, opens at that question while it is still open, as
`messages:open {conversation, message}` does; otherwise it opens the conversation.

## Ultimate and branches

Talk to `@ultimate` in its own conversation (its row in the coding workflow's project tree, below the ordinary conversations; on phones, the
top-bar button). It is the standing
orchestrator, not a coding worker. Model-facing text names standing senders `#12 (@ultimate)`, user replies `user`.

`branch { prompt, title?, root?, isolated?: true, images? }` (deferred; offered to definitions that name it) starts a
lineage branch from the explicit root, else the caller's tree root, else the only root, and sends the prompt as a
reply-enabled first message; it returns the branch and message ids. `title` (one line, at most 60 characters) names it
until its summary does. The branch runs the `coordinator` definition (instructions, pinned model and thinking when its
provider has a login, else the default model) with the caller's tools, labelled `coordinator`, and its caller is
recorded in `board.started`.

A branch's decisions go to @ultimate first, which weighs in; the branch then asks the user with a reply-expected message
with `questions` in its own conversation. Reports that need no answer use `reply: false`.

## Messages from other Ultimates

Earlier versions let one project's @ultimate message another project's @ultimate. That feature is removed; see
`plans/cross-instance-communication.md` in the outer repository for a possible future design. The log keeps old
messages: a sender of another instance shows as `@ultimate@<project> on <machine>` with a globe mark and a violet
accent. An answer still owed to such a message fails with a notice in the log, and no network call is made.

## Document and typed inputs

`Messages` (kind `board`, version 1) is exported on `ROOT_CONVERSATION_ID` as `{ messages: Message[]; next: number }`;
the log keeps the newest 300 items, and transcripts retain delivered inputs. `Message` is in `api.ts`: `from` and `to`
are a conversation id, `'user'` or, in old messages, `'remote'`; `state` is `sent`, `delivered`, `answered`, `dismissed`, `failed` or
`stopped`; `re`, `entry`, `answer`, `error`, `via`, `remote`, `report`, `questions` and `call` are optional.

- `board.message` data: `{ id, from, text, reply, delivery: 'steer' | 'followUp' | 'note', images?, remote? }`.
- `board.reply` data: `{ id, re, from, text, failed, stopped?, images? }`; `stopped` also sets `failed`.
- Each post emits `board.sent` `{ message, from, to, reply, steer }` (`MessageSent`), never the text; replies emit
  nothing.

## Actions and service

- `addresses({}) → { agents, conversations }`: resident names and descriptions, with an id once created, and up to 50
  recent top-level conversation summaries.
- `settle({ messageId, text, dismiss? }) → { id }`: from @ultimate's conversation or its side chat, settles the user's
  open question for them from what they said there. `text` is their answer (with `dismiss`, why it no longer matters);
  the reply records `via`, so the card reads "@ultimate answered for you". Refused for other callers and closed
  messages.

There is no user posting action: users type in a conversation or answer a card. `host.want(MessagesApi)` (`api.ts`)
exposes `send`, a one-way message from a conversation, and `answer`, the user's reply to an open message.

## Files

Server side, imported in one direction (`log`, `images`, `addresses`, `questions` → `delivery` → `send`):

- `server.ts`: wiring: the prompt section, hooks, thin actions and `MessagesApi`.
- `tools.ts`: the `agent_message`, `ask_user`, and `report_user` tools.
- `send.ts`: `send()`, validation, receipts, and turning a message to a sender you owe into that answer.
- `delivery.ts`: the `board.delivery` task, its `deliver` and `reply` phases.
- `addresses.ts`: resolving `to`, sender names, and a subagent's parent.
- `images.ts`, `questions.ts`, `log.ts`: forwarded images, questions and the `board.open` line, the bounded log.

`coding-workflow` owns `branch.ts` and `route.ts`, and emits the branch question events. `supercoordinator` owns the
passive `board.notice` task. Both use `messages.workflow` or `MessagesApi`; generic message files import neither.

`api.ts` and `refs.ts` are the contract; `caller.ts` is shared with the browser; the `.tsx` files are the UI.

## UI

There is no Messages surface: everything renders in transcripts. Every sender has a stable accent (`accent.tsx`).

- **Cards:** typed messages and replies render as compact cards with Source / Return navigation, showing reply or
  one-way and the delivery mode. An `agent_message`, `ask_user`, or `report_user` call renders as an outgoing card with its live state; a `branch` call as a
  branch-start card. Final answers name where they went, or "not sent".
- **Compact mode** (@ultimate's conversation): tool calls and thinking fold into “worked · N steps” rows, while
  messages, branch starts, workspace outcomes, setup cards and answers stay. Its messages to you are bubbles in its
  accent with the answer card beneath; one sent from codemode is a bubble too, under a quiet “sent with codemode” line.
  An answer routed back to branches folds to “replied to #id”.
