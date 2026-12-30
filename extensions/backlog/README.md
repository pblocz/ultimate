Browse the project's Backlog.md tasks and milestone progress, and commit ledger writes in the checkout that holds the ledger.

# Backlog

Open **Backlog** from the surface switcher or run **Open Backlog** in the command palette. Select a task to see its details. The board adds and removes tasks and milestones: **New task** in the toolbar starts a task, the detail view archives one, and the Milestones section starts and removes milestones. A task in `To refine` or `To implement` also offers **Start branch**, which starts the branch the task needs. The conversation dock is available on wide screens. On narrow screens, use the surface switcher to return to Agent.

## Reading a long board

The board narrows what it draws, so a ledger of a hundred tasks keeps a short page.

- **Filter.** The field above the columns keeps the tasks whose ID, title, a label or a milestone title holds every word you type. Escape clears the field. The milestone choice keeps one milestone, or the tasks that name none. The row counts the matching tasks against all of them, as `12 of 100 tasks`.
- **Sort.** The `Sort tasks` choice sits in the filter row after the milestone choice and before the task count, and it orders every status column. `Newest first` is chosen on the first open: each column lists the tasks by last change date, the task changed most recently first. A task with no last change date sorts by its creation date. `Oldest first` reverses the order. Tasks with the same date keep the ledger order.
- **Six cards a column.** A column draws six cards, then `show N more`, which draws the rest of that column in place. A change to the filter returns the column to six cards.
- **Folded columns.** The fold control in a column header closes the column into a 34 px strip with its name and its count. The other columns take the free width. Select the strip to open the column again.
- **Counts.** A column header and a status tab count the tasks the filter keeps, not the cards on screen. A column of 47 tasks with six cards on screen reads 47.
- **Phone.** Below 42 rem of width the board draws one status at a time: a row of status tabs with a count each, then the column of the chosen tab. The tab row stays at the top while the column scrolls. The first status is chosen on the first open. The board never changes the tab itself: when the filter matches nothing in the shown status, the counts of the other tabs show where the matches are. The phone board draws no column header and no fold control. A card's body keeps the width of the branch icon free, so a title never runs under it (ULT-86).
- **Kept state.** The chosen tab, the folded columns and the sort choice stay after the surface closes. The filter starts empty on each visit. A return from the task details keeps the filter.

The Start branch control of a card sits in its ID row, after the priority. It opens the same dialog as the detail view, and the card body still opens the task details.

## Task IDs in messages

A task ID written in a message, such as `ULT-15` or `ULT-2.1`, shows as a chip with that task's first label, its title and its ID. It works in running text and as inline code, since both a person and an agent write the ID that way. Select the chip to open the task on the Backlog surface. An ID the ledger does not hold stays its plain text, and a code span that holds anything besides an ID keeps its code. The chip reads the board, so it follows a retitled task within a minute.

The Subtasks section of a task detail shows each subtask as the same chip, in one comma-separated line. Select a chip there to open that subtask on the Backlog surface. A subtask the board does not hold stays its plain ID.

The Ultimate host needs the `backlog` executable and an existing ledger. The default ledger is `backlog/` in the project. To use a different ledger, set `backlog.root` in the trusted project's `.ultimate/settings.json`. Use an absolute path or a path relative to the project. Point it to the Backlog.md `backlog/` directory that contains `config.yml`.

```json
{
  "backlog": { "root": "planning/backlog" }
}
```

## A card's type

A card shows the type its task holds in the ledger, as a tinted chip beside the priority. The chip keeps the ledger's word, so `bug` shows as Bug. The seven kinds bug, feature, enhancement, chore, docs, spike and epic each take a hue; a type outside that list, and `task`, show their word in the plain chip of a Medium priority. A task with no type shows no chip. The detail view header shows the same chip after the status.

## A card's marks

