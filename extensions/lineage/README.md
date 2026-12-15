Lineage gives a project its branches, its notes and its memory. A branch forks a conversation for one feature or fix
and starts from its own prompt. Notes carry news between conversations without waking them. The project memory is kept
in conversation 1 and outlives every branch.

## Concepts

- **Branches.** A branch forks its source conversation at an entry and gets its prompt and images as its first input.
  A plain reset follows the fork, so the branch's model context holds only its instructions and its own prompt. The
  entries it forked stay in storage and stay readable. `lineage.branch` on the branch records `{ from, at, intent }`:
  the source conversation, the entry it forked, and the prompt. The branch is named by its starter's title (one line,
  at most 60 characters), else by the prompt's first 80 characters, until its summary names it.
  A source conversation gets one display-only `lineage.branched` entry, `{ branch, at, intent, images? }`. It is the
  only marker of the start, its model never sees it, and the branch does not store its own start.
  Agents start branches with the `branch` tool; the user starts one with the `startBranch` action
  ([The branch start](#the-branch-start)). Both call one method, `LineageApi.start`. A caller that only forks calls
  `LineageApi.branch`, and that branch needs no worktree and no Git repository.
- **Landings.** `lineage` owns the memory update of a landing, not the landing note: `workspaces` writes the note in
  conversation 1 and emits `workspaces.landing-noted` (`extensions/workspaces/README.md`), and it asks
  `LineageApi.landingMemory` for the memory update. `lineage` imports nothing of the coding flow.
- **Notes.** `note { to, text }` writes a `lineage.note` in conversation `to` without waking it; its model reads
  `Note from #N: …` with its next input. Note cards use the `--note` theme token.
- **Notify.** `notify { id, wake? }` waits until the target and its subagents are idle, then delivers `#id finished ·
  <title>` with its last own answer (at most 1500 characters): as a follow-up (`lineage.finished`), or with
  `wake: false` as a note. Calling again for the same id replaces the pending request; an answer already delivered
  waits for the target's next one.
- **Prompt.** A branch is told the conversation it forked and its intent. It is told that the project memory is kept
  in conversation 1 and is read with `memory`, and how to follow `#conversation/entry` breadcrumbs with
  `ultimate.entries(id)` and `ultimate.search()`. Other top-level conversations get the lookup guidance only; owned
  conversations such as subagents get nothing.
- **Compaction.** The `compact` tool runs the harness's compaction on the caller's conversation: older entries are
  summarized, recent entries stay verbatim, and `instructions` guide the summary. A branch's summary keeps its intent
  and its progress: decisions, changed files, verification, and what remains. The summary that lineage writes for
  @ultimate ends with the project memory. To correct a decision, change the project memory instead. Subagents keep
  Pi's default.

## The branch start

`lineage` has one start for every caller: the `branch` tool, the `startBranch` action of the Branch pill, the Backlog
dialog and the Git dialog, and `LineageApi.start` for another extension. The start resolves the coordinator, the folder
and the settings before the fork, and writes the branch, its coordinator, its isolation and its settings in one
transaction.

- **The tool.** `branch {prompt, title?, family?, path?, isolated?, images?, settings?}` forks the caller's conversation
  at the entry before the assistant message whose tool call starts it, so the branch does not store its own start. It
  records the caller as the branch's starter, and sends the prompt as the caller's `reply: false` message. Its result is
  `Branch #12 started in a worktree; message 5 sent.`, without a mode when the branch records none.
- **The user action.** `startBranch {text, starter?, path?, title?, isolated?, family?, thinkingLevel?, settings?}` is
  user-only. It forks the conversation `starter` names, else conversation 1, records `Started.by`, and admits the text as
  the branch's own first input before it answers. A `starter` that is a subagent or no conversation is refused before
  the fork. `branchDefaults {family?, thinkingLevel?}` answers the family, the model and the thinking level a branch
  started now would use; `branchFolders` lists the folders it can start in.
- **The coordinator.** A start configures the branch with the `coordinator` definition (`agents/coordinator.md`) and
  its family, on the model and thinking level the definition pins when its provider has a login here, else the current
  default. It labels the branch `coordinator`. `family` runs the coordinator on another family. `branch-work`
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
(`BranchSettings` in `api.ts`). Several extensions can register, one entry for each key:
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

`lineage.memory` on conversation 1 (`MemoryDoc` in `refs.ts`) holds up to 150 memories (`MEMORY_LIMIT`) by slug
(`^[a-z0-9][a-z0-9-]{0,47}$`): `{ kind: 'decision' | 'fact' | 'lesson', line, body, source?, updated }`, `line` one line
of at most 120 characters, `body` at most 2000, `source` a `#<conversation>/<entry>` breadcrumb. Every conversation of
the project reads this one memory.

- **Writing.** Every write goes through `applyMemoryOps` (`memory.ts`) as an all-or-nothing batch of
  `{op:'add', slug, kind, line, body, source?}`, `{op:'update', slug, …}` and `{op:'delete', slug}`, and it writes
  conversation 1. The deferred `remember {ops}` tool is the standing `ultimate` agent's only.
  User-only `forget {slug}` deletes one; `LineageApi.remember` serves other extensions.
- **Reading.** `memory {read?}`, offered to every agent, returns the index, one
  `slug [kind] — line (updated YYYY-MM-DD)` per memory, or with `read` one memory's body and source.
- **Landings.** Each landing (not one from conversation 1 itself) distils the project memory once, in a background
  task of conversation 1, and asks the summary model for memory ops: the landing note, the submitter's summary
  (`conversations.subject`) and every memory. It defaults to no ops, prefers updates to near-duplicates, deletes or
  rewrites what the landing replaced, and merges at the cap. Without a summary model nothing happens; a refused
  answer is asked once more, then left as a notice. The landing itself never fails on it. `workspaces` asks for it
  through `landingMemory`, and one submission is one update: a second call for it starts no second task.

Record durable decisions, facts, and lessons with `remember`, not with a `note` to @ultimate. Do not copy live settings or catalogue data into memory. If `codemode` is offered, use `ultimate.entries(id)` and `ultimate.search(text)` to read a conversation when you need its history.

On the first input in a project, record its purpose, commands, architecture, and current state as one `project-overview` memory if project memory is available. Keep the user's instructions verbatim. Split long instructions across numbered memories if necessary. Record relevant user preferences separately. Write one batch. If a batch is refused, correct it before you retry.

When `compact` is offered and the context is large or a phase ends, request compaction with any details to preserve. Then end the turn.

The **Memory** surface (`MEMORY_SURFACE` in `ui.tsx`, opened from the project bar's brain in the sidebar) shows the
project memory grouped into Decisions, Facts and Lessons, newest first, with a filter, the count, and the
`MemoryHeader` point. A row expands to its body and source; its trash icon calls `forget`. `useOpenMemory(slug?)`
and `MemoryChip` open it on one memory.

### Memory review

Use this procedure when the user asks for a project memory review. Ordinary chat does not require project memory.

The first memories are written by @ultimate with `remember` on its first input in a project. Later, a review branch @ultimate
starts reads the memory, the project context, old conversations, the code and `git log`, and fact-checks each memory:
still true, outdated (with evidence) or contradicted by a later decision. It proposes new ones with their source and
date. It never writes memory. It lists the add, update and delete ops, each with a short reason, and asks the user with `ask_user` which ops to apply. It sends the approved ops as a `Decisions:` block with `conclude {text, wake: true}`. @ultimate applies them with one `remember` batch.

## Actions

- `startBranch`, `branchDefaults` and `branchFolders` ([The branch start](#the-branch-start)). The first is user-only:
  agents have the `branch` tool.
- `forget {slug}` (above).

## Service and events

`host.need(LineageApi)` (`api.ts`, with the `Branch`, `BranchSettingsDoc` and `MemoryDoc` documents):

- `start({ from, text, title?, family?, thinkingLevel?, path?, isolated?, starter?, at?, settings?, deliver?,
  receipt? }, ctx)` → `{ id, mode? }`: the one branch start ([The branch start](#the-branch-start)).
- `branch({ from, prompt, at?, title?, images?, model?, thinkingLevel?, deliver?, receipt?, cwd?, setup? }, ctx)` →
  `{ id }`: the fork alone, for a caller that sets its branch up itself. `cwd` is the folder the branch works in
  (default: the project root). `receipt: { taskId, callId }` makes it replay-safe. `deliver: false` leaves the first
  input to the caller (the branch tool sends a message with `reply: false`). `setup(tx, id)` runs in the forking
  transaction, after the fork and before the branch's first input.
- `leaveNote(to, text, source?)` writes a note in conversation `to` without waking it.
- `remember(ops, ctx, now?)`: one memory batch, written in conversation 1; `memoriesOf(ctx)` reads the project memory.
- `landingMemory({ submission, from, at, note }, tx)`: inside the caller's transaction, one background task that
  distils the landing into the project memory, once per `submission`.
- `working(tx, id)`: whether the conversation works: a live run, queued input, a pending subagent reporter, a waking
  `notify` task, a busy subagent, or a submission the lander holds (from `lineage.branch-work`, filled by
  `workspaces`).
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

`lineage` owns the browser project tree and Branch mode. Its web facet registers the `sidebar` slot at order 100
(`sidebar.tsx`), the `composer.toolbar` folder picker at order -1 (`branchmode.tsx`) and the `Seen` overlay. It
provides `ultimate.composerModes`, the model target point (`models.target`) and `sidebar.unlisted` for conversation 1.

The tree draws the project bar, the Agents group shell and other standing-agent rows, In flight, subagent rows,
Earlier and Concluded, the summary line and `Seen`. It declares three web points:

- `lineage.ultimate-row`: @ultimate's row; `supercoordinator` fills it. The tree keeps drawing the
  `sidebar.under-ultimate` rows below it, also when `supercoordinator` is disabled.
- `lineage.lander-row`: a lander's row and its Landed fold; `workspaces` fills it. Without a provider the tree draws
  the generic standing row for a lander.
- `lineage.branch-row`: the worktree state of branch rows: the isolate badge, the commits and edits line, the
  `submitted` and `landing` state, the pending check, and the Workspace details and Review changes items;
  `workspaces` fills it. Without a provider branches show no worktree state.

The facet also keeps the Memory surface and its header point. The user talks to @ultimate in its own conversation
(its row in the project tree; on phones, the top-bar button); it reads the project memory and starts coordinator
branches. A branch's header and System lanes label it `branch · coordinator`. There is no manual creation page.

The conversation that a branch forked from shows the start as a quiet divider, `Branched → #<branch>`, which opens
the branch. It renders the `lineage.branched` entry and is never a model message. A received note, a finished
conversation and the wake-up after a compaction render as their own quiet cards.
