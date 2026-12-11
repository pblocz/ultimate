# Check the relationships and the milestone

Run this check in Step 1, before any question about the scope. Run each CLI read in the ledger folder: the `ledger` field of `ultimate.action('backlog', 'location')`. Do not run a CLI read in a refinement worktree, because its copy of the ledger can be old.

## Steps

1. **Dependencies:** read each task that the current task lists in `dependencies`. Check that each one still sets an order for this work.
2. **Dependents:** run `backlog task list --json`. Find each task whose `dependencies` list holds the exact ID of the current task. A prefix is not a match: `ULT-34` does not match `ULT-34.7`. Read each match.
3. **Overlaps:** search the ledger more than once with `backlog task list --search "<term>" --plain`. Use related terms, descriptions of the work, and names from the scope, such as files, extensions and tools. Read each relevant match with `ultimate.action('backlog', 'task', 'ULT-n')`.
4. **Earlier candidates:** if the task notes list candidate related tasks, read each one in the current ledger. A candidate can be done, gone or changed since then.
5. **Milestone:** compare the milestone of the task with the milestones on the board. Keep a milestone that fits. Propose an existing milestone when the task has none or another one fits better. Propose only an existing milestone.

## Sort what you find

- **An order requirement:** one task cannot be done or proved before the other. Propose a dependency in the direction that the work requires. If a recorded dependency no longer sets an order, propose to remove it.
- **An overlap without an order:** the tasks touch the same files, behavior or decision, and either one can go first. Do not propose a dependency. If the overlap changes what the implementer builds, add a **Related tasks** line to the Scope of the draft.
- **No effect on this work:** leave it out.

A completed task is context only. Cite it when it matters. Do not propose a dependency change on a completed task, and never propose an edit to a completed task.

## How the findings reach the user

A dependency or milestone change is a decision, because it changes the order of the work. Ask it when it changes what this task builds or when it must happen first. Otherwise, put the proposal on the approval card. In each mention of a related task, give its ID, its title and one line on what it does.
