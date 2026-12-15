# Write the ledger after the approval

Write only after the user clicked approve. Write nothing while the approval card is open, and nothing after "change".

## The edit of the current task

Write with the `backlog` tool, not with the CLI, so that the extension commits the ledger. One `edit` carries the whole result:

- `plan`: the draft from the template, without the criteria.
- `acceptanceCriteria`: the criteria, one entry each.
- `status: 'To implement'` when the ledger lists that status. Read the statuses from `ultimate.action('backlog', 'board')` first, because the CLI refuses a status that the ledger does not configure.
- `notes`, always, in one text:
  - `Approved by the user on <date> in #<conversation>.`
  - each approach that the user did not choose, as `Rejected: <approach>: <reason>.`, so that no later conversation proposes it again.
- `milestone`: only when the user approved a milestone change.
- `deps`: only when the user approved a dependency change. `deps` replaces the whole list. Read the task again just before the edit, and give the full revised list: the recorded dependencies, plus each approved addition, minus each approved removal.

## Visuals

Attach each approved visual with the `backlog` `attach` action: give the task `id`, the image's `file` path and, when it differs, its `name` in the ledger's `assets/<task id>/` folder. The action commits the file in the checkout that holds the ledger. Link it from the plan or the notes with the relative path that the answer gives, `../assets/<task id>/<name>`.

## Other tasks

After the edit of the current task, write each approved edit of another task with its own `backlog` `edit`. Set only `id` and `deps`, with the full revised list of that task. Write nothing for a declined change. Do not add a dependency to record an overlap.

## Follow-up tasks

For each follow-up task that the user agreed to, use `backlog` `create` in the first status: the title, the user's words and the reason from the discussion, and no criteria. Name the current task in its description. Give it a dependency or a milestone only when the user approved one. Name the follow-up tasks in the notes of the current task.

## An update of a task that holds criteria

The `backlog` tool adds acceptance criteria and cannot remove them. An old criterion that stays blocks the landing audit. So, for an update:

1. Write the plan, the status and the notes with the `backlog` `edit`, without `acceptanceCriteria`.
2. In the ledger folder, replace the whole list with the CLI: `backlog task edit ULT-n --acceptance-criteria "<first>" --acceptance-criteria "<second>"`. The project rules allow the CLI for an approved write that the tool cannot make.
3. Commit the task file by name in the ledger checkout, with the message `Ledger: replace the criteria of ULT-n`.
4. Read the task again, and check that it holds only the new criteria.

## Lasting decisions

A decision that outlives this task belongs in the project's design documents, where the project's documentation rules say. If the task changes the design, the Files list already holds that document (Step 5). If a lasting decision came up that the task does not cover, say it in the report and propose where it goes.
