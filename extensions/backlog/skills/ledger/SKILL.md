---
name: ledger
description: >
  Use the Backlog ledger to capture a user's idea, find open tasks, start approved work,
  record its evidence for the landing audit, or close a task after landing. Use refine-task instead to
  turn an idea in the ledger into an approved task. Use coding-review for code quality.
---

# Use the ledger

Read the project instructions first. This skill describes a workflow a project can adopt. Follow the project's rules for approvals, placement, and status changes.

## Read and write tasks

Use `ultimate.action('backlog', 'board')` to read the configured statuses, tasks, and milestones. Read a task by ID with `ultimate.action('backlog', 'task', 'ULT-n')`. Use `ultimate.action('backlog', 'location')` to read where the ledger is and which checkout a write commits in.

Use the `backlog` tool for writes. See its help for the fields each action accepts:

- `create` adds a task in the default status.
- `edit` changes `title`, `description`, `type`, `priority`, `milestone`, `parent`, `status`, and `assignee`. It appends `notes`, replaces `plan`, and adds `acceptanceCriteria`. It replaces the `labels` and `deps` lists. Use `[]` to clear either list.
- `close` records the final summary and checks items by their 1-based index. It sets the last configured status.
- `implement {id}` moves the task to `In progress` and sets the branch kind of the calling branch to `implementation`. Use it when a refinement branch continues as the implementation branch.
- `attach {id, file, name?}` copies a file into the ledger's `assets/<task id>/` folder and commits it. The answer gives the relative link `../assets/<task id>/<name>` for the note. The name defaults to the source file's name.
- `detach {id, name}` deletes one file from the task's folder and commits it.
- `replace {id, file, name?}` writes a file over an existing name in the task's folder and commits it. The answer gives the relative link.

A folder in `assets/` that matches the task ID ignoring case keeps its case, so one task's files stay in one folder. A new folder takes the task ID as the ledger reports it. An attachment name is one file name: a path separator or `..` fails the call.

Each write makes one commit in the checkout that holds the ledger, and its result names that commit.

Do not edit ledger files by hand. If a write is not supported, check the project instructions before you use the CLI.

## From idea to close

These steps use `To refine`, `To implement`, `In progress`, and `Done` as example statuses. Use the exact names from the board.

1. **Capture the idea (`To refine`).** When the user asks to record an idea, use `create`. Keep the user's words and the problem. Leave the acceptance criteria empty. Apply the project's placement rules. Do not file your own ideas without the user's approval. Report the task ID.
2. **Refine the task separately.** Start a separate refinement conversation with the task ID. Select **Start branch** on the task's card, or in its task details, on the Backlog surface: a task in `To refine` starts a refinement branch. Use [refine-task](../refine-task/SKILL.md) to turn the idea into a short task and to get the approval ask. The approval card offers **Approve and implement here**: with that option, the same branch continues as the implementation branch. Refinement writes no code. It asks the user only what changes the build, one question per message, and makes the other choices itself.
3. **Record the approval (`To implement`).** If the user approves, `refine-task` records the approved plan and criteria with an approval note. With **Approve**, it sets `To implement` only if the ledger configures that status. If the user asks for a change, revise the draft before you ask again.
   - **An epic.** When a refinement finds work too big for one task and the user approves a split, the task becomes an epic: one outcome that needs more than one branch. An epic has no branch of its own. It goes to the status for work in progress (`In progress`), not to the status that starts an implementation branch (`To implement`), because that status would offer an implementation branch for it. Its children start in the status that starts a refinement (`To refine`), and each one goes through refinement and implementation on its own, one at a time, in the order that their dependencies give. `refine-task` holds the procedure.
4. **Start implementation (`In progress`).** There are two paths:
   - **Separate branch.** Read the approved task. Select **Start branch** on the task's card or in its task details: a task in `To implement` starts an implementation branch. In codemode, start a separate branch with `settings: {task: 'ULT-1'}`. Use the approved task's ID in place of `ULT-1`. Backlog links the task on the branch and moves it to `In progress` after the start. Use the same setting for refinement when the task has status `To refine`. A refinement start does not write the ledger. The start runs in the folder the dialog shows: the ledger's checkout when the folder list holds it, else the project root. Select another listed folder for a branch that works elsewhere.
   - **Same branch.** If the user picks **Approve and implement here** on the approval card, the refinement branch continues as the implementation branch. `refine-task` writes the ledger with no `status`, then calls the `backlog` tool with `action: 'implement'` and the task ID. That action does two things: it moves the task straight to `In progress` (it skips `To implement`) and it sets `BranchSettingsDoc.task` of the calling conversation to `{id, kind: 'implementation'}`. A task already in `In progress` gets no second commit, and the kind still changes. The kind must change because a branch keeps the kind it had at the start: the landing audit runs only for an implementation branch, and only an implementation branch closes the task after the landing.
5. **Keep the approved scope.** Raise each decision that the approved task does not settle to the user, one at a time, as soon as it comes up. If the work needs a scope change, stop and ask the user directly. Record the answer in the task before you resume. If the user declines, keep the approved scope. Report separate work as an idea, not as part of the change. The Files list names areas, each a folder or a file, and a folder covers every file under it, new files included. A test or a test fixture that serves the task, a change under the ledger folder `backlog/`, and documentation that relates to the task need no entry. Any other file outside the areas is an extra file, and it is a scope change.
6. **Record the evidence before submission.** Run the task's checks. Record the evidence in the task notes with `edit` and `notes`: each check command and its result, by criterion number. A commit message can hold the longer output; name the commit in the note. When the change needs a code review, use `coding-review` before you submit. At `workspace submit`, the landing gate `backlog.audit` audits the submit against the task. It checks that the evidence proves each acceptance criterion, and that each changed file is inside an area of the Files list. A block returns its reasons: fix the cause and submit again. Before you submit again, read the last record on the task: `ultimate.action('backlog', 'task', 'ULT-1')` returns its comments, and each record starts `Landing audit #`. It names the commit the previous audit checked and the verdict and reason of each criterion, so a new submit does not repeat what the audit already proved. Follow these rules for evidence:
   - Put evidence that is not a command result, such as a preview approval or a screenshot, in the task notes too.
   - Attach a screenshot with `attach` before you write the note. The answer gives the relative link `../assets/<task id>/<name>`; put it in the notes as a Markdown image link.
   - Record every change of plan, every file outside the areas of the Files list that the user approved, and every user decision in the task notes before you submit. The audit reads the notes, so a finding that the notes settle needs no override.
   - A criterion that can only be proved after the landing, or that the user chose to land without, needs the user's decision in the task notes. Ask the user, and record the answer as a `user decision:` line before you submit.
7. **Confirm the close after landing (`Done`).** The Backlog extension closes the task after an audited implementation branch lands. The branch note gives the final status and ledger commit. The final summary records the landing and the audit evidence. The extension checks only the criteria that the audit found met. It does not change the Definition of Done items. If the task did not close, check the branch note or the host notices before you use `close` manually.

## Return an approved task to refinement

If a `To implement` task needs more refinement before work starts:

1. Use `backlog` with `action: 'edit'`, the task ID, and `status: 'To refine'`.
2. Start a separate branch with the task ID in `settings.task`.
3. Get a new approval through `refine-task` before you start implementation.
