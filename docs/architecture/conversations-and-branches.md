# Conversations and branches

A conversation keeps its own history. A branch starts a new conversation from a point in an existing history. A Git worktree gives that conversation a separate checkout of files. A branch does not need a worktree: separate history does not require separate files.

## Kinds of conversation

Every conversation is the same kind of record. Its kind comes from how it started. The metadata `label` records that start, not the current state of the conversation.

| Kind           | Label                                           | What it is for                                                                                                                                                                                                                                                                                                                                                                                                                                                | Who it talks to                                                | How it ends                                                                                                                | Owner doc                                                                          |
| -------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Ordinary chat  | `chat`                                          | Work that the user starts and leads directly. A new chat starts with the core's default persona `assistant` (`agents/assistant.md`), which the core names as `lineage` names `coordinator`: a new chat needs the `branch` tool, so it loads `branch` and `remember` and denies `workspace`. The user selects a persona with the **Persona** button; `definition: null` and **No persona** give none. A user or project `assistant.md` replaces or extends it. | The user. It can message the user and any agent.               | The `conclude` action concludes it, and the next input resumes it. **Clear conversation** starts a new chat.               | [Subagents: Personas](../../extensions/subagents/README.md#personas)               |
| Standing agent | `agent`                                         | A permanent `@name` address for one role. @ultimate is the standing coordinator.                                                                                                                                                                                                                                                                                                                                                                              | The user, and every agent at its `@name` address.              | It does not end: the `conclude` action refuses it. **Clear conversation** moves its `@name` address to a new conversation. | [Subagents: Standing agents](../../extensions/subagents/README.md#standing-agents) |
| Branch         | `coordinator`                                   | One stream of interactive work with its own intent, which is meant to be concluded.                                                                                                                                                                                                                                                                                                                                                                           | The user directly, and its starter.                            | A landing or the `conclude` tool concludes it. A later message resumes it.                                                 | [Lineage](../../extensions/lineage/README.md#concepts)                             |
| Thread         | `thread`                                        | A tangent beside a conversation, with the history of that conversation up to the fork point. Only the user starts one.                                                                                                                                                                                                                                                                                                                                        | The user, in the right panel.                                  | The close X of the panel concludes it.                                                                                     | [Threads](../../extensions/threads/README.md)                                      |
| Subagent       | The definition name, or the `label` of the call | One bounded brief, with one answer to its parent.                                                                                                                                                                                                                                                                                                                                                                                                             | Only its parent. It cannot message the user.                   | It gives its answer to its parent. `subagent stop` stops it. The `conclude` action refuses it.                             | [Subagents](../../extensions/subagents/README.md#the-subagent-tool)                |
| Automation run | `automation`                                    | The work of one fire of an automation with the `conversation` action, or the context of one `codemode` script with no prompt. No person starts it.                                                                                                                                                                                                                                                                                                            | The user and any agent.                                        | The run records its outcome at the first answer, or when the script ends. The conversation stays readable.                 | [Automations](../../extensions/automations/README.md#the-kinds-that-ship)          |
| Lander         | `lander`                                        | The only path to the target branch of a project. Code runs it, not a model.                                                                                                                                                                                                                                                                                                                                                                                   | Nobody: it refuses every input. It writes the landing reports. | It does not end: it is marked standing.                                                                                    | [Workspaces: Lander](../../extensions/workspaces/README.md#lander)                 |
| Landing audit  | `landing-audit`                                 | The check of the submits of one branch against its ledger task, for the `backlog.audit` gate.                                                                                                                                                                                                                                                                                                                                                                 | Only the gate, which reads its answer.                         | One audit serves every submit of its branch, and stays under that branch.                                                  | [Backlog](../../extensions/backlog/README.md#the-record-on-the-task)               |

A `codemode` automation run holds one assistant entry that the automation wrote, not a model. The entry carries the single `codemode` call of the script, and the run settles from its result. Code also writes display entries and user-role notes, but this is the only case where code writes an entry in the assistant role. A new case is a design question for the user.

## A paused conversation is not an ended one

A paused conversation stays open. The kill switch of the `pause` extension stops the conversation's run, its subagents, processes and previews, drops its queued inputs and holds it until the user resumes it. It does not conclude the conversation, does not hide it under Concluded and does not release its checkout; the conversation stays usable and keeps its worktree. The host `Pause` is not the same: it holds the whole host, kills nothing, and `Play` releases it. `Conclude` ends the conversation, releases its checkout and stops its previews; a message resumes a concluded conversation. The kill switch leaves a conversation that is paused, with its transcript, rows and work in place. See [Pause](../../extensions/pause/README.md#the-conversation-kill-switch).

## Which kind to use

Use the kind whose purpose matches the work. Do not make one kind do the work of another kind. These principles apply to the choice:

- **A branch is one stream of interactive work, meant to be concluded.** The stream is one subject, its plan, its review, and the follow-ups that use the context of the branch. A follow-up on concluded work goes to the same branch, because a message resumes it. Other work goes to a new branch or to the standing coordinator. The [`branch-work`](../../extensions/lineage/skills/branch-work/SKILL.md) skill gives the test: does the context of this branch make this work better?
- **Use a branch when the user takes part in the work.** Examples are an assessment, decisions on question cards, a review, or a preview approval. A branch talks to the user directly.
- **Use a subagent for a bounded brief that the parent can check without the user.** The work is bounded, independent, easy to verify, and worth the handoff. The parent keeps the requirements, the approach and the final verdict. A subagent cannot ask the user.
- **Use an isolated subagent for one bounded code change inside larger work.** A subagent with `isolate: worktree` changes code in its own checkout. Its parent checks the commits and lands them into the parent's checkout with `subagent land`.
- **Use a branch when the code change is the work.** A branch submits its checkout to the lander with `workspace submit`, and the landing concludes the branch.
- **Use a thread for a tangent that needs the current context.** A thread keeps the history up to its fork point and leaves the source unchanged. Use a branch instead when the work needs its own intent, its own checkout, or a context without the earlier history.
- **Use an ordinary chat for direct work outside a coordinated flow.** The user leads it and selects its persona.
- **Use an automation run for work that must start without a person**, on a schedule or on an event.

## Coordinators and starters

The word "coordinator" has two meanings. Use the full name each time.

- **Branch coordinator.** The agent that runs a branch. Every branch start configures the branch from the `coordinator` definition (`extensions/lineage/agents/coordinator.md`) and gives it the label `coordinator`. `lineage` owns it.
- **Standing coordinator.** The standing agent that `SubagentsApi.coordinator` names. The optional `supercoordinator` extension supplies it as @ultimate. It belongs to the agentic flow, not to the coding flow.
- **Starter.** The conversation that receives the updates of a branch. The starter is a separate record from the branch. It is often the standing coordinator, and a branch can have no starter ([Why the boundaries matter](#why-the-boundaries-matter)).

## Who owns each part

| Part               | Responsibility                                                                                                                                                               |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lineage`          | Starts the branch, forks the source into it, applies its isolation, and draws the In flight and Earlier/Concluded lists, the branch rows and Branch mode.                    |
| `memory`           | Owns the project memory kept in conversation 1, the `memory` and `remember` tools, the landing distiller and the Memory surface.                                             |
| `coding-workflow`  | Keeps the coding agents, skills and prompt rules of the coding flow.                                                                                                         |
| `workspaces`       | Supplies Git worktree isolation, integrates submitted changes into the target repository, and draws the lander row, the Landed fold and the landing mark.                    |
| `sidebar`          | Owns the sidebar column and its three sections, the title row, the pinned chats, the ordinary chat list and `sidebar.layout`.                                                |
| `conversations`    | Owns the summary line, the rows under a conversation row (`conversations.under-row`) and the claimed conversations (`conversations.listed`).                                 |
| `supercoordinator` | Names the standing coordinator as the starter and owns its row and `messages.workflow`. The starter receives updates but does not define whether a conversation is a branch. |

## How a branch starts

A branch forks the conversation it is started from. The `branch` tool forks the conversation of its caller at the
entry before the assistant message whose tool call starts it. The branch therefore does not store its own start: the
entry that holds the tool call, and its answer, stay in the source conversation. The `branch` tool records its caller
as the branch's starter unless `starter` names a standing agent by its `@name`; only a standing agent can be named. The
user-only `startBranch` action
forks the conversation that it names as its `starter`, else conversation 1.

The tool and the action call one method, `LineageApi.start`. That start selects the coordinator, resolves the folder
and parses the branch settings before the fork, and writes the branch in one transaction. A caller that only forks,
such as a test fixture, calls `LineageApi.branch`, which is the plain fork.

A start that runs again reports the branch it made and where that branch runs, from the record of the forking commit.
The start writes the isolation outcome in the branch's `lineage.branch` document as `mode`, so a retried start reads
no checkout. A branch forked before the outcome was recorded has none: a retried start then names the branch and no
mode, and it never claims the shared folder.

A plain reset follows the fork in the branch's own history. The branch's model context therefore holds only its
instructions and its own prompt. The entries it forked stay in storage and stay readable. A later conversation reads
them with `ultimate.entries(id)` or `ultimate.search()`.

The source conversation gets one display-only `lineage.branched` marker, `{ branch, at, intent, images? }`. It names
the branch and its intent for the reader, and the model never sees it.

The project memory does not travel with the fork. The `memory` extension keeps it in conversation 1, and while
`memory` is enabled every conversation of the project reads it with the `memory` tool. A branch's system prompt
section names the conversation it forked and its intent, and while `memory` is enabled it also names conversation 1
as the place of the project memory. Each concern has one owner: `lineage` keeps branches, `messages` keeps notes
through `agent_message {wake: false}`, `conversations` keeps compaction, and the project memory and its brief are
together in `memory`.

Conversation 1 holds the project documents: the project memory, the notes of every landing, and the sidebar's index.
`workspaces` owns the landing history: it writes each landing note through `MessagesApi.leaveNote` (`messages`) and
emits `workspaces.landing-noted`, and the sidebar reads its landings through the `landings` action of `workspaces`. The
memory update of each landing is `MemoryApi.landingMemory`, which `workspaces` asks for independently of `lineage`
(`extensions/memory/README.md`). The extension's provider rules follow from its ownership: `memory` needs
`conversations` and wants `subagents`; `lineage` and `workspaces` want `memory`, so disabling it leaves
both working, and a landing still distils the memory while `lineage` is off and writes its note while either is off.
The `memory` extension's Memory surface shows the memory; the memory button (`memory.button`) in the sidebar title
row's `sidebar.title.actions` slot is absent while `memory` is disabled. The stored names keep their `lineage`
prefixes, so existing projects and transcripts need no migration; old `recall.state` documents and `recall.memories`
entries stay unread, and settings that still name `recall` report the unknown-extension notice.

## A thread is not a branch

A thread is also a conversation forked at an entry of another conversation, but it differs from a coding branch in three
ways:

- **No intent.** A branch carries an intent, and its start writes a `lineage.branch` document and one display-only
  `lineage.branched` marker in the source. A thread starts no branch: it records only its fork origin and the metadata
  label `thread`, and the source keeps one line under the message that it came from.
- **No worktree.** A branch asks for isolation and can run in its own checkout of files. A thread never asks for one. It
  runs where its source runs, and it holds no coding workflow state.
- **Its own history from the fork point.** A branch resets after the fork, so its model context holds only its
  instructions and its own prompt. A thread keeps the history up to its fork point as its starting context, then writes
  its own history from there. Both keep the inherited entries readable in storage and hidden in their transcripts.

The `threads` extension owns a thread. It forks with `forkConversation`, labels the fork `thread`, and shows it in the
right panel beside its source. A branch started inside a thread records the thread as its starter, so its reports reach
the thread. See [Threads](../../extensions/threads/README.md).

## Why the boundaries matter

**A branch can run in a shared folder.** `lineage` does not create a checkout. During the fork, `lineage` asks for isolation through the persona application extension point. This lets a branch run without Git or without `workspaces`. If the caller explicitly requires a worktree and Ultimate cannot supply one, the start fails instead of silently using shared files.

**The working folder determines which repository owns the change.** If a branch uses a worktree in another repository, Ultimate uses that repository's checkout and merge target. The project assigns the checks for that repository. For example, a branch on a Git submodule lands in the submodule repository. It does not update the parent repository's record of the submodule commit. Update that record separately when the parent should use the new commit.

**A branch can have no starter.** The lineage record identifies the branch. The starter is a separate record that names who receives updates. A branch still works without a standing coordinator, although `lineage` still selects a coordinator to run the branch. This keeps branch identity separate from how the branch started or who receives its result.

## One path for every conversation

Every conversation is the same kind of record: a standing agent such as @ultimate, a branch, a thread, an ordinary chat, a subagent, an automation run, a lander and a landing audit ([Kinds of conversation](#kinds-of-conversation)). A rule or an action applies to all of them through one path, so one API serves every caller. A feature does not add a special case for one kind of conversation.

This is a guiding principle, not an absolute rule. A feature can break it only when there is a need. Each exception needs the user's explicit approval, and the task records the decision and its reason. The subagent is the current exception: a subagent can message only its parent, because its parent owns its work and its answer. A hard command has no path in a subagent: the subagent cannot ask the user, its `request_permission` card fails with the `messages` refusal, and the refusal tells it to report to its parent.

Examples:

- One rule in `messages` decides who can message the user: every conversation except a subagent ([ULT-64.1](../../backlog/tasks/ult-64.1%20-%20Let-every-conversation-except-a-subagent-message-the-user.md)). Before, `coding-workflow` and `questions` each granted the permission to some kinds of conversation, so side chats, automation runs and a branch with no starter could not ask the user. A subagent also has no path for a hard command: its permission request fails and it reports to its parent ([cli-permissions](../../extensions/cli-permissions/README.md)).
- `Started.by` did two jobs. It marked a conversation as a branch, and it named who receives the updates ([ULT-64](../../backlog/tasks/ult-64%20-%20Review-and-change-how-branches-depend-on-the-standing-coordinator.md)). [ULT-64.2](../../backlog/tasks/ult-64.2%20-%20Start-a-branch-with-no-starter-and-link-it-through-supercoordinator.md) separated the two, so a branch with no starter is still a branch.
- The Git chip has no special case for the repository that Ultimate runs from ([ULT-29](../../backlog/tasks/ult-29%20-%20Pull-and-push-from-the-Git-chip-with-an-agent-on-conflict.md)).
- The user can start a thread from any conversation except a thread ([ULT-95.2](../../backlog/tasks/ult-95.2%20-%20Replace-Side-chat-with-Threads.md)).
- One branch start serves every caller ([ULT-116.3](../../backlog/tasks/ult-116.3%20-%20Make-lineage-the-one-owner-of-the-branch-start.md)).

## Known gaps in the implementation

The code does not follow the principles above in these places. A later iteration changes the code. Each item names the open task when one exists.

- **One event kind for three roles.** `SubagentsApi.createChild` emits `subagents.started` with `kind: child` for a subagent, an automation run and a landing audit. The three kinds have different rights and different lifecycles.
- **Two tests for a subagent.** `messages` treats a conversation as a subagent only when it is in the `Subagents` record of its owner. Only the `subagent` tool writes that record. The sidebar shows the landing audit in the Sub-agents group of its branch, but the audit is not in that record.
- **The kind comes from different records.** A chat, a thread, an automation run and a lander have a label that names the kind. A branch has the label `coordinator`, the name of its definition, and a subagent has the name of its definition. The `lineage.branch` document and the `Subagents` record identify those two kinds.
- **"Standing" has two meanings.** `setStanding` marks both standing agents and landers. A lander has no agent definition, is not in the `Standing` document, and refuses every input.
- **No path from a conversation to a branch.** A conversation cannot become a branch after it starts ([ULT-58](../../backlog/tasks/ult-58%20-%20Promote-a-conversation-into-a-branch.md)).

## Related guides

- [Core and extensions](core-and-extensions.md): where the optional coding extensions fit.
- [Notes and compaction](core-and-extensions.md#the-agentic-flow-and-the-coding-flow): `messages` owns notes through `agent_message {wake: false}`, `conversations` owns the summary hook, the `lineage.woken` wake-up and the optional `conversations.compaction-brief` point that `memory` fills; the two note forms and the kept stored names are recorded there.
- [Lineage](../../extensions/lineage/README.md#concepts): how a branch forks its source and where notes and compaction belong.
- [Memory](../../extensions/memory/README.md): the project memory, the tools and the Memory surface.
- [Threads](../../extensions/threads/README.md): how a conversation forked at a message is shown beside its source.
- [Branch start and isolation](../../extensions/lineage/README.md#where-a-branch-runs): how branch options select a working folder and an isolation mode.
- [Worktrees](../worktrees.md): how to work in an isolated checkout and submit changes.
- [Landing gates](../../extensions/workspaces/README.md#landing-gates-and-overrides): how checks can block a merge.
