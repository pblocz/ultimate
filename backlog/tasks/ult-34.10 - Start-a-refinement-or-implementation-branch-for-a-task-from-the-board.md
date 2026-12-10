---
id: ULT-34.10
title: Start a refinement or implementation branch for a task from the board
status: Done
assignee: []
created_date: '2026-12-06T14:15:57Z'
updated_date: '2026-12-08T10:19:16Z'
labels:
  - ui
  - ledger
  - coding-workflow
milestone: m-0
dependencies:
  - ULT-34.3
  - ULT-34.5
  - ULT-46
  - ULT-64
parent_task_id: ULT-34
priority: medium
ordinal: 47000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Part of the scoped task workflow (ULT-34). Replaces ULT-26, which is archived, so that the task is a child of ULT-34.

The user's words: "add a button in the backlog surface on each on the card overview of the card details on a task to create a branch for that task. Basically the workflow I want is instead of having to ask or write a task, I will go to the board and just select one of the tasks and say start branch and that will shoot the start branch pointing to that card."

From branch #17425: "Later when we pick the automated flow for backlog and the button to start agent, it should bring this to a new branch and refine it there."

The button is on the task, in the card overview and in the detail view. It starts the branch that the task's status needs:
- a `To refine` task starts a refinement branch;
- a `To implement` task starts an implementation branch.

The branch carries the task as its `task` parameter (ULT-34.5). A refinement branch uses the refinement skill (ULT-34.3).

A branch that the board starts gets its folder through `startBranch`'s `path`, and the board can list the folders with the `branchFolders` action (ULT-46). Which folder a task maps to is a question for this task's refinement. Added in #39793 with the user's approval (messages 560, 564).

Refine this task before implementation.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Only active tasks in `To refine` or `To implement` offer Start branch. Check: `pnpm test extensions/backlog/test/web/branch-start.test.ts`; cover both views, both allowed statuses and refused statuses.
- [x] #2 A card and its task details open the same Start branch dialog for that task. Check: the Board test opens the dialog from each view and checks the task and both branch type explanations.
- [x] #3 The card still opens task details without opening Start branch. Check: the Board test uses the card's detail control and checks that the dialog stays closed.
- [x] #4 Only the dialog's Start button sends a branch start request. Check: the Board test opens and cancels the dialog without a `StartBranchAction` call.
- [x] #5 The dialog waits for both folder reads before it allows Start. Check: the Board test holds each read pending in turn and checks Start stays disabled.
- [x] #6 The default folder is the ledger checkout if listed, else Project root. Check: the Board test uses a listed checkout and an unlisted checkout.
- [x] #7 The picker follows the current folder list. Check: the Board test verifies names and order, reads on open and focus, a valid choice kept on refresh, and a fresh default on reopen.
- [x] #8 A failed folder list shows the reason and leaves Project root available. Check: the Board test rejects `BranchFoldersAction` and checks the inline error and root choice.
- [x] #9 The dialog blocks Start when the composer model check would block it. Check: the Board test covers a pending check, a missing model, an unavailable model, and a `branchDefaults` error.
- [x] #10 Start sends the agreed request. Check: the Board test checks the exact generated text, `settings.task`, the shown `path` for an override, no `path` for Project root, and no `starter`.
- [x] #11 The dialog cannot close while Start is pending. Check: the Board test tries Cancel, Escape and outside dismissal during a pending action.
- [x] #12 A pending start prevents a second start request. Check: the Board test attempts to submit twice before the first request returns and sees one action call.
- [x] #13 A failed start shows its reason inline and preserves a still-listed folder choice. Check: the Board test rejects `StartBranchAction` after an override.
- [x] #14 A successful start opens the returned branch without interrupting independent navigation. Check: the Board test resolves the action both on the Board and after the user leaves it.
- [x] #15 A `To refine` task starts refinement from its card. Check: in a preview with a temporary ledger, use the card, confirm the linked branch kind is `refinement`, and confirm the status stays `To refine`.
- [x] #16 A `To implement` task starts implementation from its task details. Check: in the same preview, use task details, confirm the linked branch kind is `implementation`, and confirm the ledger moves to `In progress`.
- [x] #17 The branch uses the folder shown at Start. Check: in the same preview, select a listed non-default folder and confirm the workspace source matches it, or confirm `cwd` matches it if the branch uses the shared folder.
- [x] #18 The dialog works at 390 px. Check: in the preview at that width, open the dialog, select a folder, and reach Start without clipping.
- [x] #19 The Backlog README and ledger skill explain the Board entry point. Check: read both files and confirm they describe how to start both types, with the folder choice in the README.
- [x] #20 The repository checks and existing branch start tests pass. Check: `pnpm check` and `pnpm test:e2e extensions/backlog/test/e2e/branch-task.test.ts extensions/coding-workflow/test/e2e/start-branch.test.ts extensions/supercoordinator/test/e2e/branch-starter.test.ts`.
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
### Problem

