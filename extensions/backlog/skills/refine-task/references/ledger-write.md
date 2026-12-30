# Write the refinement record

## Before task approval: append progress notes

When a decision is settled or a review finding is resolved, use `backlog` with `action: 'edit'`, the current task `id`, and `notes` only. Append the note before you continue. If the write reports an error, read the task before you retry. If the note is still absent, report the failure and wait until you can save it.

Start the note with `Refinement in progress, #<conversation>`. Record the decision or finding, its result, and the reason or source. Label an agent's draft fix as a draft fix, not as a user decision. Do not present an open question as a settled decision. If a new decision replaces an earlier one, name the earlier decision in the new note. Do not remove the earlier note.

Do not change the plan, criteria, status, dependencies, or milestone before task approval. A `Change` answer can settle a decision and get a progress note. It does not approve the task.

## Before the approval summary: save the draft note

Use the same notes-only edit to save the full plan, criteria, and **Refinement review** report. Keep inline diagrams beside what they explain.

Attach each image that the draft shows before you save the draft note, with the `backlog` `attach` action, and link it in the note with the relative path that the answer gives. Label each image "MOCK, not approved" beside its link. An image that stays in a new draft keeps its link. The task holds only the images of the current draft: for a new draft, `replace` an image that changed and `detach` an image that the draft no longer shows. Earlier draft notes stay as text, and their image links can break.

Give the note a unique draft label, such as `Draft 1 (unapproved), #<conversation>`. Draft notes do not approve scope or change any approved field. For a new version after **Change**, append a complete draft with a new label. Keep earlier drafts as history. Use the label of the current draft in the summary and approval card.

If the draft write reports an error, follow the failed-write procedure for progress notes. Send the summary and approval card only when the user can read the draft in Notes.

## After approval: edit the current task

For an approved epic, follow `references/epics.md` instead of this section.

Write with the `backlog` tool, not with the CLI, so that the extension commits the ledger. One `edit` carries the whole result:

- `plan`: the draft from the template, without the criteria.
- `acceptanceCriteria`: the criteria, one entry each.
- `status: 'To implement'` when the user picked **Approve** or **Approve and request implementation** and the ledger lists that status. Read the statuses from `ultimate.action('backlog', 'board')` first, because the CLI refuses a status that the ledger does not configure.
- For **Approve and implement here**, give no `status` in this edit. After the edit, call the `backlog` tool with `action: 'implement'` and the task ID. That action moves the task to `In progress` and sets the branch kind of this conversation to `implementation`. The task is then ready for `coding-execution` in this branch.
- For **Approve and request implementation**, this edit carries `status: 'To implement'`. After the edit, choose the implementation branch's folder from the task's Files list and the project's instructions: the folder whose repository holds the files the task changes, or the folder that contains them when the work spans repositories. When the `branch` tool is offered, start the implementation branch with it: pass the chosen folder as `path`, the prompt `Start work on ledger task ULT-n.` and `settings: {task: 'ULT-n'}`. Report the new branch and conclude. When the `branch` tool is not offered or the call fails, conclude with a message to your starter that asks it to start the implementation branch with the `branch` tool, `settings: {task: 'ULT-n'}` and the chosen folder, and names the task ID. Do not retry the call.
- `notes`, always, in one text:
  - `Approved by the user on <date> in #<conversation>.` Name the exact draft label from the card. The approved plan and criteria are the task fields, not the draft notes.
  - each approach that the user did not choose, as `Rejected: <approach>: <reason>.`, so that no later conversation proposes it again.
  - the outcome of the **Refinement review** for that draft. Keep each finding, its result, the reason or user decision, and the reference to the revised criterion or plan line. Leave the full criteria and review in the draft note.
- `milestone`: only when the user approved a milestone change.
- `deps`: only when the user approved a dependency change. `deps` replaces the whole list. Read the task again just before the edit, and give the full revised list: the recorded dependencies, plus each approved addition, minus each approved removal.

## Visuals

The images of the approved draft are attached already. Name each approved visual in the approval note, and `detach` each attached image that the user did not approve. Link each approved image from the plan with the relative path that `attach` gave, `../assets/<task id>/<name>`.

To attach an image, give the `backlog` tool the task `id`, the image's `file` path and, when it differs, its `name` in the ledger's `assets/<task id>/` folder. The action commits the file in the checkout that holds the ledger.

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

A decision that outlives this task belongs in the project's design documents, where the project's documentation rules say. Examples are a principle, a boundary between modules, a dependency rule, and the reason for a design. Decide where the text goes when the decision is settled, not at the end.

### The document can be true now

The document can be true before the implementation when it states a principle or a rule that the current code already follows, or a decision that does not depend on the implementation. Land it from this refinement branch:

1. Propose the text to the user: name the document and give the text to add or change.
2. After the user agrees, write the text in the branch's checkout of the repository that holds the document. Write it in the documentation style that the project instructions name.
3. Commit only the document files, by name, with a message that names the task ID.
4. Submit with `workspace submit`. The landing audit lets a refinement branch pass without an audit.
5. Append a task note with the document, the commit and the decision that it records.

If the branch has no worktree for that repository, do not write in the shared checkout. Put the document in the task instead, as the next section says.

### Only the implementation makes it true

When the document describes behavior that the implementation adds or changes, put the document in the Files list and add one criterion that checks that the document explains the decision and its reason (Step 5).

### A decision outside this task

If a lasting decision came up that the task does not cover, say it in the report and propose where it goes.
