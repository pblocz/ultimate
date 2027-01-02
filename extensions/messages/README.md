# Messages

Durable messages between conversations, standing agents and the user. Built in and on by default.

The default conversation uses the primary sender colour. Old answers retain the address of the conversation that answered. The remote-project label keeps its coding meaning.

## Messaging

Read [`message-decisions`](skills/message-decisions/SKILL.md) for question cards and replies.
The tool descriptions keep the call requirements. The skill holds examples and the decision procedure.
Open questions and replies due enter as `board.open` notes, not persona text.

Three tools send messages. Each returns the message ID at once. There is no `message` tool.

| Tool            | Arguments                                               | Use                                                                                                |
| --------------- | ------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `agent_message` | `{ to, text, reply?, re?, steer?, images?, wake? }`     | Send to another conversation, or leave a note with `wake: false`. Address it as `#123` or `@name`. |
| `ask_user`      | `{ text, questions, images?, files?, timeout?, wait? }` | Ask the user structured questions; the call parks and resumes with the answer as its result.       |
| `report_user`   | `{ text, images?, files? }`                             | Write a one-way update to the user. It opens no question and starts no Inbox item.                 |

A final answer stays in its conversation. Subagents still report their final answers to their parents.

- **Who may message whom.** `send.ts` checks permission in the admission transaction, also for Codemode calls.
  - Every conversation except a subagent can use `ask_user` and `report_user`: @ultimate, branches, ordinary chats,
    threads and automation runs. This rule holds with or without the standing coordinator.
  - A subagent is a conversation in its owner's `Subagents` record. It can send only to its parent. Its user-facing
    calls fail and go nowhere else.
  - Automation runs and other top-level conversations can send `agent_message` to any agent. Self-messages and unknown conversations are
    refused. With the standing coordinator, tallies are also refused (leave a note with `agent_message {wake: false}`). The workspaces lander takes no model input.
    An unknown standing name lists the valid ones.
- **Delivery.** An idle recipient wakes. A busy one gets a follow-up after its current run, or steering with
  `steer: true`. With the standing coordinator, steering stays the default for @ultimate's messages. A message to a concluded
  conversation resumes it.
- **Notes.** `agent_message {to, text, wake: false}` leaves a note in another conversation without waking it: it writes
  one `lineage.note` entry there with `{ from, text }`, its model reads `Note from #N: …` with its next input, no run
  starts there, and the call answers `Left a note in #N.`. Its call id is the note's request id, so a repeated run
  writes one note. `to` takes `#id` or `@name` as other sends do. With `wake: false`, the call refuses `reply: true`,
  `steer: true`, `re`, `images` and `to: 'user'` before writing anything: a note expects no reply, has nothing to
  steer, is not a reply, is text, and the user is reached through `report_user`. The message tools are the only tools
  for notes: `note` and `notify` are retired.
- **Two note forms.** An agent's note through `agent_message {wake: false}` is a `lineage.note` entry, outside the
  message log: the landing card, the memory brief and older transcripts read that entry, and a note stays out of the
  message log. A subagent's `reply: false` message to its parent stays a `board.message` delivery note inside the log,
  because it is a message delivery. The stored entry names `lineage.note` and `lineage.finished` stay, and this
  extension's web facet renders their cards even while `lineage` is disabled.
- **Answers.** `reply: true` is the default except from a parent to its own subagent. It records an expected reply.
  The recipient answers with `agent_message {to, re: id, text}`. This closes the record, wakes the sender with
  `board.reply`, and does not end the recipient's turn. A message without `re` starts a new exchange. Use `reply: false`
  to send without recording an expected reply. `reply: true` (the default) needs a recipient that can answer with
  `agent_message`. A recipient that is not offered `agent_message` (for example a resident or persona chat whose `tools`
  list leaves it out) rejects such a message: `send()` fails and logs nothing. Use `reply: false` for it. A subagent's
  `reply: false` message to its parent is a passive note.
  An open record can also end without a reply, for example at conclusion or after two quiet periods.
- **Images.** `images` forwards images from the sender's own conversation: `'latest'` takes the newest entry with
  images in the current turn (its input, or a tool result such as a screenshot since) and fails when there is none; an
  entry id names an older one. At most `maxImages`, each at most
  `maxImageBytes`. `branch` takes `images` for its first message too.

### Shared park helper

`MessagesApi.park` (`park.ts`) is the shared park helper for a tool that asks the user on a card and waits for the answer. It posts the card with its park marker (`parked: { task, signalKey, deadline }`, `api.ts`) and the call id, refuses a wait in a Codemode script before any card goes out, resumes from the checkpoint after a restart, and returns a `ParkOutcome`: `waiting` with the `ToolPark`, `answered` with the message id and the recorded answer, or `timedOut` with the message id and the wait. `ask_user` runs on it and keeps its behavior, and `cli-permissions` uses it for `request_permission`. A caller that ends without an answer may close the card with `MessagesApi.dismiss`.