The Board shows a task but cannot start a branch for it. The user must open a conversation and ask for a start or write a request in the Branch composer.

**Why:** "I will go to the board and just select one of the tasks and say start branch and that will shoot the start branch pointing to that card."

### Outcome

The user can start a branch linked to the task from a Board card or task details, in the folder shown in one shared dialog.

### Approach

Add a separate Start branch button to both task views. Reuse the Backlog dialog pattern and the composer folder list and model checks. Read the ledger checkout through `LocationAction`. Call the existing `StartBranchAction` with `settings: {task: id}`, no `starter`, and the selected folder. The server checks the current status, links the task, and updates the ledger as before.

### Scope

**Size:** One branch. Five files in the Backlog extension. No changes to another component.

**Non-goals:**
- Do not change the Branch pill, the start action, question permissions, or the server's task status rules.
- Do not add model choices, root choices, isolation controls, new folder settings, or a move after the start.
- Do not add task editing (ULT-14) or record the start source (ULT-65).
- Do not start in a folder other than the one shown when the user clicks Start.

**Unchanged:** The start action checks the task status and the folder before the branch starts. With no explicit starter, `supercoordinator` can link an existing standing conversation, but it never opens one. A `To refine` start writes nothing to the ledger. A `To implement` start uses the existing event to move the task to `In progress`.

**Files** (in `/repo/src`):
- `extensions/backlog/web.tsx`: Add the card and detail buttons and mount one shared dialog.
- `extensions/backlog/actions.tsx`: Add the dialog, folder and model checks, and start request.
- `extensions/backlog/test/web/branch-start.test.ts`: Test the Board flow and action calls.
- `extensions/backlog/README.md`: Explain the Board start and folder choice.
- `extensions/backlog/skills/ledger/SKILL.md`: Explain the Board entry point for both branch types.

### Decisions

