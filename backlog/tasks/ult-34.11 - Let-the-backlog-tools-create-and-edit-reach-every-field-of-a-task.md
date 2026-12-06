---
id: ULT-34.11
title: Let the backlog tool's create and edit reach every field of a task
status: Done
assignee: []
created_date: '2026-12-06T14:42:11Z'
updated_date: '2026-12-06T22:41:53Z'
labels:
  - backlog
milestone: m-0
dependencies: []
parent_task_id: ULT-34
priority: medium
ordinal: 49000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The `backlog` tool's `edit` action writes only `status`, `assignee`, `notes` (appended), `plan` (replaced) and `acceptanceCriteria` (added). The extension's `create` action can set a title, a description, labels, a priority, a milestone, a parent and deps, but no later edit can change them.

Two consequences, seen while building the refinement skill (ULT-34.3):
- A refined task cannot put its spec in the description, because the tool cannot change it. The skill writes the spec into the plan field instead.
- A split cannot make its parent an epic, because the tool cannot set the type. The skill leaves the parent's type as it is.

The CLI already supports the fields: `backlog task edit` takes `-t/--title`, `-d/--description`, `--type`, `-p`-style parent and `--dep`. This task gives the tool the same fields, so the refined spec can live in the description and a split can name its parent an epic.

Decided by the user in #19026: create this task, parent ULT-34, label `backlog`.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 An edit of the title renames the task and its file. Check: the e2e test retitles a task, and `git status --porcelain` in the ledger prints nothing, with one file for that task.
- [x] #2 An edit of the description replaces it, a multi-line value included. Check: the e2e test reads `description` from `backlog task view <id> --json` and gets the text it wrote.
- [x] #3 An edit of the type sets it. Check: the e2e test sets `epic`, and `backlog task view <id> --json` reports `"type": "epic"`.
- [x] #4 An edit of the priority sets a configured priority. Check: the scripted test asserts the CLI receives `--priority High`, and the e2e test reads `priority` back from `task view --json`.
- [x] #5 An edit of the milestone sets one. Check: the e2e test reads the milestone from `task view --json`.
- [x] #6 `create` takes a type. Check: the scripted test asserts `--type epic` on `task create`, and the e2e test reads `"type": "epic"` from the task it made.
- [x] #7 An edit of the parent writes `parent_task_id` into the task's file and keeps the task's own ID. Check: the e2e test reads `parentTaskId` and the unchanged `id` from `backlog task view <id> --json`.
- [x] #8 The parent write leaves every other field of the task as it was. Check: the e2e test compares `task view --json` before and after the write, with `parentTaskId` removed from both.
- [x] #9 An edit that names a parent and a field the CLI has makes one commit. Check: the e2e test reads `git log -1 --pretty=%s`, and `git status --porcelain` prints nothing.
- [x] #10 An edit of `deps` replaces the whole list, and `deps: []` clears it. Check: the e2e test reads `dependencies` after writing two, then one, then none.
- [x] #11 An edit of `labels` replaces the whole list, and `labels: []` clears it. Check: the e2e test reads `labels` after writing two, then one, then none.
- [x] #12 An edit whose parent does not exist fails and changes no file. Check: the e2e test asserts the rejection names the parent's ID, and `git status --porcelain` prints nothing.
- [x] #13 An edit whose parent is the task itself, or whose parent's chain reaches the task, fails and changes no file. Check: the e2e test asserts each rejection, and `git status --porcelain` prints nothing.
- [x] #14 An edit with none of the fields fails and names the fields it accepts. Check: the scripted test asserts the message's text.
- [x] #15 The ledger skill names every field `edit` accepts, and the split step of refine-task sets `type: 'epic'` on the grouping task. Check: a read of both files against the parameter list in `extensions/backlog/server.ts`.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Checks pass
- [x] #2 Docs updated
- [x] #3 Final summary written
- [x] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
**Why:** The task's own words: "The extension's `create` action can set a title, a description, labels, a priority, a milestone, a parent and deps, but no later edit can change them." The `backlog` tool's `edit` is the write an agent uses during a branch. When a refined task needs a corrected title, a corrected description, the type `epic` for a grouping task, a parent, different dependencies or different labels, the agent must leave the tool and run the Backlog CLI in a terminal. That write bypasses the commit in the checkout that holds the ledger, the write queue, and the one-line answer the tool returns. Success looks like this: one `edit` call writes any field the ledger holds, and one commit records it.