### `ask_user`: the answer as the call's result

`ask_user` sends a question card and then **parks**: the tool call holds no invocation, the run waits on it, and the
user's answer becomes the call's own result in the same turn, so the model acts on it immediately instead of in a later
run. A call with `wait: false` does not park: it returns at once and its answer arrives as a new input (see No wait
below). A question from another extension's `messages.send` still ends that sender's turn and arrives as an input; the
fallbacks below cover a card whose call is gone.

The schema lists only valid fields. A check before schema validation gives a targeted error if a question has a field that belongs on an option.

- **The park.** `park.ts` commits the card through `send()`, which also writes the message's park marker
  (`parked: { task, signalKey, deadline }`, `api.ts`) in the same transaction, and then returns a `ToolPark` sleeping on
  the signal `messages.question-answered` (`parked.ts`), keyed by the message ID, until that deadline. The marker and
  the signal key commit with the card, so a rerun after a restart asks once and `answer()` never races the wait.
- **The timeout.** `timeout` is optional whole seconds to wait for the answer: default 24 hours (`86400`), which is
  also the ceiling; the floor is 30 seconds (`30`). `parkTimeout()` turns it into the wait and refuses anything outside
  those bounds with the guided error. The same wait sets the park's `until`, the marker's `deadline`, and the expiry
  text.
- **No wait.** `wait` is optional and true by default, so every call that leaves it out parks as described above. With
  `wait: false` the call sends the same card through `send()` without the park option and returns at once, naming the
  message id. The card carries no park marker, which is the path of a card whose call is gone: the answer reaches the
  asker as an input reading `Answer to message N:`, and no second card is posted. `timeout` with `wait: false` is
  refused before any card goes out: a wait that does not happen has no duration to bound. The result says that an
  unanswered card is not approval, so the model continues only work that does not need the answer.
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
- **Codemode.** A script cannot wait, so `ask_user` with a wait fails there with a guided error before any card
  commits, saying so; the error names `wait: false`. A call with `wait: false` works there: the script asks, the card is
  posted, and the script continues. Codemode's own bridge (`extensions/codemode/server.ts`) still refuses a returned
  park, as the second line of defence.
- **Who can park.** A parked call assumes the user is present. Every conversation except a subagent can call
  `ask_user` and park. An automation run can also wait on a card. While the run waits, the automation skips its later
  fires, as for any run that is still running (`automations/scheduler.ts`). A call with `wait: false` holds nothing, so
  a run that asks that way ends its turn and the schedule continues. Nothing ends a park but the answer, the dismissal,
  the timeout and Stop. An automated unblock is not built yet.

### Branch messages

A branch and its starter exchange text with `agent_message` and `conclude`. A `reply: false` message from a branch
wakes its starter, and `agent_message {wake: false}` leaves progress for the next run without waking the starter. The
landing card wakes the starter with the report. Without a landing, `conclude {text, wake: true}` sends
the result and ends the branch. A branch shows `awaiting @ultimate` while its reply-expected message to @ultimate is open.

A branch can have no starter (`startBranch` without `starter`). It still asks the user with `ask_user`, and its
questions put a pointer in @ultimate's conversation. `conclude` ends it; its text goes nowhere. Its prompt has no lines
that name a starter.

The `beforeInput` hook lists delivered agent messages that still need an answer, next to the open questions to the user.
It does not change the system prompt. The watchdog nudges for overdue replies and closes records after a second miss.

### Messages to the user

`ask_user` and `report_user` write a message to `user`. The message shows in the sender's transcript and starts no run.
`ask_user` parks until the answer, unless it asks with `wait: false` (see above). `report_user` sends an update without
expecting an answer. It ends the turn unless there is a delivered message still owed a reply. Answer that message
explicitly with `agent_message {re}`.

**Files.** `report_user` and `ask_user` take `files`, a list of local paths, at most 20. A relative path resolves
against the conversation's folder; `~/` resolves against the home folder; an absolute path is read as written. Each
file registers with the core `files` registry as kind `send` in the message's commit, so the message and its records
commit together; a refused path fails the whole call with `files: <the registry's error>` and sends nothing. The
message keeps `{ handle, name, size, mimeType }` for each file, in order, and the tool result details keep the same
refs. A message bubble shows images and videos as media tiles and every other file as a row, each with its name, type
label, size and download control; the Inbox question pane shows the same list under the question. An image tile has an
`Open the image in a new tab` link beside Download; the link opens the inline handle URL `/api/files/<handle>` in a new
tab. A row's download control first calls the user-only `files.check` action.
When @ultimate reads an open message from the user, a message to the user still records the answer.