A card shows the number of tasks it groups and how many of the tasks it waits on are Done. The marks sit after the acceptance criteria count and before the milestone, in the row's own size and colour. The subtask mark counts every board task that names this task as its parent. The dependency mark reads the dependencies whose task holds the ledger's last configured status, the status a close moves a task to. A task with neither shows no mark. The detail view header shows the same marks. Its Dependencies section stays plain IDs, and its Subtasks section shows each subtask as the task chip.

The board read counts both relations from its one `backlog task list --json` call, so a card adds no CLI call. A task the list does not hold, such as an archived one, counts as neither a subtask nor a Done dependency.

## Workflow statuses

Three statuses drive the branch workflow. `backlog.workflow` names them, and each one that is unset or blank keeps its default:

| Key          | Default        | What it does                                                                              |
| ------------ | -------------- | ----------------------------------------------------------------------------------------- |
| `refine`     | `To refine`    | A branch on a task in this status is a refinement branch.                                 |
| `implement`  | `To implement` | A branch on a task in this status is an implementation branch.                            |
| `inProgress` | `In progress`  | An implementation start moves the task to this status, and the landing audit requires it. |

```json
{
  "backlog": {
    "root": "planning/backlog",
    "workflow": { "refine": "Idea", "implement": "Ready", "inProgress": "Doing" }
  }
}
```

A project can use different status names without a source change. The server, the board, and the `branch` tool help use the same setting so the controls and checks use the same names. The branch start, the start reactor, and the landing audit read the setting on the server. The `board` action returns the statuses as `workflow`. A settings change reloads the extension, so the tool help follows it. The ledger must configure each status in its `config.yml`.

The skills in `skills/` use the default names. The text on levels and epics in `refine-task` (its size check and `references/epics.md`) names each status by its role, with the default name as an example. The skills do not insert setting values into the skill text at runtime. This keeps the default instructions simple. If a project uses other statuses, give it copies of the `ledger` and `refine-task` skills with its status names. Put the copies in the project's `.ultimate/skills/` with the same names so they replace the bundled skills.

The rest of this README uses the default names.

The surface checks for changes every two seconds while it is visible. It calls the CLI again only when the ledger files change. A write goes through the CLI as well, and the board refreshes at once with the commit subject the write recorded. The task mention chip stays a read-only view of the board: it never writes the ledger.

## Starting a branch from the board

A task in `To refine` or `To implement` offers **Start branch**: as an icon in the card's ID row, after the priority, and in its task details beside Archive. Both controls open the same dialog for that task. A task in another status has no branch to start, so neither view offers the control, and the card body still opens the task details.

The dialog names the task and explains both kinds. The status the ledger holds when Start runs decides which one starts:

- `To refine` starts a refinement branch.
- `To implement` starts an implementation branch, and the ledger moves the task to `In progress` after the start.

The **Folder** picker lists the project's folders in the order of the `folders` setting. The dialog opens on the ledger's checkout when that folder is listed, else on Project root. It reads the list again when the window takes the focus, and a folder the list still holds stays chosen. If the list fails, the dialog shows the reason and starts at Project root.

The **Folder** choice opens with the dialog's own chevron. The **Model** label names the two controls below it, which open with the same chevron. The **Model family** control shows the family the dialog reads, with the models extension's color dot and the model behind it: `Family title (provider/modelId)`. Its list offers `Coordinator default` first, then each family that runs a model, in the order the models extension lists them. Each family row shows its color dot, its title, and the model and level it runs as `modelId · level`. The **Thinking** control appears when the model the choices resolve to reasons: it shows a brain icon in the brand color unless the level is `off`, and the level. Its list offers that model's levels. Both lists check the choice the dialog reads. Both controls follow the composer's Branch mode: a family change reads the defaults again and drops a chosen level, and a level change reads them again with the family. A family whose model has no login here keeps Start disabled with the reason `lineage.branchDefaults` gives. The dialog offers no login control. Before the first answer arrives, both controls are disabled and read `model…` and `thinking…`.

