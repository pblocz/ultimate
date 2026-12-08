---
id: ULT-34.12
title: Choose the branch's model family and thinking level in the Start branch dialog
status: Done
assignee: []
created_date: '2026-12-08T10:19:00Z'
updated_date: '2026-12-08T16:25:34Z'
labels:
  - ui
  - ledger
  - coding-workflow
milestone: m-0
dependencies: []
parent_task_id: ULT-34
ordinal: 83000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Found after ULT-34.10 landed (`08c3b47`).

The user's words: "There is a gap in the implementation, no family and thinking drop-down is provided" and "This is a gap then that came unnoticed, on the conversation it was specifically raised to use the same approach as the branch pill, which has it".

The Start branch dialog starts the branch on the coordinator's family and thinking level. The conversation that approved it asked the dialog to follow the Branch pill, which shows both choices.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The Model family select offers `Coordinator default` first, then each family that runs a model, in the families order. Check: `pnpm test extensions/backlog/test/web/branch-start.test.ts`, in a case that reads the select's options.
- [x] #2 A resolved model without reasoning shows no Thinking select. Check: the same test, with a defaults answer whose model has `reasoning: false`.
- [x] #3 The Thinking select offers the levels of the model the choices resolve to, selected at the level the defaults answer holds, else `off`. Check: the same test reads the select's options and value.
- [x] #4 A family change reads the defaults again with `{family}` and clears a chosen level. Check: the same test checks the `branchDefaults` call arguments and the Thinking value.
- [x] #5 A level change reads the defaults again with `{family, thinkingLevel}`. Check: the same test checks the `branchDefaults` call arguments.
- [x] #6 When the answer holds a model, the line under the selects reads `Runs on <provider>/<modelId> at thinking <level>.` Check: the same test reads the rendered text.
- [x] #7 While a changed choice's read runs, Start stays disabled; when its answer holds an available model, Start is enabled. Check: the same test holds the read, then resolves it.
- [x] #8 Start sends the chosen `family` and `thinkingLevel`, and leaves out each one not chosen. Check: the same test reads the `startBranch` arguments for a start with both, and for a start with neither.
- [x] #9 A family whose model has no login here shows the reason the defaults answer holds and keeps Start disabled; another family enables it. Check: the same test with a defaults answer that holds that error.
- [x] #10 While the families are absent, the family select offers `Coordinator default` only, and Start still runs on the coordinator default. Check: the same test renders with no families.
- [x] #11 A branch started from the dialog on a chosen family and level records that family and runs at that level. Check: in a preview with a temporary ledger, start one from the dialog, then read the branch's `models.family` document (the chosen family) and its agent's thinking level (the chosen one); the model is the preview's pinned `instance.model`; report the three values.
- [x] #12 The dialog fits at 390 px with the two selects and the line, and Start is reachable. Check: in a preview at 390x844, report Start's bounds inside the viewport.
- [x] #13 The Backlog README explains the family and thinking choices and their defaults. Check: read `extensions/backlog/README.md`.
- [x] #14 The repository checks and the Backlog suites pass. Check: `pnpm check` and `pnpm test extensions/backlog/`.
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

The Start branch dialog starts every branch on the coordinator's model family and thinking level, and it offers no way to change them. The Branch pill in @ultimate's composer offers both, and sends them with the start. ULT-34.10 decision 6 excluded model choices from the dialog, so it landed with the model check only, and the user reported the gap right after that landing.

**Why:** "There is a gap in the implementation, no family and thinking drop-down is provided." And: "This is a gap then that came unnoticed, on the conversation it was specifically raised to use the same approach as the branch pill, which has it."

### Outcome

The Start branch dialog offers the branch's model family and thinking level with the Branch pill's choices, defaults, reasons and request, and the started branch runs on them.

### Approach

Add a `Model family` select and, when the resolved model reasons, a `Thinking` select to `StartBranchSession` in `extensions/backlog/actions.tsx`, beside the Folder select.

