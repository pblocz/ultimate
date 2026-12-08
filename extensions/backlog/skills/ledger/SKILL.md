---
name: ledger
description: >
  Use the Backlog ledger to capture a user's idea, find open tasks, start approved work,
  audit its scope and evidence, or close a task after landing. Use refine-task instead to
  turn an idea in the ledger into an approved task. Use coding-review for code quality.
---

# Use the ledger

Read the project instructions first. This skill describes a workflow a project can adopt. Follow the project's rules for approvals, placement, and status changes.

## Read and write tasks

Use `ultimate.action('backlog', 'board')` to read the configured statuses, tasks, and milestones. Read a task by ID with `ultimate.action('backlog', 'task', 'ULT-n')`.

Use the `backlog` tool for writes. See its help for the fields each action accepts:

- `create` adds a task in the default status.
- `edit` changes `title`, `description`, `type`, `priority`, `milestone`, `parent`, `status`, and `assignee`. It appends `notes`, replaces `plan`, and adds `acceptanceCriteria`. It replaces the `labels` and `deps` lists. Use `[]` to clear either list.
- `close` records the final summary and checks items by their 1-based index. It sets the last configured status.

Do not edit ledger files by hand. If a write is not supported, check the project instructions before you use the CLI.

## From idea to close

These steps use `To refine`, `To implement`, `In progress`, and `Done` as example statuses. Use the exact names from the board.

1. **Capture the idea (`To refine`).** When the user asks to record an idea, use `create`. Keep the user's words and the problem. Leave the acceptance criteria empty. Apply the project's placement rules. Do not file your own ideas without the user's approval. Report the task ID.
2. **Refine the task separately.** Start a separate refinement conversation with the task ID. Select **Start branch** on the task's card, or in its task details, on the Backlog surface: a task in `To refine` starts a refinement branch. Use [refine-task](../refine-task/SKILL.md) for the Definition of Ready and the approval ask. Refinement writes no code. Refinement raises each decision to the user, one at a time, as soon as it comes up.
3. **Record the approval (`To implement`).** If the user approves, `refine-task` records the approved plan and criteria with an approval note. It sets `To implement` only if the ledger configures that status. If the user asks for a change, revise the draft before you ask again.
4. **Start implementation (`In progress`).** Read the approved task. Select **Start branch** on the task's card or in its task details: a task in `To implement` starts an implementation branch. In codemode, start a separate branch with `settings: {task: 'ULT-1'}`. Use the approved task's ID in place of `ULT-1`. Backlog links the task on the branch and moves it to `In progress` after the start. Use the same setting for refinement when the task has status `To refine`. A refinement start does not write the ledger. The start runs in the folder the dialog shows: the ledger's checkout when the folder list holds it, else the project root. Select another listed folder for a branch that works elsewhere.
5. **Keep the approved scope.** Raise each decision that the approved task does not settle to the user, one at a time, as soon as it comes up. If the work needs a scope change, stop and ask the user directly. Record the answer in the task before you resume. If the user declines, keep the approved scope. Report separate work as an idea, not as part of the change.
6. **Audit before submission.** Run the task's checks. Give the approved task, any approved scope changes, the diff, and the check results to an independent read-only subagent. If a required independent audit is not possible, report the block. Ask for two separate verdicts:
   - **Evidence:** Does the proof cover each acceptance criterion? List each missing or insufficient result.
   - **Scope:** Does each change serve an approved criterion? List each change outside the approved scope.

   This audit does not review code quality. Fix each finding before `workspace submit`. If a check needs the landed result, identify it in the audit and report it as pending. Do not mark it as proved. The landing gate is planned in ULT-34.7.
7. **Close after landing (`Done`).** Confirm that the work landed. Run any checks that need the landed result. Use `close` with a final summary that cites the landing and the evidence. Check only the acceptance criteria and Definition of Done items that the evidence proves. Automatic close is planned in ULT-34.9.

## Return an approved task to refinement

If a `To implement` task needs more refinement before work starts:

1. Use `backlog` with `action: 'edit'`, the task ID, and `status: 'To refine'`.
2. Start a separate branch with the task ID in `settings.task`.
3. Get a new approval through `refine-task` before you start implementation.