The **Extra instructions** field is an optional text area below the Model controls, with three rows and the placeholder `Anything the branch should know before it starts`. Type what the branch must know before it starts, such as a reminder that a task refined earlier may have drifted. The field starts empty at each opening.

Start stays disabled until the folder list and the ledger's location are read, and while a changed choice is read. It stays disabled too while the coordinator's model check finds no model. The dialog says what it waits for and why it cannot start. While a changed choice is read, the family control takes another choice and the level control waits.

Start sends `Start work on ledger task ULT-n.` to `lineage.startBranch` with `settings: {task: 'ULT-n'}`, the folder it shows, and the family and level you chose. When the Extra instructions field holds text, the text follows the start sentence in the branch's first input, after a blank line: the dialog trims the outer whitespace and keeps the line breaks inside. A field that holds only spaces and line breaks adds nothing. Project root sends no `path`, no chosen family or level is left out, and the dialog sends no `starter`. After the start, the branch opens on the Agent surface. If you went to another surface while the branch starts, you stay there. A failed start keeps the dialog open, shows its reason, and keeps the folder, family, level and extra instructions you chose. A start that runs cannot be cancelled or sent twice. Each opening starts on `Coordinator default` and its own level, with an empty Extra instructions field: the dialog keeps no choice for the next task.

## Where the ledger is

One rule decides where a read or a write runs. The extension resolves the ledger folder from `backlog.root`, then asks git which checkout holds it. When that checkout is a linked worktree, the extension takes the main worktree from `git worktree list --porcelain` and carries the ledger's path relative to the worktree across to it. A conversation that works in a worktree therefore reads and writes the main checkout's ledger, and the worktree stays clean. For a submodule, git names the main worktree by its git directory, so the extension reads the working tree from that repository's `core.worktree`.

The `location` action reports `ledger`, `checkout` and `branch` for the current project, so you can see where a write will land.

## Writing from the board

The board writes through five actions in `refs.ts`. Each action uses the CLI and returns the commit subject.

- `createTask {title, description?, type?, status?, milestone?}` with **New task**: `backlog task create`. The dialog offers None first, then the types that `backlog config get types` reports, in the ledger's order. It passes a chosen type with `--type`, and leaves it out for None. The board opens the new task, using the ID the CLI printed.
- `archiveTask {id}` with **Archive** in the detail view: `backlog task archive`. The task leaves the board, and the ledger keeps its ID, its record and its links. An archived task stays out of the board, so the surface offers no restore: `backlog task restore` in a terminal brings it back.
- `editTask {id, status?, milestone?}` with the **Status** and **Milestone** choices in the detail view and a drag of a card between status columns: `backlog task edit <id> -s <status>`, `backlog task edit <id> -m <milestone>`, and `backlog task edit <id> --clear-milestone` for None. It takes the task ID and a status or a milestone; `milestone: null` clears the milestone. The commit subject is `Ledger: edit <id> - status <status>` or `Ledger: edit <id> - milestone`.
- `addMilestone {title}` with **New milestone**: `backlog milestone add`.
- `removeMilestone {milestone}` with the removal on a milestone row: `backlog milestone remove <name> --task-handling keep`. The milestone leaves the board and the ledger archives it. Its tasks stay, and each one keeps the milestone value it has, so the board shows that task's milestone ID as a reference the ledger no longer lists.

The detail view shows a **Status** choice in place of the status chip and a **Milestone** choice in the meta line in place of the milestone text. The Status choice lists the ledger's statuses in the board's order. The Milestone choice lists None first, then the board's milestones in order, each with its ID and title; a task whose milestone the ledger no longer lists shows that ID chosen, so choosing None can clear it. Each choice writes at once: a successful change refreshes the board and shows the commit subject, and a failed one keeps the task's recorded value and shows the reason under the header. A choice is disabled while its write runs.