- The family list is the shared browser copy of the families (`useFamilies` from `@ultimate/ext/models/ui.tsx`): `Coordinator default` first, then each family that runs a model (`runsOn`), titled by `familyTitle`.
- The level list is the `thinkingLevels` of the model the choices resolve to (`useModels` on the `branchDefaults` answer), selected at the level the answer holds, else `off`, as the composer's thinking control does.
- Every change reads `coding-workflow.branchDefaults` again with `{family, thinkingLevel}`, only the chosen ones, so the blocked reasons are the composer's own. A family whose model has no login here gets its reason from that answer (`onFamily` refuses it in `lib/agents.ts`), and the dialog adds no check of its own.
- A family change clears the level, as `useBranchTarget` does.
- When the answer holds a model, a muted line under the selects names it and the level: `Runs on <provider>/<modelId> at thinking <level>.`
- Start sends `family` and `thinkingLevel` only when chosen, beside the folder, `settings: {task}` and no `starter`.
- The session mounts at each opening, so the choices reset with the folder.

### Scope

**Size:** One branch, one component: `extensions/backlog`. Three files.

**Non-goals:**
- Do not change the Branch pill, the composer's model and thinking controls, or the models extension.
- Do not change `coding-workflow.branchDefaults` or `coding-workflow.startBranch`, or how a start resolves a family and a level.
- Do not offer single models, a model search, or a login control in the dialog.
- Do not change the Folder choice, the row that explains both branch kinds, the start text, `settings: {task}`, the missing `starter`, or the ledger write.
- Do not remember the family or level for the next opening of the dialog.
- Do not record who started the branch: ULT-65 owns that.

**Unchanged:** The Folder choice and its reads, the row that explains both branch kinds, the start text `Start work on ledger task ULT-n.`, `settings: {task}`, no `starter`, the ledger write, and a failed start keeping its reason and the folder.

**Files** (in `/repo/src`):
- `extensions/backlog/actions.tsx`: the two selects with the family read and the level list, the muted line, and the choices in both calls.
- `extensions/backlog/test/web/branch-start.test.ts`: the new cases for the choices, the reasons and the request.
- `extensions/backlog/README.md`: the family and thinking choices in the dialog description.

**Related tasks:**
- ULT-34.10: it landed this dialog, and its decision 6 excluded model choices. This task reverses that.
- ULT-65: it records who started a branch, from the pill or the Board, and changes the same dialog later. No order is needed.

### Decisions

