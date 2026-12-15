# Conversations and branches

A conversation keeps its own history. A branch starts a new conversation from a point in an existing history. A Git worktree gives that conversation a separate checkout of files. A branch does not need a worktree: separate history does not require separate files.

## Who owns each part

| Part               | Responsibility                                                                                                                                                               |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lineage`          | Starts the branch, forks the source into it, applies its isolation, and draws the project tree, branch rows and Branch mode.                                                 |
| `memory`           | Owns the project memory kept in conversation 1, recall, the `memory` and `remember` tools, the landing distiller and the Memory surface.                                     |
| `coding-workflow`  | Keeps the coding agents, skills and prompt rules of the coding flow.                                                                                                         |
| `workspaces`       | Supplies Git worktree isolation, integrates submitted changes into the target repository, and draws the lander row, the Landed fold and the landing mark.                    |
| `supercoordinator` | Names the standing coordinator as the starter and owns its row and `messages.workflow`. The starter receives updates but does not define whether a conversation is a branch. |

## How a branch starts

A branch forks the conversation it is started from. The `branch` tool forks the conversation of its caller at the
entry before the assistant message whose tool call starts it. The branch therefore does not store its own start: the
entry that holds the tool call, and its answer, stay in the source conversation. The user-only `startBranch` action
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
as the place of the project memory. The memory extension exists because one concept has one owner: branches, notes
and compaction stay in `lineage`, and the memory and recall are together in `memory`.

Conversation 1 holds the project documents: the project memory, the notes of every landing, and the sidebar's index.
`workspaces` owns the landing history: it writes each landing note and emits `workspaces.landing-noted`, and the
sidebar reads its landings through the `landings` action of `workspaces`. The memory update of each landing is
`MemoryApi.landingMemory`, which `workspaces` asks for independently of `lineage` (`extensions/memory/README.md`). The
extension's provider rules follow from its ownership: `memory` needs `conversations` and wants `classify` and
`subagents`; `lineage` and `workspaces` want `memory`, so disabling it leaves both working, and a landing still distils
the memory while `lineage` is off. The `memory` extension's Memory surface shows the memory; the project bar's memory
button in `lineage` is absent while `memory` is disabled. The stored names keep their `lineage` and `recall` prefixes,
so existing projects and transcripts need no migration; the `recall` extension was fused into `memory`, and settings
that still name `recall` report the unknown-extension notice.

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

Every conversation is the same kind of record: @ultimate, a branch, a thread, an ordinary chat and an automation run. A rule or an action applies to all of them through one path, so one API serves every caller. A feature does not add a special case for one kind of conversation.

This is a guiding principle, not an absolute rule. A feature can break it only when there is a need. Each exception needs the user's explicit approval, and the task records the decision and its reason. The subagent is the current exception: a subagent can message only its parent, because its parent owns its work and its answer.

Examples:

- One rule in `messages` decides who can message the user: every conversation except a subagent ([ULT-64.1](../../backlog/tasks/ult-64.1%20-%20Let-every-conversation-except-a-subagent-message-the-user.md)). Before, `coding-workflow` and `questions` each granted the permission to some kinds of conversation, so side chats, automation runs and a branch with no starter could not ask the user.
- `Started.by` did two jobs. It marked a conversation as a branch, and it named who receives the updates ([ULT-64](../../backlog/tasks/ult-64%20-%20Review-and-change-how-branches-depend-on-the-standing-coordinator.md)). [ULT-64.2](../../backlog/tasks/ult-64.2%20-%20Start-a-branch-with-no-starter-and-link-it-through-supercoordinator.md) separated the two, so a branch with no starter is still a branch.
- The Git chip has no special case for the repository that Ultimate runs from ([ULT-29](../../backlog/tasks/ult-29%20-%20Pull-and-push-from-the-Git-chip-with-an-agent-on-conflict.md)).
- Any conversation can start a thread ([ULT-95.2](../../backlog/tasks/ult-95.2%20-%20Replace-Side-chat-with-Threads.md), not done yet).
- One branch start serves every caller ([ULT-116.3](../../backlog/tasks/ult-116.3%20-%20Make-lineage-the-one-owner-of-the-branch-start.md), not done yet).

## Related guides

- [Core and extensions](core-and-extensions.md): where the optional coding extensions fit.
- [Lineage](../../extensions/lineage/README.md#concepts): how a branch forks its source and the notes between conversations.
- [Memory](../../extensions/memory/README.md): the project memory, recall, the tools and the Memory surface.
- [Threads](../../extensions/threads/README.md): how a conversation forked at a message is shown beside its source.
- [Branch start and isolation](../../extensions/lineage/README.md#where-a-branch-runs): how branch options select a working folder and an isolation mode.
- [Worktrees](../worktrees.md): how to work in an isolated checkout and submit changes.
- [Landing gates](../../extensions/workspaces/README.md#landing-gates-and-overrides): how checks can block a merge.
