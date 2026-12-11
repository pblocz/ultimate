# Conversations and branches

A conversation keeps its own history. A branch starts a new conversation from a point in an existing history. A Git worktree gives that conversation a separate checkout of files. A branch does not need a worktree: separate history does not require separate files.

## Who owns each part

| Part               | Responsibility                                                                                                                         |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| `lineage`          | Forks the conversation and records it in the project tree. The tree root keeps shared context but runs no agent turns.                 |
| `coding-workflow`  | Starts the branch, selects its coordinator, and applies the requirements for where the branch runs.                                    |
| `workspaces`       | Supplies Git worktree isolation and integrates submitted changes into the target repository.                                           |
| `supercoordinator` | Can name the standing coordinator as the starter. The starter receives updates but does not define whether a conversation is a branch. |

## Why the boundaries matter

**A branch can run in a shared folder.** `lineage` does not create a checkout. During the fork, `coding-workflow` asks for isolation through the persona application extension point. This lets a branch run without Git or without `workspaces`. If the caller explicitly requires a worktree and Ultimate cannot supply one, the start fails instead of silently using shared files.

**The working folder determines which repository owns the change.** If a branch uses a worktree in another repository, Ultimate uses that repository's checkout and merge target. The project assigns the checks for that repository. For example, a branch on a Git submodule lands in the submodule repository. It does not update the parent repository's record of the submodule commit. Update that record separately when the parent should use the new commit.

**A branch can have no starter.** The lineage record identifies the branch. The starter is a separate record that names who receives updates. A branch still works without a standing coordinator, although `coding-workflow` still selects an agent to run the branch. This keeps branch identity separate from how the branch started or who receives its result.

## Related guides

- [Core and extensions](core-and-extensions.md): where the optional coding extensions fit.
- [Lineage](../../extensions/lineage/README.md#concepts): conversation trees and the context that branches share.
- [Branch start and isolation](../../extensions/coding-workflow/README.md#where-a-branch-runs): how branch options select a working folder and an isolation mode.
- [Worktrees](../worktrees.md): how to work in an isolated checkout and submit changes.
- [Landing gates](../../extensions/workspaces/README.md#landing-gates-and-overrides): how checks can block a merge.