An `ask_user` message stays open, and its sender shows as awaiting reply, until the user answers that
message: a Reply with `re` (the answer card or a typed Reply). The delivered input reads `Answer to message N:` before
the reply, so an asker with several cards open never guesses which one it answers. Dismissing it closes it with a one-way note to the sender. A branch's question also puts an attention pointer (`board.asked`) in @ultimate's conversation, and the user's
answer a `board.answered` note there; neither starts a run. A branch with an open question shows as `waits on you`.

`questions` (checked in `questions.ts`) render under the message as the questions extension's answer card; see
[Questions](../questions/README.md). While a sender has questions open, its next input is preceded by a `board.open`
line listing them; @ultimate's lists every open question to the user and names `settle`.

`/?conversation=<c>&message=<m>`, such as a notification's link, opens at that question while it is still open, as
`messages:open {conversation, message}` does; otherwise it opens the conversation.

## Ultimate and branches

Talk to `@ultimate` in its own conversation (its row in the sidebar header; on phones, the
top-bar button). It is the standing
orchestrator, not a coding worker. Model-facing text names standing senders `#12 (@ultimate)`, user replies `user`.

`branch { prompt, title?, family?, path?, isolated?, images?, starter?, settings? }` (deferred; offered to definitions
that name it) starts a
lineage branch from the explicit root, else the caller's tree root, else the only root, and sends the prompt as a
`reply: false` first message; it returns the branch and message ids. It records its caller as the branch's starter,
unless `starter` names a standing agent by its `@name`; only a standing agent can be named. `title` (one line, at most
60 characters) names it
until its summary does. The branch runs the `coordinator` definition (instructions, pinned model and thinking when its
provider has a login, else the default model) with the caller's tools, labelled `coordinator`, and its starter is
recorded in `board.started`. Omit `isolated` to isolate the branch when the folder can be isolated, as the coordinator
definition asks; `true` requires a worktree and fails without one; `false` uses the shared folder. `path` names the
folder the branch works in, relative to the project root (see `extensions/lineage/README.md`). The result says
where the branch runs (`in a worktree of src`, `in the shared folder: <reason>`), and its card shows it.

Only the user decides: a branch asks the user each decision with `ask_user` in its own conversation. When a branch
sends a new `agent_message` to its starter, the tool result adds one line: "If this asks for a decision, ask the user
with ask_user instead." An answer with `re` and a message to any other recipient get no extra line.

## Messages from other Ultimates

Earlier versions let one project's @ultimate message another project's @ultimate. That feature is removed; see
`plans/cross-instance-communication.md` in the outer repository for a possible future design. The log keeps old
messages: a sender of another instance shows as `@ultimate@<project> on <machine>` with a globe mark and a violet
accent. An answer still owed to such a message fails with a notice in the log, and no network call is made.

## Document and typed inputs

`Messages` (kind `board`, version 1) is exported on `ROOT_CONVERSATION_ID` as `{ messages: Message[]; next: number }`;
the log keeps the newest 300 items, and transcripts retain delivered inputs. `Message` is in `api.ts`: `from` and `to`
are a conversation id, `'user'` or, in old messages, `'remote'`; `state` is `sent`, `delivered`, `answered`, `dismissed`, `failed` or
`stopped` or `unanswered`; `re`, `entry`, `answer`, `error`, `via`, `remote`, `questions` and `call` are optional.

- `board.message` data: `{ id, from, text, reply, delivery: 'steer' | 'followUp' | 'note', images?, remote? }`.
- `board.reply` data: `{ id, re, from, text, failed, stopped?, images? }`; `stopped` also sets `failed`.
- Each post emits `board.sent` `{ message, from, to, reply, steer }` (`MessageSent`), never the text; replies emit
  nothing.

## Actions and service

- `addresses({}) → { agents, conversations }`: resident names and descriptions, with an id once created, and up to 50
  recent top-level conversation summaries.
- `settle({ messageId, text, dismiss? }) → { id }`: from @ultimate's conversation, settles the user's open question for
  them from what they said there. `text` is their answer (with `dismiss`, why it no longer matters);
  the reply records `via`, so the card reads "@ultimate answered for you". Refused for other callers and closed
  messages.

There is no user posting action: users type in a conversation or answer a card. `host.want(MessagesApi)` (`api.ts`)
exposes `send` for messages from a conversation, `leaveNote(to, text, source?)` for a note without waking its target,
`answer` for the user's reply to a question, and `oneLine` for a question's text in one line without its Markdown
marks (a push body, a notice, a spoken line). `leaveNote` carries `NoteSource` (`from`, `source`, `data`, `requestId`);
`lineage`'s `conclude`, `workspaces`' landing note and `backlog`'s audit and close notes call it, so those notes no
longer depend on `lineage`.

