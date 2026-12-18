# Plan an epic

Read this file when the user agrees to a split. The current task becomes the epic, and the refinement writes its plan and its children. The children get their own refinement later, because each child is easier to refine when its turn comes, and a child refined long before its work goes stale.

In this file, the statuses have the role names that the ledger configures. The example names are `To refine` for the status that starts a refinement, `To implement` for the status that starts an implementation branch, and `In progress` for work in progress. Read the names from `ultimate.action('backlog', 'board')`.

## 1. Write the epic plan

Copy `assets/epic-plan.md`. Each child holds a title, a one-line outcome and its place in the order. A child with only a title collects deferred scope from other tasks and stalls, so give each child its outcome.

An epic has no acceptance criteria. Its children carry them. Skip the independent review: an epic has no criteria to check, and each child gets its own review. Do the documentation check of Step 6 in `SKILL.md`.

## 2. Ask for the approval

Follow Step 7 of `SKILL.md`, with these changes:

1. Save the full epic plan in the task's Notes with a draft label, as `references/ledger-write.md` says.
2. In the summary, show the children, their parent and their order, and say that the approval covers them. The project instructions can require an ask before a parent or a dependency changes, and this approval is that ask. Under ownership, name the module that owns each child. Under tests, say that the epic itself has no code and no test, and that each child gets its tests in its own refinement.
3. Send one short `ask_user` card: "Approve ULT-n as an epic?" Name the task ID and title, the outcome, and the draft label. Explain the four options:

- **Approve epic:** writes the epic and its children. Each child waits in the status that starts a refinement.
- **Approve and refine the first child here:** writes the same, then this conversation refines the first child.
- **Approve and request refinement of the first child:** writes the same, then starts a refinement branch for the first child, so that its investigation starts clean.
- **Change:** the user gives the lines to change.

## 3. Write the ledger

Use the `backlog` tool. Write the children first and the epic last: a failed write then leaves a task that the refinement can resume. Read the task after each write. If a write reports an error, read the task before you retry.

1. For each child, in order, use `create` with the title, `parent` set to the epic, and a description that holds the part of the user's words that the child covers, its one-line outcome, and the epic's ID. The child takes the default status, which starts a refinement.
2. For each child after the first, use `edit` with `deps` set to the child or children that it waits on, in the approved order.
3. Edit the current task:
   - `type`: the type that the project instructions name for a parent that groups work, such as `epic`.
   - `plan`: the approved epic plan.
   - `status`: the status for work in progress, such as `In progress`. An epic has no branch of its own, and the status that starts an implementation branch would offer one.
   - `notes`: `Approved by the user on <date> in #<conversation>.`, the draft label, each rejected cut as `Rejected: <cut>: <reason>.`, and the IDs of the children.

The epic keeps its milestone, its dependencies, and the tasks that depend on it. Give a child a milestone or a dependency outside the epic only when the user approved it for that child.

## 4. Continue

- **Approve epic:** report the epic, its children and their order. Conclude.
- **Approve and refine the first child here:** start Step 1 of `SKILL.md` for the first child. The branch keeps the epic as its linked task. If the user then picks **Approve and implement here** for the child, the `implement` action links the branch to the child.
- **Approve and request refinement of the first child:** start the refinement branch as **Approve and request implementation** does in Step 8 of `SKILL.md`, with the child's ID. Use the folder of the ledger's checkout as `path`, because a child has no Files list yet. When the `branch` tool is not offered or the call fails, conclude with a message to your starter that asks it to start the refinement branch, and names the child's ID. Do not retry the call.