1. Offer the family and the level in two native selects in the dialog, not the pill's controls. The behaviour is the pill's unchanged: the same defaults, the same level per family, the same reasons, the same request. Rejected: pill-style controls in the dialog, because they need more markup and tests for the same reads and request, and the dialog's own style uses selects; rejected: one shared control in the models extension, because it changes a second component and the composer's tests, and that export does not exist today. [user, #59876 card 1028 and the reply to card 1034]
2. Show the model and the level the choices resolve to, in a muted line under the selects. [user, #59876 card 1030]
3. When the chosen family's model has no login here, name the reason `branchDefaults` returns and keep Start disabled. The dialog gets no login control. Rejected: a Log in control in the dialog, because the models extension does not export that opener and the composer's own check does not log in either. [user, #59876 card 1032]
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Approved by the user on 2026-12-08 in #59876 (card 1048).
Rejected: pill-style controls in the dialog: the same reads and request with more markup and tests, and the dialog's style uses selects (card 1028).
Rejected: one shared control in the models extension, used by the dialog and the composer: it changes a second component and the composer's tests, and that export does not exist today (card 1028).
Rejected: prove the family's model in a preview with `instance.model: null`: it needs a login and its own preview settings, and the user accepted the recorded family, the chosen level and the preview's pinned model as the evidence (card 1042).
Refinement review: the reason for a family whose model has no login here comes from `branchDefaults` (`onFamily` in `lib/agents.ts` refuses it), so the dialog shows that answer's error and adds no check of its own (criterion 9).

Implementation evidence (branch ultimate/2d418b-60462, commits 7f4e0685 and f4f78be0):

- `pnpm test extensions/backlog/` = 53 tests passed, including the 5 new cases in `extensions/backlog/test/web/branch-start.test.ts` (families order and filter, Thinking levels and no level without reasoning, both reads' arguments, the held read, the no-login reason, the request with and without choices).
- `pnpm check` passed (format, lint, types, deps, pi-upstream).
- Criteria 11 and 12, preview: a throwaway e2e test on the project's faux-server harness (`prepareFauxServer` + Chromium through `playwright-core`), with a temporary project, a real ledger through the `backlog` CLI, and project families default=faux/faux-1 (off), review=faux/faux-2 (high), empty=none. Deleted after the run; the checks were:
  - family select options `Coordinator default, Default, Review, Fast, Tiny, Design`, values `'', default, review, fast, tiny, design`; the family that runs no model (`empty`) was not offered.
  - Thinking select options `off, minimal, low, medium, high`, value `off` for the coordinator default; after choosing review, value `high` and the line `Runs on faux/faux-2 at thinking high.`; after choosing medium, `Runs on faux/faux-2 at thinking medium.`
  - Start at 390x844: `{"x":308.75,"y":629.1875,"width":56.25,"height":32}` (right edge 365, bottom 661.19, inside the viewport); the family select at 390 px measured scrollWidth 164 = clientWidth 164, so `Coordinator default` reads whole.
  - Started branch #52: `models.family` = `{"name":"review"}`, agent thinkingLevel `medium`, agent model `faux/faux-2`.
  - Divergence from criterion 11: the `instance` extension is disabled in the user's settings, so the preview was not an `instance start` and has no `instance.model` pin. The harness runs each family on its own model, which the families above set.
- Review: read-only reviewer, range 56c0a915..7f4e0685, APPROVED with four non-blocking P3 findings; 7f4e0685 answered three (controls unmounted during a read, alphabetical families in the order test, an exact call list that depended on the harness cache).
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as `90c72c38` on `ulti-agent-main` in `/repo/src` (merge of `f9937a2` from #60462), in three commits. Not pushed.

**What changed:** three files, all inside the approved Files list.
- `extensions/backlog/actions.tsx`: two native selects beside Folder in the Start branch dialog, families from `useFamilies`, levels from the model the choices resolve to, a re-read of `coding-workflow.branchDefaults` on every change, a muted line that names the resolved model and level, and `family`/`thinkingLevel` sent only when chosen.
- `extensions/backlog/test/web/branch-start.test.ts`: 5 more tests, 18 in the file.
- `extensions/backlog/README.md`: the dialog's controls.

The Branch pill, the composer controls, the models extension, `branchDefaults` and `startBranch` did not change. No remembered choice, no login control, no single-model choice.

**Evidence on the landed tree:**
- `vp check`: 1129 files formatted, no lint or type error in 988 files, `pi-upstream` included.
- `extensions/backlog/` tests: 53 passed in 3 files, `branch-start.test.ts` with 18.
- The look: approved by the user on #60462 card 1053 after a preview.
- Criteria 11 and 12: the preview route differs from the plan because `instance` and `browser` are disabled in the user's settings. The evidence is a throwaway e2e run on the project's faux-server harness with Chromium through `playwright-core`, a temporary project, a real ledger, and families `faux/faux-1` off plus `faux/faux-2` high, so each family ran on its own model. The file was deleted after the run; the commands and output are in this task's notes.
- The read-only review found two non-blocking points, both fixed in `f4f78be0` and `f9937a28`, and the third preview run confirmed the settled look.

**Divergence:** none in design. The preview route above differs from the plan's `instance` route, and the user approved the look before the last two commits; the settled look did not change.

**Pending:** the `src` pointer for this landing is not committed in `/repo`.
<!-- SECTION:FINAL_SUMMARY:END -->
