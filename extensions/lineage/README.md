Lineage gives a project its branches. A branch forks a conversation for one feature or fix and starts from its own
prompt. Notes belong to [messages](../messages/README.md) through `agent_message {wake: false}`, compaction belongs to
[conversations](../conversations/README.md), and the project memory belongs to [memory](../memory/README.md).

## Concepts

- **Branches.** A branch is one stream of interactive work, meant to be concluded. [Kinds of conversation](../../docs/architecture/conversations-and-branches.md#kinds-of-conversation)
  says when to use a branch and when to use another kind. A branch forks its source conversation at an entry and gets its prompt and images as its first input.
  A plain reset follows the fork, so the branch's model context holds only its instructions and its own prompt. The
  entries it forked stay in storage and stay readable. `lineage.branch` on the branch records `{ from, at, intent }`:
  the source conversation, the entry it forked, and the prompt. The branch is named by its starter's title (one line,
  at most 60 characters), else by the prompt's first 80 characters, until its summary names it.
  A source conversation gets one display-only `lineage.branched` entry, `{ branch, at, intent, images? }`. It is the
  only marker of the start, its model never sees it, and the branch does not store its own start.
  Agents start branches with the `branch` tool; the user starts one with the `startBranch` action
  ([The branch start](#the-branch-start)). Both call one method, `LineageApi.start`. A caller that only forks calls
  `LineageApi.branch`, and that branch needs no worktree and no Git repository.
- **Landings.** `lineage` does not own the landing history: `workspaces` writes the landing note in conversation 1,
  emits `workspaces.landing-noted` (`extensions/workspaces/README.md`), and asks `memory` for the project memory
  update. `lineage` imports nothing of the coding flow.
- **Notes and notify.** `messages` owns notes through `agent_message {to, text, wake: false}`: it writes the stored
  `lineage.note` entry without waking its target and answers `Left a note in #N.`. The `note` and `notify` tools are
  retired; the stored names `lineage.note` and `lineage.finished` stay, and `messages` renders their cards with
  `lineage` disabled. `messages` keeps the two note forms: an agent note is `lineage.note` outside the message log,
  while a subagent's `reply: false` message stays a `board.message` note in the log.
- **Compaction.** `conversations` owns the summary hook and the `lineage.woken` wake-up; the
  stored names `lineage.woken`, `lineage.woken-receipt` and `lineage.summary` stay. Its optional
  `conversations.compaction-brief` point ends @ultimate's summary with the project memory brief, filled by `memory`.
  With `memory` disabled there is no brief, and @ultimate wakes with the no-memory text.
- **Prompt.** A branch is told the conversation it forked and its intent. While `memory` is enabled it is also told
  that the project memory is kept in conversation 1 and is read with `memory`. Every top-level conversation is told
  how to follow `#conversation/entry` breadcrumbs with `ultimate.entries(id)` and `ultimate.search()`; owned
  conversations such as subagents get nothing.

## The branch start

`lineage` has one start for every caller: the `branch` tool, the `startBranch` action of the Branch pill, the Backlog
dialog and the Git dialog, and `LineageApi.start` for another extension. The start resolves the branch coordinator, the folder
and the settings before the fork, and writes the branch, its branch coordinator, its isolation and its settings in one
transaction.

- **The tool.** `branch {prompt, title?, family?, path?, isolated?, images?, starter?, settings?}` forks the caller's
  conversation at the entry before the assistant message whose tool call starts it, so the branch does not store its own
  start. It records the caller as the branch's starter, unless `starter` names a standing agent by its `@name`; only a
  standing agent can be named. It sends the prompt as the caller's `reply: false` message. Its result is
  `Branch #12 started in a worktree; message 5 sent.`, without a mode when the branch records none.
- **The user action.** `startBranch {text, starter?, path?, title?, isolated?, family?, thinkingLevel?, settings?}` is
  user-only; images arrive through the action call's `images` option (`ActionContext.images`), not in `args`. It forks
  the conversation `starter` names, else conversation 1, records `Started.by`, and admits the text and resolved images
  as the branch's own first input before it answers: a text block and the image blocks. The images are stored in the
  `lineage.prompt` task input (resolved images, not references) and written with the prompt. A `starter` that is a
  subagent or no conversation is refused before the fork. An image-only Branch draft fails with
  `Write what the branch should do` and starts nothing. Inside the forking transaction, after the branch is configured,
  the branch's own model checks the images against its `inputLimits`; over a limit fails with the model's limit message
  and creates no branch. `branchDefaults {family?, thinkingLevel?}` answers the family, the model and the thinking level
  a branch started now would use; `branchFolders` lists the folders it can start in.
- **The branch coordinator.** A start configures the branch with the `coordinator` definition (`agents/coordinator.md`) and
  its family, on the model and thinking level the definition pins when its provider has a login here, else the current
  default. It labels the branch `coordinator`. `family` runs the branch coordinator on another family. `branch-work`
  (`skills/branch-work/SKILL.md`) is how a branch runs. Both come with this extension.
- **The settings.** Other extensions add optional values to a start through the `lineage.branch-settings` point
  ([Branch settings](#branch-settings)). The starter of a start without one comes from the optional
  `lineage.branch-starter` point ([Branches without a starter](#branches-without-a-starter)).
- **The replay.** A tool call records the branch it made under its task and call id, and records where that branch runs
  in the branch document. A second run of the call answers with the same branch and the same mode, from the record of
  the forking commit: it reads no checkout. A branch that kept the shared folder reports the same reason. A branch
  forked before `lineage` recorded an outcome has none, and a retried call then names the branch and no mode.

### Where a branch runs

Starting a branch is an agent strategy; a checkout is a development strategy. A start asks for isolation through
`ultimate.persona-application` (`shared/persona-application.ts`) with the `branch-start` kind, inside the forking
transaction: the fork, the coordinator configuration and the isolation request commit together, or not at all. The requirement
comes from, in order:

1. the call's `isolated`: `true` is `worktree`, `false` is `none`;
2. the coordinator definition's `isolate` setting;
3. the provider's default.

`workspaces` gives an omitted requirement a worktree when the project can be isolated, and otherwise leaves the branch in
the shared folder with the note `Shared folder: <reason>`. An explicit `worktree` never falls back: without a provider it
fails with `Worktree isolation is not available` before anything is written, and in a folder that cannot be isolated it
fails with that reason. `isolated: false` keeps a branch in the shared folder, also in a Git project. The outcome is
the branch document's `mode`: `{ isolated, reason?, folder? }`. It is the decision of the forking commit: a checkout
that the provider cannot prepare afterwards changes neither the record nor what a retried call reports.

`path` names the folder a branch works in, resolved against the project root (`~/` and absolute paths too); without it,
the project root. The branch forks with that folder as its `cwd`, and the persona point receives that folder, so
isolation happens in the folder's own repository: a subfolder of the project's repository gets a checkout of the project,
opened in that subfolder; a submodule or another repository gets a checkout of that repository, its own lander and its own
landing. The project's settings guide every branch: the project's `folders` setting (`docs/settings.md`) lists the folders
outside the project root that a branch can name, and gives the setup, checks and push of a repository other than the
project's. A folder outside the project root that `folders` does not hold, or a path that is not a folder, fails before
anything is written. The mode names the folder when it is not the project root: `in a worktree of src`,
`in the shared folder src: <reason>`.

`lineage` does not need `workspaces`: a shared branch has no `workspace` tool, no submit step and no landing, and
finishes with `conclude`. Without a provider of `lineage.branch-work`, `LineageApi.working` sees no submission and
`LineageApi.queued` answers no ids.

### Branch settings

Other extensions add optional parameters to a branch start through the `lineage.branch-settings` point
(`BranchSettings` in `api.ts`). It is a [kind registry](../../docs/extensions/registries.md). Several extensions can register, one entry for each key:
`register({ key, text, parse, apply? })` returns a remover, and a second registration of a key throws. Register in
`host.onOpen`, so the entries exist before the harness resumes interrupted calls, and call the remover in `host.onClose`.
The list lives in a host resource, so a reload of this extension keeps it; a harness release empties it, and each
`onOpen` registers again. A remover called after that does nothing.

`branch {settings: {task: 'ULT-1'}}` and `startBranch {text, settings}` take the values by key. The `settings`
parameter's description lists each registered entry as `<key>: <text>`, written on each agent resolution by a wrap of
the tool; without entries it says that no settings are available. A start runs in this order:

1. A key that no extension registered fails the call with `Unknown branch setting: <key>`, before anything is written.
2. Each entry's `parse` gets the value from the call, before the fork and outside its transaction. It returns the value
   to record, or throws and the call fails with its message.
3. In the forking transaction, after the coordinator configuration: an entry removed since its `parse` fails the start
   with `Unknown branch setting: <key>`. Else the parsed values go to the branch's `coding-workflow.settings` document
   (`BranchSettingsDoc`), each entry's `apply` runs, and `coding-workflow.branch-started` (`BranchStarted`,
   `{ branch, settings }`) is emitted. A throw from `apply` rolls back the whole start.

`apply` runs after the fork's first table write, so it can use only documents and `emit`: a table read throws.
`parse` can read external state, such as a task in a ledger. Put writes to external state in a `host.react` reactor on
`BranchStarted`, after the fork commits. Do not make those writes in `parse` or `apply`.
A start without settings writes no document and emits no event. The result names the raw values after the mode,
`Branch #12 started in a worktree; settings: task ULT-1; message 5 sent.`: a string as it is, another value as compact
JSON, several keys separated by `, `. The branch card shows them on one muted line under its header.

### Conclude

`conclude {text?, wake?}` ends the calling branch's turn and stops its work, including subagents, reporters and
previews. `text` goes to the branch's starter: with `wake: true` as a message that resumes it, and without it as a
note that waits for its next input. A branch with no starter sends nothing, and the call only ends the work. A later
message resumes a concluded branch. To follow up on a concluded branch's work, its starter messages it instead of
starting a new one.

### Branches without a starter

The `Branch` document marks a branch, not the starter record (`Started.by`): the record only names who gets told. A
branch with no starter keeps every branch behaviour: it shows in the branches section, `conclude` concludes it, its
questions to the user put a pointer in @ultimate's conversation, and the watchdog gives it the stale card. Its prompt
keeps the lines that name nobody. Only the quiet wake and the lines that name the starter need one.

Without `starter`, the branch forks conversation 1, and the optional `lineage.branch-starter` point (`BranchStarter`)
names its starter in the forking commit: `starter(tx)` reads only documents, because the fork has already written a
table, and opens no conversation. `supercoordinator` implements it with @ultimate's bound conversation. Without a
provider, or without a bound conversation, the branch has no starter.

## Project memory

The [memory](../memory/README.md) extension owns the project memory, its `memory` and `remember` tools, the user's
`forget` action, the landing distillation and the Memory surface. `lineage` reads the memory only through
`MemoryApi` while `memory` is enabled, and falls back to a branch prompt without the memory line when it is disabled.
The compaction brief, the `agent_message` memory advice and the memory block of @ultimate's summary belong to
`memory` and `conversations`.

## Actions

- `startBranch`, `branchDefaults` and `branchFolders` ([The branch start](#the-branch-start)). The first is user-only:
  agents have the `branch` tool.

## Service and events

`host.need(LineageApi)` (`api.ts`, with the `Branch` and `BranchSettingsDoc` documents):

- `start({ from, text, images?, title?, family?, thinkingLevel?, path?, isolated?, starter?, at?, settings?,
  deliver?, receipt? }, ctx)` → `{ id, mode? }`: the one branch start ([The branch start](#the-branch-start)).
- `branch({ from, prompt, at?, title?, images?, model?, thinkingLevel?, deliver?, receipt?, cwd?, setup? }, ctx)` →
  `{ id }`: the fork alone, for a caller that sets its branch up itself. `cwd` is the folder the branch works in
  (default: the project root). `receipt: { taskId, callId }` makes it replay-safe. `deliver: false` leaves the first
  input to the caller (the branch tool sends a message with `reply: false`). `setup(tx, id)` runs in the forking
  transaction, after the fork and before the branch's first input.
- `working(tx, id)`: whether the conversation works: a live run, queued input, a pending subagent reporter, a busy
  subagent, or a submission the lander holds (from `lineage.branch-work`, filled by `workspaces`).
- `queued(tx)`: the conversations with a submission in the lander queue, in queue order; empty without a provider of
  `lineage.branch-work`.

The forking commit emits `lineage.branched` `{ id, from, at, intent, title? }` (`Branched` in `api.ts`).

### Events

- `lineage.branched`: a branch forked from `from` at `at` for `intent` ([Concepts](#concepts)).
- `coding-workflow.branch-started` `{ branch, settings }`: a branch started with settings ([Branch settings](#branch-settings)).
- `coding-workflow.branch-question-asked` `{ branch, question }`: a branch posted a question that expects a reply.
- `coding-workflow.branch-question-resolved` `{ branch, question, response, outcome }`: the user answered or dismissed it,
  and `response` is the answer's message id. A conversation that is no branch emits neither question event.

The four events keep the names they were stored under. `lineage` fills the `messages.posted` point of `messages`
for the two question events: `messages` calls it with each message it admits, except a card no agent asked for, and
`lineage` publishes the fact when the message is a question a branch asked, or an answer or dismissal of one.

## UI

`lineage` owns the branch rows, In flight, the Earlier and Concluded lists and Branch mode. Its web facet registers
two sidebar contributions (`sidebar.tsx`): `lineage.in-flight` in `sidebar.main` and `lineage.history` in
`sidebar.footer`. It also registers the `composer.toolbar` folder picker at order -1 (`branchmode.tsx`). It provides
`ultimate.composerModes` and the model target point (`models.target`). Branch mode appears in the composer of each
standing agent whose definition has the `branch` tool, the coordinator included, and not in another conversation or a
docked composer. Its Branch folder picker shows under the same condition. Branch mode sends the draft's text, folder,
family and thinking choices, and its uploaded image references in the action call's `images` option (omitted without
images). An image-only Branch draft sends empty text and the references, and `startBranch` refuses it with
`Write what the branch should do`, keeping the draft and images. A branch start with images over the branch model's
image limits fails with the model's limit message and creates no branch.

In flight lists the open branches, each with its subagent list and fold under the branch row (the branch mode of the
`subagents` fold, described in [the subagents README](../subagents/README.md#sidebar-and-points)) and
`conversations.under-row` rows below that. Earlier and Concluded list every other top-level conversation that no
section claims through `conversations.listed`, except conversation 1. A branch shows only in In flight, Earlier or
Concluded, never nested under another conversation row.
It declares the web point:

- `lineage.branch-row`: the worktree state of branch rows: the isolate badge, the commits and edits line, the
  `submitted` and `landing` state, the pending check, and the Workspace details and Review changes items;
  `workspaces` fills it. Without a provider branches show no worktree state.

The sidebar title row belongs to `sidebar` and its memory button belongs to `memory` (`memory.button`). The user
talks to @ultimate in its own conversation (its row in the sidebar header, contributed by `supercoordinator`; on
phones, the top-bar button); it reads the project memory and starts branches. A branch's header and System lanes label
it `branch · coordinator`. There is no manual creation page.

The conversation that a branch forked from shows the start as a quiet divider, `Branched → #<branch>`, which opens
the branch. It renders the `lineage.branched` entry and is never a model message. Received notes and finished
conversations render as `messages` cards, and the wake-up after a compaction renders as a `conversations` divider.