**Outcome:** The `backlog` tool's `edit` changes an existing task's title, description, type, parent, dependencies, labels, priority and milestone, `create` takes a type, and each write is one commit in the checkout that holds the ledger.

**Size:** One branch, one component: the backlog extension. `extensions/backlog/server.ts`, two test files, `extensions/backlog/README.md`, the extension's two skill files, and the extension's own `package.json` with `yaml` plus its entry in `pnpm-workspace.yaml`.

**Non-goals:**
- Do not add these fields to the Backlog surface. The board's New task form and its detail view stay as they are. ULT-14 owns editing a task from the board.
- Do not write any other field into a task file. The CLI keeps every field it has, and the frontmatter write covers the parent only.
- Do not renumber or rename a task that gets a parent.
- Do not clear a priority.
- Do not move where the refine-task skill writes the spec. It keeps the plan field.

**Decisions:**
1. The parent comes from the extension's own write, not from the CLI, because `task edit` has no `--parent` option in Backlog.md 1.57.4, which is also the latest release. `-p/--parent` exists only on `task create`. [user, #35626]
2. The extension writes the parent with `yaml`'s `parseDocument`, sets the `parent_task_id` key, checks `doc.errors`, and serializes the document. The other frontmatter lines keep their exact text, so a task file's diff shows only the line the write names. A one-line text replacement is not acceptable. [user, #35626]
3. A task that gets a parent keeps its own ID and its file name. Backlog's own `create -p` gives a child the ID `<parent>.<n>`; the extension does not renumber. [user, #35626]
4. The edit gains the title, the description, the type, the parent, the dependencies, the labels, the priority and the milestone. [user, #35626]
5. The `create` action takes a type too, so a split starts its epic in one write. [user, #35626]
6. `deps` replaces the whole list, and `deps: []` clears it through `--clear-deps`. [user, #35626]
7. `labels` replaces the whole list, and `labels: []` clears it through `--clear-labels`. [user, #35626]
8. An edit never empties a text field: an empty value throws "… is a non-empty text value", as every text field does today. [user, #35626]
9. A priority is set and never cleared, because the CLI has no way to clear one: `--priority ""` leaves the value as it was. [user, #35626]
10. The refined spec stays in the plan field of a task, and the description stays the idea in the user's words. The README's reason for that choice changes, because the tool can now write the description. [user, #35626]
11. The parent write fails when the parent is the task itself, and when the parent's own chain of parent tasks reaches the task. A loop is an impossible state, and the extension is the only place that can refuse it. [user, #35626]
12. The extension's two skill files change here: the ledger skill names every field `edit` accepts, and the split step of refine-task sets `type: 'epic'` on the grouping task, as ULT-34 decision 13 requires. [user, #35626]
13. The work is one branch, not a split: one code path in one file, one guard, one commit subject. [user, #35626]
14. The project-instruction sentence in `/repo/data/agents/server/workspace/AGENTS.md` that gives `backlog task edit ULT-n --type epic` as the example and cites this task changes with the new `src` pointer commit in `/repo`, not in this branch. [user, #35626]
15. The task is renamed to "Let the backlog tool's create and edit reach every field of a task". [user, #35626]

**Context, not decisions:**
- The CLI's `task edit` takes `-t/--title`, `-d/--description`, `--type`, `--dep/--depends-on` (which sets the whole list), `--clear-deps`, `-l/--label`, `--add-label`, `--remove-label`, `--clear-labels`, `--priority`, `-m/--milestone` and `--clear-milestone`. `task create` takes `-p/--parent` and `--type`.
- `-t` renames the task's file. In a checkout, that shows as a deleted path and an untracked path, and the existing `write()` stages both, so the commit records a rename.
- `backlog task view <id> --json` returns the task's `path`. It is relative to the folder that holds the ledger folder, not to the ledger folder. Resolve it there, and read it after any CLI edit of the same write, because a rename moves it.
- The parent checks run before the CLI part of the same edit, so a rejected parent leaves the task as it was, the CLI fields included.
- A hand-written `parent_task_id` is read by the CLI: `task view` returns `parentTaskId`, and the parent lists the task among its Subtasks. A later CLI edit keeps it, and the next `create -p` does not reuse its ID.
- The description lives in the file's body under `<!-- SECTION:DESCRIPTION:BEGIN -->`, not in the frontmatter, so a frontmatter write does not touch it.
- A ledger made with `backlog init` does not list `epic` among its types, and `--type epic` fails there with "Invalid type: epic". The e2e test's temporary ledger must list `epic` in its `types`, as `/repo/src/backlog/config.yml` does.
- The CLI validates a dependency and a parent at creation and rejects one that does not exist. It also refuses a dependency that is the task itself or forms a cycle. The extension's own write must check the parent itself.
- The extension's `TaskSummary` has no type field, so the board is unchanged by a type write.
- `/repo/src` is the main checkout of the ledger, and `Dockerfile` installs with `pnpm install --frozen-lockfile`, so `pnpm-lock.yaml` must be regenerated with the new extension importer.

**Files:** All in `/repo/src`.
- `extensions/backlog/server.ts`: the `create` and `edit` parameters; the description the model reads; the guard that an edit needs a field; the CLI arguments for each field; the frontmatter write for the parent; the commit subject.
- `extensions/backlog/test/server.test.ts`: the scripted-CLI tests, one per new field and one for the file write.
- `extensions/backlog/test/e2e/tool-writes.test.ts` (new): the real `backlog` CLI against a temporary ledger, which proves the CLI accepts the arguments and that the task reads back whole after the frontmatter write.
- `extensions/backlog/README.md`: the `create` and `edit` lines, the rule that says the CLI is the only writer, and the refine-task paragraph's reason for the plan field.
- `extensions/backlog/skills/ledger/SKILL.md`: the sentence that says what `edit` changes.
- `extensions/backlog/skills/refine-task/SKILL.md`: the split step, which sets `type: 'epic'` on the grouping task.
- `extensions/backlog/package.json` (new) and `pnpm-workspace.yaml`: `yaml` at 2.9.0 in the extension's own module, and the folder in the workspace list, as `extensions/claude-code` does with `undici`.
- `pnpm-lock.yaml`: the generated lock, which gains the extension's importer.

**Boundary:** one component, so no diagram.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Approved by the user on 2026-12-06 in #35626.
Rejected: split into two tasks, the CLI fields then the parent write: one code path in one file, and the README, the tool description and the skills would change twice.
Rejected: split by mechanism, the frontmatter write first and then the fields: the frontmatter write exists only for the parent field, so alone it proves nothing.
Rejected: hold the task on an upstream Backlog.md change that adds --parent to "task edit": the extension can write the field itself, and every other field would wait.
The task's description says the CLI supports a -p-style parent on "task edit". It does not; decision 1 records that.
The user questioned adding type to "create" while reviewing the non-goals, and decided that create takes a type too (decision 5).
The rename was made with "backlog task edit -t", because the tool cannot rename a task until this task lands.

Implementation branch: #37974.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as `a339845a` on `ulti-agent-main` in /repo/src from #37974, a merge of `6be7d70d`. `create` and `edit` now reach every field of a task: `edit` takes title, description, type, parent, deps, labels, priority and milestone, and `create` takes type. The CLI has no `--parent` on `task edit`, so the extension writes `parent_task_id` with `yaml` `parseDocument` and keeps the task's own ID. The existence, self and cycle checks run before any part of the edit writes.

Evidence on the landed commit, run in /repo/src: `vp check` passes (1119 files formatted, 976 files with no lint or type error); the Backlog fast tests pass (32 of 32); the Backlog end-to-end tests pass (7 of 7), including the new `test/e2e/tool-writes.test.ts`. Criterion 15 is proved by the read of `skills/ledger/SKILL.md` and `skills/refine-task/SKILL.md` against the parameter list in `extensions/backlog/server.ts`. The independent evidence and scope audit in #38558 passed both verdicts.

After the landing, `pnpm install` in /repo/src linked `yaml` into `extensions/backlog/node_modules`. Before that command, the extension could not import `yaml` in the main checkout, and the tests failed there. Divergence: none.
<!-- SECTION:FINAL_SUMMARY:END -->
