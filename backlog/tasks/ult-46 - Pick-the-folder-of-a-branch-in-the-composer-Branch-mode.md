---
id: ULT-46
title: Pick the folder of a branch in the composer Branch mode
status: Done
assignee: []
created_date: '2026-12-06T18:07:02Z'
updated_date: '2026-12-07T03:04:54Z'
labels:
  - coding-workflow
  - workspaces
milestone: m-1
dependencies: []
priority: medium
type: feature
ordinal: 57000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "a branch always starts in the project and there is no drop-down to select a different one and the branch has neither the capability to change it".

What exists: ULT-7 (Done) added `branch { path }` and the project's `folders` setting.

This task explores the implementation options that fill the gap, compares them, and refines this task into the option that gets picked. Nothing is implemented from this text.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 `branchFolders` returns the project root first, then each key of the `folders` setting that exists as a folder, in the order of the setting. A key whose folder does not exist is left out. Check: a test in `test/e2e/start-branch.test.ts` with a `folders` setting of one folder inside the project root, one outside it, and one that does not exist; `pnpm test:e2e extensions/coding-workflow/test/e2e/start-branch.test.ts` passes.
- [x] #2 Each `branchFolders` entry has its real path and its name: "Project root" for the project root, the path relative to the project root for a folder inside it, the absolute path for a folder outside it. Check: the same test.
- [x] #3 `startBranch {text, path}` with a folder inside the project's Git repository starts the branch with its `cwd` in that folder of its worktree, as `branch {path}` does. Check: a test in `test/e2e/start-branch.test.ts`.
- [x] #4 `startBranch` without `path` starts the branch at the project root, as today. Check: the existing tests in `test/e2e/start-branch.test.ts` pass with no change to their assertions.
- [x] #5 `startBranch` with a `path` that `branchFolder` refuses fails with the `branch` tool's text (`No folder at <path>`, or `<path> is outside the project; list it in the project's folders setting`) and starts no branch. Check: a test in `test/e2e/start-branch.test.ts`.
- [x] #6 In @ultimate's composer, with Branch chosen and two or more entries from `branchFolders`, the `composer.toolbar` shows the drop-down, with every entry by its name and "Project root" selected. Check: a render test in `test/web/`; `pnpm test extensions/coding-workflow/test/web/` passes.
- [x] #7 The drop-down does not show when `branchFolders` returns only the project root. Check: the same test file.
- [x] #8 The drop-down does not show when Normal or Side chat is chosen. Check: the same test file.
- [x] #9 A send with a folder picked calls `startBranch` with that folder's path as `path`. A send with "Project root" picked sends no `path`. Check: the same test file, with a stubbed action call.
- [x] #10 After a send that succeeds, the drop-down shows "Project root" again. Check: the same test file.
- [x] #11 After a send that fails, the pick stays, with the draft and the error, as the composer keeps them today. Check: the same test file.
- [x] #12 On a running preview with two entries in `folders`, a branch sent with a folder picked starts in that folder: its `cwd` in `ultimate.conversations()` is in that folder or in its worktree. Check: the preview, and the `cwd` in the report.
- [x] #13 On a running preview at a 390 px wide viewport, with Branch chosen and no error, the drop-down shows in full and its list opens, or the report names the follow-up task of decision 10. Check: two screenshots, closed and open.
- [x] #14 The Branch mode paragraph of `extensions/coding-workflow/README.md` describes the drop-down, `branchFolders`, and `path` on `startBranch`. Check: `grep -n "always starts at the project root" extensions/coding-workflow/README.md` prints nothing, and the reviewer reads the paragraph.
- [x] #15 The `folders` paragraph of `docs/settings.md` says that the composer's Branch mode lists the project root and the `folders` keys. Check: the reviewer reads the paragraph.
- [x] #16 `pnpm check` passes. Check: `pnpm check` exits with 0.
- [x] #17 With a bad `folders` setting, `branchFolders` fails with the `readFolders` text. Check: a test in `test/e2e/start-branch.test.ts`.
- [x] #18 With a bad `folders` setting, the text shows in the system diagnostics through the `host.notice` of the facet install. Check: the test of criterion 23.
- [x] #19 With a bad `folders` setting and Branch chosen, the drop-down shows an error state with the same text, and Send starts the branch at the project root. Check: a render test in `test/web/`.
- [x] #20 After the setting is fixed, the diagnostic goes away and `branchFolders` lists the folders. Check: a test in `test/e2e/start-branch.test.ts` that fixes the setting and reads the diagnostics and `branchFolders` again.
- [x] #21 On a running preview at a 390 px wide viewport, with a send error showing, the drop-down is visible, or the report names the follow-up task of decision 10. Check: a screenshot.
- [x] #22 The drop-down asks `branchFolders` again each time Branch is chosen, and when the window gets focus back. Check: a render test in `test/web/` that counts the action calls.
- [x] #23 With a bad `folders` setting, the diagnostic shows after the `coding-workflow` facet installs, with no `branchFolders` call, and the facet still installs (its actions answer). Check: a test in `test/e2e/start-branch.test.ts` that writes the bad setting, reloads the extensions, and reads the diagnostics.
- [x] #24 A failed `branchFolders` call raises no notice, and the drop-down shows no toast for it (it passes `onError` to `useAction`). Check: a test in `test/e2e/start-branch.test.ts` that calls `branchFolders` with a bad setting and sees no new `notice` event, and a render test in `test/web/` that sees no notice.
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
**Why:** In the user's words: "there are multiple ways to start a branch. One of those is on a conversation with Ultimate or any other conversation that has the branch tool ... Another option is on the side chat branch pill in that I put the task, the text, and then submit to create a branch directly. That branch will be on the workspace directory ... that has failed already a couple of times when I have tried to do that because it starts in the workspace and I need it to start somewhere else." Success: a branch that the user starts from the composer Branch mode starts in the folder that the user picks. The history shows the failures: #26179 (composer, concluded "ULT-43 did not start"), #22679 and #24344 (composer, Git worktrees made by hand, landing by hand or by a second branch), #28746 (side chat `branch` call without `path`, concluded "ULT-34.2 did not start").