On the column layout, a person drags a card over another status column and releases it to change the task's status to that column's status. The dragged card follows the pointer with a small tilt and a shadow, the source card fades in place, and the column under the pointer takes the brand border and reads `Drop to move to <status>`. A release on the card's own column or outside every column writes nothing. A completed drag does not open the task details, and a click on a card still opens them. A failed drag shows the reason in an error notice and refreshes nothing. The phone tab layout offers no drag; the detail view choices work there.

A removal asks first: the confirm step names what leaves and says what stays.

## Writing through the tool

An agent writes the ledger with the `backlog` tool. Its actions are:

- `create {title, description?, type?, labels?, priority?, milestone?, parent?, deps?}` starts a task in the default status.
- `edit {id, title?, description?, type?, labels?, priority?, milestone?, parent?, deps?, status?, assignee?, notes?, plan?, acceptanceCriteria?}` updates an existing task. It appends `notes`, replaces `plan`, and adds `acceptanceCriteria`. It replaces the `labels` and `deps` lists. Use `[]` to clear either list.
- `close {id, summary, checkAcceptance?, checkDefinitionOfDone?}` writes the final summary, checks the items it names by their 1-based index, and moves the task to the last configured status.
- `implement {id}` moves the task to `In progress` and sets the branch kind of the calling conversation to `implementation`. It writes no commit when the task is already `In progress`. See [Continue from refinement into implementation](#continue-from-refinement-into-implementation).
- `attach {id, file, name?}` copies a file into the ledger's `assets/<task id>/` folder and commits it. `file` is an absolute path or a path relative to the project root. `name` is one file name and defaults to the source file's name. The answer adds a second line, `Link: ../assets/<task id>/<name>`, the relative link that the task note uses. The link is percent-encoded for Markdown, so a space or a `#` in a name works.
- `replace {id, file, name?}` writes a file over an existing name in the task's folder and commits it. The folder keeps one file, and the answer gives the same relative link.
- `detach {id, name}` deletes one file from the task's folder and commits the deletion. Its answer gives no link.

The extension uses the Backlog CLI for all fields of a task write except a parent edit. For a parent edit, it checks that the parent exists and that the parent chain has no loop. It then updates the parent in the task file without changing the task ID or file name. If the same edit also changes the title, the CLI renames the file first.

An attachment write changes no task field and does not run the CLI for the file. The extension copies, writes or deletes the file itself in the ledger's `assets/<task id>/` folder, and commits that one path. A folder that matches the task ID ignoring case keeps its case, so one task's files stay in one folder. A new folder takes the task ID as the ledger reports it. A name is one file name: a path separator or `..` fails the call. A symbolic link is neither a folder nor a file to the tool, so a linked `assets` folder or a linked target fails the call. `attach` refuses a name that the folder holds, and `replace` and `detach` refuse a name that it does not hold. `replace` also refuses a file that already holds the same bytes. Each operation fails for an unknown or an archived task. `attach`, `replace` and `detach` refuse a file that has an uncommitted change.

The extension makes one commit for each write that changes the ledger. It commits in the checkout that holds the ledger, on that checkout's branch. The commit message says what changed:

```
Ledger: create ULT-11
Ledger: edit ULT-10 - status In Progress
Ledger: close ULT-10
Ledger: attach ULT-10 - board.png
Ledger: replace ULT-10 - board.png
Ledger: detach ULT-10 - board.png
```

Two things happen instead of a commit:

- Nothing changed in the ledger folder: the write reports that it has nothing to commit.
- The checkout cannot commit: the write fails before the CLI runs when git knows no checkout for the ledger, or when that checkout is on a detached HEAD. The message names the checkout and says what to do.

When an attachment write cannot commit, the extension puts the assets folder and the index entry back as they were. A new file and a folder that it made leave, and a replaced or a deleted file gets its earlier bytes. The write fails, so the answer names the reason.

Only the ledger folder is committed, so pending changes of other paths stay as they are. `autoCommit` stays off in the ledger's `backlog/config.yml`: the extension commits, not the CLI.

## Reading from an agent

The read actions take no ledger write:

- `board` returns the status columns, the types the ledger configures, the tasks with their relations, the milestone progress and the workflow statuses. A task's relations are its subtask count, its dependency count and how many of those dependencies are Done. A task also carries its type, or null when it has none, its creation date and its last change date, or a null last change date for a task that never changed.
- `task` takes a task ID and returns its description, acceptance criteria, definition of done, plan, notes, comments and summary.
- `location` returns where the ledger is, which checkout holds it and on which branch a write commits.

An agent calls them in codemode, for example `ultimate.action('backlog', 'task', 'ULT-10')`.

## Task workflow

Use the [ledger skill](skills/ledger/SKILL.md) for the workflow from idea to close.

Pass `settings: {task: 'ULT-1'}` to the `branch` tool or to `lineage.startBranch`, or select **Start branch** on the task in the Backlog surface. The ledger status selects the branch type: `To refine` starts refinement, and `To implement` starts implementation. The start rejects an invalid ID, an unknown or archived task, or a different status.

The branch stores `{id, kind}` in `BranchSettingsDoc.task`: Backlog registers its `task` branch setting with `lineage`. The ledger does not store the branch ID. After the branch starts, Backlog moves an implementation task to `In progress` and commits its task file. A refinement start does not change the ledger. If the status check or write fails after the start, the branch stays open and the host reports a notice without a retry.

### Continue from refinement into implementation

A refinement branch can continue as the implementation branch of the same task. On the approval card of `refine-task`, the user selects **Approve and implement here**. The skill writes the plan, criteria and notes with no `status`, then calls the `backlog` tool with `action: 'implement'` and the task ID.

The action does two things. It moves the task to `In progress` and commits its task file as `Ledger: edit <id> - status In progress`. A task already in `In progress` gets no second commit. The action also sets `BranchSettingsDoc.task` of the calling conversation to `{id, kind: 'implementation'}`. It accepts a task in `To refine`, `To implement` or `In progress`. It fails for an unknown or archived task, or a task in another status, before it changes the branch kind.

The kind changes because a branch keeps the kind it had at the start. The landing gate `backlog.audit` audits only an implementation branch, and the close after landing runs only for an implementation branch. Without the change to `implementation`, the same branch would land without an audit and the task would stay open. The action starts no new branch and does not change the branch folder.

Find a branch by task ID in codemode:

```js
const id = 'ULT-1'
const { rows } = await ultimate.action('system', 'stream', {
  sources: ['event'],
  kinds: ['coding-workflow.branch-started'],
  text: id,
})
for (const { summary } of rows) {
  if (summary.endsWith('…')) continue // The stream can shorten long summaries.
  const data = JSON.parse(summary)
  if (data.settings.task?.id === id) text(data.branch)
}
```

Use the canonical task ID. The text filter matches part of the event data, so compare the exact ID in `settings.task.id`. The `branch` field is the new branch ID. More than one event can match the task.

## The landing audit

The extension registers the landing gate `backlog.audit` with the workspaces lander. The gate decides each submit before it merges:

1. A submit without a task link, or from a refinement branch, passes. No audit starts.
2. For an implementation branch, code checks the task. A task that the ledger does not hold, an archived task, or a task in another status than `inProgress` blocks. The message names the task ID, its status and the required status.
3. Code checks the branch worktree. A file that the submit commits (`<target>...<tip>`) and that has uncommitted changes there blocks, with its path. Other uncommitted files do not matter.
4. The gate starts one audit conversation for the branch from the `landing-audit` agent in `agents/`, on the `fast` family, in the branch worktree. Its input names the task ID, the ledger folder, the branch worktree, the target, the tip, the divergence and the override reason when present. Every later submit of the same branch sends one more input to that conversation, and the input also names the previous commit: the commit that the conversation's last verdict covered. The agent reads the task, the commit messages and the diff itself, with `read` and `bash`. It does not review code quality and does not run tests.
5. The agent gives two verdicts. **Evidence:** the commit messages, the divergence, the override reason or the task notes prove each acceptance criterion. **Scope:** each changed file is inside an area of the task's Files list. The Files list names areas, each a folder or a file. A folder covers every file under it, new files included. These changes need no entry:
   - a test or a test fixture that serves the task;
   - a change under the ledger folder: task files, the images that the ledger keeps for the task, ledger documentation;
   - documentation that relates to the task, in a doc file, a README or a comment.

   Any other changed file outside the areas is an extra file. The agent ends with one fenced JSON block, which `audit.ts` parses. A user decision that the task notes record, such as a `user decision:` line, meets a criterion without its evidence, and an approved scope change in the notes makes a file part of the scope. The branch records these before it submits, so it needs no override for them.

The JSON block holds the agent's own `decision`, `pass` or `block`. The block must give exactly one row for each acceptance criterion of the task. The parse is lenient beyond that. A row for another positive criterion number is kept, such as the review criterion that the agent adds when the task omits it. Fields that the gate does not use are ignored.

The review criterion is built-in behavior of the agent. A task that changes source ends with the criterion "The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision." The agent adds it once as an extra row when the task omits it, and uses the task's row when the task lists it. It judges the criterion from the Review sections in the task notes: the reviewed ranges together end at the submitted tip, each P0 to P2 finding has a result, and each `fixed in` commit is in the range. A branch that changes no source file records `Review: not run, the branch changes no source file.` A user decision or an override cannot waive the review itself: a `user decision:` line can settle one finding of a review, but it cannot meet the criterion without the review, and an override cannot accept an unmet review criterion.

An unmet criterion or a changed file outside the areas of the Files list blocks. Such an extra file is a scope change: the branch asks the user, or removes the change. An unmet row for a criterion that the task does not list also blocks, as `Criterion <n> (not in the task)`. The message names each criterion by number with its reason, each extra file, and the audit conversation `#id`. Each blocking line ends with the fix for its kind of finding: evidence or a recorded user decision for an unmet criterion, an approved scope change in the task notes or a removed change for an extra file, and a new submit for a `Decision` finding. A listed file or folder that did not change does not block. The audit lists a folder as unchanged only when no file under it changed. A missing or invalid JSON block, a missing or unknown `decision`, or no answer, is a technical error.

The code computes its own decision from the findings: `block` when a finding blocks. When the agent's decision differs, a `Decision` finding names both and blocks. An override cannot accept it, because the two decisions must agree.

A block can be overridden like any gate: submit again with `override: {'backlog.audit': '<reason>'}`. Only the agent reads the reason. It accepts a finding when the reason gives a clear cause that the task does not contradict, and every other finding still blocks. The status and worktree checks ignore the reason.

A pass with a finding that does not block, or with an accepted finding, is a pass with findings. The landing cards of that submission show each finding and each accepted reason, and the branch gets the same text as a note with the audit conversation `#id`. The note goes through `MessagesApi.leaveNote` (`messages`), with `from` the audit conversation and a `requestId` per submission, so it is written while `lineage` is disabled; it stays a `lineage.note` entry for old readers. A clean pass and a block add no findings note or card.

The `backlog.audits` document on the root maps each branch to its audit conversation, with the commit that the conversation's last verdict covered. A gate run after a host restart waits for the same conversation, so a branch has at most one audit. At the gate's deadline or a lander cancel, the gate stops the audit conversation. A host close keeps it.

### The record on the task

Each audit appends one comment to its task, authored `landing-audit`. The record starts `Landing audit #<audit> checked <short commit>: <verdict>.` The verdict is `passed`, `passed with findings` when a finding was accepted, or `blocked`. Then one line follows for each acceptance criterion with the verdict and reason the audit gave, then one line for each criterion that the task does not list, one line for each file outside the areas of the Files list, and the `Decision` line when the two decisions disagree. An accepted finding keeps both reasons: the audit's reason and the reason the override gave. A `Landing audit #<audit> checked <short commit>: technical error, no verdict.` record says that the answer had no usable verdict, or that the audit ended without one. A gate that blocks before an audit runs, such as for a status or an uncommitted file, writes no record. A record the ledger cannot commit leaves the ledger as it was, and the host reports a warning that names the task and the audit.

The gate commits the record in the target branch's ledger before it returns, so a block and a pass are recorded the same way, and the lander's base holds the commit. An audit writes one record for each commit that it gives a verdict on: a second submit of that commit appends no second record, so the task keeps the first verdict, and the reasons that a later override accepted reach only the closing summary. A technical error is no verdict, so the verdict of that commit is recorded after the technical record.

A later submit reads these records as well, and its input names the previous commit, so the audit keeps a verdict that the new commits did not touch. It may reuse an earlier verdict, met or unmet, only when neither the commits since that audit's commit nor anything else that audit read changed what the criterion rests on. It names the audit and the commit when it reuses one, and it says why when it checks a criterion again. When it cannot recover the earlier text or the commit, it checks the criterion again.

The audit conversation is a child of the branch it audits: the gate creates one task owned by that branch, and the audit belongs to that task. The sidebar draws a branch's children, so the branch's In flight row shows one `landing-audit #<id>` line while its audit runs, and a click opens the audit's transcript. The line shows while its audit runs: no setting hides it (ULT-71). After the gate finishes, the audit stays under that branch's Sub-agents group. [Kinds of conversation](../../docs/architecture/conversations-and-branches.md#kinds-of-conversation) compares the landing audit with the other kinds.

## Close a task after landing

When an implementation branch lands, the extension uses the audit verdict for that submission to close the task. It moves the task to the last configured status and commits only its file as `Ledger: close <task>`. A failed push does not stop the close.

The final summary starts with the landing commit, target, lander and number of commits. It records a successful push and any override reasons. The audit supplies the closing sentences. If it supplies none, the host records a warning that names the audit. The task still closes with the landing details.

The close checks only the acceptance criteria that the audit found met. It records the reason for each criterion that an override accepted and leaves it unchecked. It does not change the Definition of Done items.

A landing without an implementation task link or a kept verdict does not write the ledger. A repeated delivery of the same landing does not write it again. If the task's status is no longer `inProgress` or its acceptance criteria changed, the extension does not close it. The branch gets a note with the reason, unless the task is already closed. After a close, the branch gets a note with the task ID, final status and ledger commit. If the write fails, the host records a warning and the branch gets a note. The extension does not retry the write. These notes go through `MessagesApi.leaveNote` (`messages`) from the lander conversation, with a `requestId` per submission, so they do not depend on `lineage`.

## Refining an idea into a task

The extension ships the `refine-task` skill in `skills/refine-task/`. It turns a task in the idea state into a short task that an implementer can build, and it ends with one approval ask. `skills/refine-task/assets/ready-task.md` holds the template of a ready task, `skills/refine-task/assets/epic-plan.md` holds the template of an epic plan, and `SKILL.md` holds the eight steps of a refinement.

The method comes from the `brainstorming` skill of `obra/superpowers`. `SKILL.md` keeps its point: when the agent knows why the user wants the work, it makes the small choices itself and asks the user only what changes the build. The skill reads the project before the first question, sends a first message of about 200 words, and discusses from the scope to the details, one question per message. It shows a visual without a request. `references/` holds the material that applies at one step only: the relationship check, the visuals, the annotated examples, the ledger write and the epic plan.

A refinement is also a planning step. `SKILL.md` defines three levels: a milestone is a theme with no order; an epic is one outcome that needs more than one branch, with no branch of its own, and its children's dependencies give their order; a task is one outcome that one implementation branch builds and lands. The other types of the ledger give the kind of a task, not its level. The size check runs after the first reading, when the discussion grows the scope, and after the review. Its signals are work across three or more modules, and parts with clearly different concerns. A module is a part of the code with its own owner and boundary; the project instructions can say what a module is and set another count. A signal starts the agent's own check. The agent asks the user to split only when it finds a valid cut: each child can land and work alone, or the parts have clearly different concerns. Without a valid cut there is no size question.

When the user agrees to a split, `references/epics.md` replaces the last steps. The approval saves the epic plan in the task's Notes, posts a summary with the children, their parent and their order, and asks one card with four options: **Approve epic**, **Approve and refine the first child here**, **Approve and request refinement of the first child**, and **Change**. The write creates the children first, each in the status that starts a refinement with its part of the user's words and a one-line outcome, sets their order as dependencies, and edits the current task last into the epic with the status for work in progress (`In progress`). An epic in that status offers no **Start branch**, because it has no branch of its own.

Before approval, the branch saves the full draft and refinement review in the task's Notes so the user can check the detail. It then posts a summary that explains the problem, approach, decisions, scope, and tests. The summary shows a useful visual next to its explanation or points to it if it cannot appear inline. A short approval card identifies the task and the draft in Notes. If the user requests a change, the branch saves a new draft with a new label before it asks again.

Each draft note has an unapproved label. Its diagrams are inline, and its images are attached to the task before the note is saved and linked with the label "MOCK, not approved". The task keeps only the images of the current draft: a new draft replaces a changed image and detaches a dropped one, and the approval detaches each image the user did not approve. The approval note identifies the draft the user chose and its approved visuals. The skill writes the approved plan and criteria to their task fields. The description keeps the idea in the user's words. The approval goes into the task: the status `To implement` when the ledger configures it, and an approval note in every case. The approval card also offers **Approve and implement here**: the skill writes no `status`, calls `implement {id}`, and continues with `coding-execution` in the same branch.

The approval card also offers **Approve and request implementation**. The skill writes the plan, criteria and notes with the status `To implement`, as it does for **Approve**. It chooses the implementation branch's folder from the task's Files list and the project's instructions: the folder whose repository holds the files the task changes, or the folder that contains them when the work spans repositories. When the `branch` tool is offered, the skill starts the implementation branch with it: it passes the chosen folder as `path`, the prompt `Start work on ledger task ULT-n.` and `settings: {task: 'ULT-n'}`. It reports the new branch and concludes. When the `branch` tool is not offered or the call fails, the skill concludes with a message to its starter that asks it to start the implementation branch with the `branch` tool, `settings: {task: 'ULT-n'}` and the chosen folder, and names the task ID. It does not retry the call.

## The refinement review

The extension ships the `refinement-review` agent in `agents/`. The skill starts it with `subagent` before the approval ask. It reads the draft as the implementer and cannot ask anyone. It reports four kinds of findings, in this order. An **Evidence gap** is a criterion whose check cannot tell the approved behavior apart from its absence, and it goes in `minor` or `the user`. A **Documentation gap** is a lasting decision with no document that holds it, or a document that the change makes false, and it goes in `the user`. The **Gaps** are the places where a wrong guess would change what gets built, sorted into three piles: answered by the project, with its source; minor, which a sensible implementer settles without a change to what the user gets; and the user. The reviewer uses the project's design documents to check which layer owns the behavior and whether new dependencies are allowed and necessary. **Too much** names the places where the draft gives too much detail. The reviewer reads the task notes as well as the draft, because the notes are part of the task record and a settled decision can be only there. The skill fixes the answered findings, makes the minor ones as its own choices, and asks the user each of the others on its own, the most important first.