`messages.posted` (`MessagesPosted`) is the point for the facts about an admitted message: `messages` calls it in the
admission transaction for a message to the user that expects a reply, and for an answer or a dismissal of one, each
with the message id. A system card reports nobody. This point does not belong to `messages.workflow`: an extension that
needs these facts fills `messages.posted` alone. `lineage` fills it, and publishes the branch question events for a
message that belongs to a branch.

## Files

Server side, imported in one direction (`log`, `images`, `addresses`, `questions` → `delivery` → `send`):

- `server.ts`: wiring: the prompt section, hooks, the open cleanup of retired `lineage.notify` tasks, thin actions
  and `MessagesApi`.
- `tools.ts`: the `agent_message` tool (with its `wake` option; `memory` wraps it while enabled), `ask_user`, and
  `report_user`.
- `notes.ts`: `leaveNote()` and `noteTo()`: the `lineage.note` entry of a note and the text its reader's model sees.
- `notes.tsx`: the note and finished cards, and the `agent_message {wake: false}` note call card.
- `send.ts`: `send()`, validation, receipts, file registration and matching explicit agent replies.
- `file-paths.ts`: the `files` paths resolved against the conversation folder or home, the 20-file limit, and the
  `files` parameter.
- `files.tsx`: the message files view (media tiles and file rows) and the row's checked download.
- `delivery.ts`: the `board.delivery` task, its `deliver`, `open`, and `reply` phases.
- `addresses.ts`: resolving `to`, sender names, and a subagent's parent.
- `images.ts`, `questions.ts`, `log.ts`: forwarded images, questions and the `board.open` line, the bounded log.
- `plain.ts`: the question and reply forms, pure: a message's first question in one line and a card's answer reply
  read per question by its number. The one-line text without Markdown marks, `plainText`, is the core helper in
  `lib/plain.ts`. The browser reads the question and reply forms through `ui.tsx`; server code reads the one-line form
  through `MessagesApi.oneLine`.

`lineage` owns `branch.ts` and emits the branch question events; `coding-workflow` owns `route.ts`. `supercoordinator`
owns the passive `board.notice` task, the @ultimate row and `messages.workflow`. All of them use `messages.workflow`, `messages.posted` or `MessagesApi`; generic
message files import none of them.

`api.ts` and `refs.ts` are the contract; `caller.ts` is shared with the browser; the `.tsx` files are the UI.

## UI

There is no Messages surface: everything renders in transcripts. Every sender has a stable accent (`accent.tsx`).
A row elsewhere shows the conversation state with `conversations/ui.tsx`'s `StateMark` and `lib/message-state.ts`'s
`settledState`: one icon or dot per state, and the words a row's state line uses.

- **Cards:** typed messages and replies render as compact cards with Source / Return navigation, showing whether a reply is expected and the delivery mode. An `agent_message`, `ask_user`, `report_user`, or `request_permission` call renders as an outgoing card with its live state; an `agent_message {wake: false}` call renders as the yellow `Note → #N` card without `expects reply`; a `branch` call as a
  branch-start card. Old `lineage.note` (plain, lander, finished and main) and `lineage.finished` entries keep their cards here, and old `note` tool calls show the generic tool card.
- **Points:** `questions` provides the open card on `messages.answers` and the answered card on `messages.answered`;
  messages renders either in place of its own text. A message that asked no question gets messages' own plain reply:
  the settled heading and the words the user sent. It is also the fallback when no extension provides the card. The
  transcript's input strip reads `messages` through the core `InputSummary` point (`ultimate.inputSummary`): `You` in
  the neutral row for a message from the user through the inbox or an ended answer card, and the sender address, the
  message card accent in fill, edge and label, the 14 px mail icon and the plain words for a message or reply from
  another conversation. Through the core `TurnAnchors` point (`ultimate.turnAnchors`, next to `InputSummary`),
  `messages` also makes a blocking `ask_user` question card a turn boundary of the input strip: the strip shows it from
  the card's top at the reading line onward, in the sender as the card names it, the card's accent in fill, edge and
  label, a 14 px question icon (`MessageCircleQuestionIcon`) in the accent, and one line of the first question's text
  without Markdown marks, or the first line of the message text when the card asks no questions. A call with
  `wait: false` and a call refused before any card showed give no anchor. The row is the same in every state its card
  renders in: open, including a stopped or timed-out call whose card stays open, answered and dismissed.
- **Messages to you:** a message to you is a bubble in its sender's accent, with the answer card beneath it.