**Outcome:** The composer Branch mode has a folder drop-down that lists the project root and the `folders` keys, and a branch sent from it starts in the picked folder.

**Size:** one branch. One component, `coding-workflow` (about seven files), plus one sentence in `docs/settings.md`.

**Non-goals:**
- Do not let a running branch change its folder. Approach B (a move after the start) was not picked.
- Do not change the `branch` tool or its `path` parameter.
- Do not add a folder pick to the board or to automations. ULT-34.10 and the automations follow-up task (created with this approval) own them.
- Do not add an isolation control to the Branch mode. The isolation follows the folder as today.
- Do not scan the disk or Git for folders. Do not change the format of the `folders` setting.
- Do not change `web/`, `server/`, `lineage` or `workspaces`. The only file outside `coding-workflow` is `docs/settings.md`.
- Do not start a branch in a folder other than the one the drop-down shows when the user presses Enter. If this happens, the work failed, even if a branch starts.

**Decisions:**
1. Approach: pick the folder at the start (approach A), not a move after the start (B), not both (C). [user, #39793 message 560]
2. The drop-down lists the project root and the keys of the project's `folders` setting. No scan of the disk or of Git submodules, no typed path. [user, message 569]
3. Default and reset: the drop-down shows the project root by default. A pick holds for one draft and clears after a send, as the family and thinking choice does (`choose(conversation, {})`, `branchmode.tsx:82`). A change of family or thinking keeps the pick: `chooseFamily` (`branchmode.tsx:108`) replaces the whole per-draft choice today, so it must keep the folder. [user, message 571]
4. Contract: a new read action `branchFolders` returns the folders. `startBranch` takes `path?`, calls `branchFolder` (`branch.ts:62`) before the fork, and passes `cwd` to `lineage.branch` and `configureCoordinator`, as the `branch` tool does (`branch.ts:263-292`). `branchDefaults` does not change. Reason: `branchDefaults` calls `rootFor` and works only from the standing coordinator's composer; the board (ULT-34.10) needs the list too, and a model error must not empty the list. [user, message 581]
5. Place and visibility: a `composer.toolbar` component in `coding-workflow`, next to the model buttons. It shows only while Branch is chosen, and only when `branchFolders` returns more than one entry (or fails, decision 9). The project root shows as "Project root"; the other folders show by the name the card uses (relative to the project root inside it, absolute outside it, as `modeText` does). [user, message 589]
6. Phone: the drop-down must be visible and usable on a phone. Branch mode is offered in @ultimate's composer on a phone (not in the dock composer). The toolbar has `overflow-hidden` and "gives way first" (`web/src/app/composer.tsx:669-671`); the implementer may order the toolbar inside `coding-workflow` so it fits. [user, message 593]
7. Cut: one task, end to end. [user, message 595]
8. Title and type change at the approval write, to the title above and `feature`. [user, message 597]
9. A bad `folders` setting: `branchFolders` fails with the `readFolders` text. `coding-workflow` raises the text as a diagnostic with `host.notice`. The drop-down shows an error state with the same text (so it shows also though the list is unknown). Send stays on and starts the branch at the project root. After the setting is fixed, the diagnostic goes away: `extensions/coding-workflow/server.ts` exports `reloadOnSettings = true`, so the facet reinstalls at each settings save and drops its notices (`docs/extensions/server.md:52,88`). This adds no dependency on another extension. [user, messages 612, 615, 620, 629]
10. Phone: a drop-down that is not visible at 390 px, with or without a send error, does not block ULT-46. In that case, the implementation branch captures one follow-up task in `To refine` for the phone layout of the composer footer (approved by the user in advance), asks the user its placement before the write, and names it in the report. `web/` does not change in ULT-46. Known cause: the footer's error text is `shrink-0 max-w-full` and the toolbar is `overflow-hidden` (`web/src/app/composer.tsx:669-673`); the error stays until the next send. [user, messages 622, 625]
11. Refresh: the drop-down asks `branchFolders` again each time Branch is chosen, and when the window gets focus back (`useAction` with `focus: true`, `web/src/sdk/hooks.ts:464-482`). No live update at a settings save. [user, message 633]
12. Diagnostic trigger: only the facet install raises the notice. The facet reads `folders` when it installs (at start and at each settings save, decision 9) and raises `host.notice` when the read fails; the install read must not make the install fail. A failed `branchFolders` call raises no notice, and the drop-down passes `onError` to `useAction`, so it shows no toast; it shows the text in its error state only. Reason: `host.notice` shows a toast at each call (`server/extensions.ts:518-528`), and decision 11 reads again at each Branch choice and focus. [user, messages 635, 642]

**Files:** (all in `/repo/src`)
- `extensions/coding-workflow/refs.ts`: add `BranchFoldersAction` and its result type; add `path?` to `StartBranchAction`, with its comment.
- `extensions/coding-workflow/start.ts`: the `branchFolders` action; `startBranch` reads `path`, calls `branchFolder` before the fork, and passes `cwd` to `lineage.branch` and `configureCoordinator`.
- `extensions/coding-workflow/branch.ts`: only a helper next to `branchFolder` that lists the folders and their names, if `start.ts` needs it.
- `extensions/coding-workflow/branchmode.tsx`: the pick in the per-draft choice, sent as `path`, cleared after a send; the drop-down component.
- `extensions/coding-workflow/web.tsx`: register the drop-down in the `composer.toolbar` slot.
- `extensions/coding-workflow/server.ts`: `export const reloadOnSettings = true` (decision 9), and the `folders` read at install that raises the notice (decision 12).
- `extensions/coding-workflow/README.md`: the Branch mode paragraph, and the sentence "The composer's Branch mode always starts at the project root."
- `docs/settings.md`: one sentence in the `folders` paragraph: the composer's Branch mode lists the project root and these keys.
- `extensions/coding-workflow/test/`: `test/e2e/start-branch.test.ts` for `path` and `branchFolders`, and one new file in `test/web/` for the drop-down.

Fact for the checks: `extensions/coding-workflow/test/definitions.test.ts` fails before this work (its owner map has no `refinement-review`). The criteria name single test files.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Approved by the user on 2026-12-07 in #39793 (message 647).
Rejected: approach B, a move of the folder after the start: it needs new paths in `workspaces`, `lineage` and `coding-workflow` and a split, and every failure found in the history had a folder known at the start (#39793 message 560).
Rejected: approach C, A then B: the user picked A only (#39793 message 560).
Rejected: two tasks, the host contract first and the drop-down second: two refinements, two branches and two landings for about seven files in one component (#39793 message 595).
Rejected: the drop-down before the host takes `path`: the drop-down would show a pick that `startBranch` ignores, and a branch would start in the wrong folder with no error.
Follow-up tasks from this refinement: ULT-59 (folder choice for automations, depends on ULT-46); ULT-34.10 now depends on ULT-46.

Decision 10: The 390 px preview shows the full picker and menu without a send error. The error clips the picker, but the draft and selection stay. The user placed follow-up ULT-61 in Decoupling coding and Git workflows (#43965, message 656). ULT-46 does not change the shared composer footer.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as `90bc0cf0` (merge of `a2a494e`) on `ulti-agent-main` in `/repo/src`. Not pushed.

Evidence:
- `pnpm check` in `/repo/src` exits 0 on the landed tree (criterion 16).
- `pnpm test extensions/coding-workflow/test/web/` passes 8 tests in 3 files, including the 4 tests of `branchmode.test.ts` (criteria 6 to 11, 19, 22, 24).
- `pnpm test:e2e extensions/coding-workflow/test/e2e/start-branch.test.ts` passes 8 tests (criteria 1 to 5, 17, 18, 20, 23).
- `grep -n "always starts at the project root" extensions/coding-workflow/README.md` prints nothing (criterion 14). `docs/settings.md:95` names the project root and the `folders` keys for Branch mode (criterion 15).
- In the preview, a send with `work` picked started branch #71 with `cwd` under `worktrees/71/work`, and a failed send kept the draft and the pick (criteria 12, 11). The 390 px screenshots are in #43965 (criterion 13).
- Criterion 21 uses the approved phone exception: the send error clips the picker, and ULT-61 in `m-1` tracks that layout issue.
- The reviewer in #43965 approved evidence and scope for `35f09ab..a2a494e`. The landing reported no divergence from the approved scope.
<!-- SECTION:FINAL_SUMMARY:END -->