1. Use one task and one branch. Keep the milestone and dependencies. [user, #46977 card 752; ULT-64 decision 2]
2. Add Start branch to the Board card and task details for active tasks in `To refine` and `To implement`. The card's detail button and Start branch button are separate controls. They open task details and the shared dialog, respectively. [user, ULT-34.10 and #46977 cards 726 and 998]
3. Use a shared Start branch dialog with the task ID and title. Explain both types: `To refine` starts refinement, and `To implement` starts implementation. The server uses the current status, not the one from when the dialog opened. [user, #46977 cards 726 and 736; server rule in ULT-34.5]
4. Use the folder names and order from `BranchFoldersAction`. Read on dialog open and window focus. Preselect `LocationAction.checkout` if listed, else Project root. Show the choice in the dialog. Let the user select another listed folder when there is one. Reset the choice for a new dialog. [user, #46977 cards 720, 740 and 746; ULT-46]
5. Wait for both folder reads before allowing a choice or a start. Keep a user's choice on refresh if it is still listed. If the folder list fails, show its error in the dialog without a new toast. Allow Project root as the composer does. [user, #46977 cards 746 and 992; ULT-46]
6. Match the composer default model check with `BranchDefaultsAction` and `useModels`. Show why Start is blocked. Do not add a model picker. If the existing action cannot resolve the project's sole root, show that error. [user, #46977 cards 758 and 1000; ULT-64.2 action contract]
7. Start only on the dialog submit. Send the first input `Start work on ledger task ULT-n.` with the actual task ID. Send `settings: {task: id}` and the selected `path`, except omit `path` for Project root. Omit `starter`. Do not resolve or open a standing conversation from the Board. [user, #46977 cards 990 and 1006; ULT-64.2 decision 1]
8. While the request runs, prevent dismissal and another submit. If it fails, show the reason inline and keep the folder choice if still listed. Do not retry automatically. If the action reports that the branch already started, keep its instruction to open the sidebar instead of sending again. [user, #46977 cards 988 and 1002; existing action error in `extensions/coding-workflow/start.ts`]
9. On success, open the returned branch on the Agent surface. If the user left the Board during the request, do not move them back. [user, #46977 card 1002; composer navigation pattern]

**Prerequisite evidence:** ULT-64.1 landed in `2000e5b0`; ULT-64.2 landed in `dfdee71d`. Both are `Done`. Keep ULT-64 as the dependency. Its epic record still needs to close before implementation starts.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Approved by the user on 2026-12-08 in #46977 (card 1006).
Rejected: ship the detail button first and the Board card later: both use the same dialog and the same server action, so the split adds an approval and a landing without reducing the shared work (card 752).
Rejected: add another branch start mechanism inside Backlog: ULT-64.2 already supplies a start with no `starter`.
Independent refinement reviews: #47581 and #57224. The follow-up decisions are in the plan. The reviewed files and criteria use the `.test.ts` suffix because the test runner excludes `.test.tsx`.
ULT-64.1 and ULT-64.2 have landed and are Done. ULT-64 remains the approved prerequisite and was still `To implement` at this write. No change to its record in this refinement.

Implementation commit `71f9123` on branch `ultimate/2d418b-57961`.

Scope change approved by the user in #57961: a sixth file, `extensions/coding-workflow/ui.tsx`, re-exports `BranchDefaultsAction`, `BranchFoldersAction`, `StartBranchAction` and their types. `ultimate/api-only-imports` lets a browser `.tsx` file reach another extension only through its `ui.tsx`, which Coding Workflow did not have.

Evidence for the preview criteria (a browser check on a temporary ledger, deleted after the run):
- 15: a `To refine` task started refinement from its card; `BranchSettingsDoc` held `{id: 'TASK-1', kind: 'refinement'}` and the ledger kept `To refine`.
- 16: a `To implement` task started implementation from its task details; the settings held `{id: 'TASK-2', kind: 'implementation'}` and the ledger moved to `In progress`.
- 17: with the listed non-default folder `notes` chosen, the branch worked in `<home>/worktrees/130/notes`.
- 18: at 390x844 the dialog's Start button sat at x 305..361, y 577..609, inside both bounds, and started the branch.

Criterion 20: the three named e2e suites pass, 18 tests. `pnpm check` passes its format, lint, type and deps steps. Its `pi-upstream` step fails on `backlog/tasks/ult-68 - Upgrade-Pi-Durable-to-the-newest-version.md`, which commit `6fe60f6e` added before this branch; this branch does not touch it.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as `08c3b470` (merge of `71f9123`) from branch #57961.

A task in `To refine` or `To implement` offers Start branch on its card and in its task details. Both open one dialog for that task: it names the task, explains both kinds, picks the folder and waits for the composer's model check. Start sends `Start work on ledger task ULT-n.` with `settings: {task}`, the shown folder, no `path` for the project root and no `starter`, then opens the branch on the Agent surface unless the user went elsewhere. The folder list and the ledger checkout are read before Start is allowed; a failed start keeps its reason and a still-listed folder; a running start cannot be dismissed or sent twice.

Files: `extensions/backlog/web.tsx`, `extensions/backlog/actions.tsx`, the new `extensions/backlog/test/web/branch-start.test.ts`, `extensions/backlog/README.md`, `extensions/backlog/skills/ledger/SKILL.md`, and the approved `extensions/coding-workflow/ui.tsx`.

Evidence: the 13 new web tests cover criteria 1 to 14; `pnpm test extensions/backlog/ extensions/coding-workflow/` 62 tests pass; the three e2e suites of criterion 20 pass, 18 tests; the lander's `pnpm check` and both suites passed for the landing. Criteria 15 to 18 were checked in a browser on a temporary ledger, deleted after the run: refinement from the card kept `To refine`, implementation from the details moved the task to `In progress`, the chosen `notes` folder was the branch's folder (`<home>/worktrees/130/notes`), and at 390 px Start sat at x 305..361, unclipped. An independent read-only audit found the scope clean and three thin test spots, all fixed before the landing.

Divergence: one file outside the approved five, approved by the user in #57961. The gap found after the landing, the missing family and thinking choices in the dialog, is ULT-34.12.
<!-- SECTION:FINAL_SUMMARY:END -->
