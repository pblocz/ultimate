---
id: ULT-34.13
title: Show the model family color and the thinking icon in the Start branch dialog
status: Done
assignee: []
created_date: '2026-12-08T21:19:23Z'
updated_date: '2026-12-09T02:38:39Z'
labels:
  - ui
  - ledger
  - coding-workflow
milestone: m-0
dependencies: []
parent_task_id: ULT-34
ordinal: 84000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Found after ULT-34.12 landed (`90c72c38`).

The user's words: "Let's do a follow up to ukt-34.12 ... the backlog branch modal. It is missing the nice visualizing of the model family, color and the thinking icon, as the chat uses."

The Start branch dialog offers the family and the thinking level as two native selects with plain text. The composer's Branch mode shows the same two choices with the family's color dot, the family title, and the thinking brain icon.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The dialog renders no native select for the family or the level. Check: `pnpm test extensions/backlog/`, in a case that asserts no element carries the id `backlog-start-branch-family` or `backlog-start-branch-thinking`.
- [x] #2 Before the first answer arrives, both triggers are disabled and read `model…` and `thinking…`. Check: the same test holds the first `branchDefaults` read, then resolves it.
- [x] #3 The family trigger holds the color dot of the family the answer resolves to. Check: the same test reads the dot's background color.
- [x] #4 The family trigger reads `FamilyTitle (provider/modelId)` from the answer, as the composer's model button reads it. Check: the same test reads the trigger's text.
- [x] #5 The family list offers `Coordinator default` first, then each family that runs a model, in the families order. Check: the same test opens the list and reads the row texts in order.
- [x] #6 Each family row holds its color dot, its title, and `modelId · level`. Check: the same test reads one row's children.
- [x] #7 The family list checks the row of the family the answer resolves to, and only that row. Check: the same test reads the check marks.
- [x] #8 With no families loaded, the family trigger shows the `CpuIcon` and `provider/modelId`, and the list offers `Coordinator default` only. Check: the same test renders with no families.
- [x] #9 With no family and no model, the family trigger shows the `CpuIcon` and `no model`. Check: the same test with an answer that holds an error and no model.
- [x] #10 A family change reads `branchDefaults` again with `{family}` and clears the chosen level. Check: the same test checks the `branchDefaults` arguments and the thinking trigger after the change.
- [x] #11 While a changed choice is read, the thinking trigger is disabled and the family trigger is not. Check: the same test holds that read.
- [x] #12 The thinking trigger renders only when the resolved model reasons, and reads the level the answer holds. Check: the same test with a `reasoning: false` answer, and with a level.
- [x] #13 The thinking trigger's brain icon is brand-colored when the level is not `off` and muted at `off`. Check: the same test reads the icon's class.
- [x] #14 The thinking list offers the resolved model's `thinkingLevels` with a check on the current one. Check: the same test opens the list and reads the rows.
- [x] #15 A level change reads `branchDefaults` again with `{family, thinkingLevel}`. Check: the same test checks the `branchDefaults` arguments.
- [x] #16 Start sends the chosen `family` and `thinkingLevel` and leaves out each one not chosen. Check: the same test reads the `startBranch` arguments for a start with both and for a start with neither.
- [x] #17 A family whose model has no login here shows the answer's reason and keeps Start disabled. Check: the same test with an answer that holds that error.
- [x] #18 At 390x844 the two controls sit on their own rows, the family title reads whole, and Start is inside the viewport. Check: a preview at 390x844; report both triggers' bounds, the family title span's `scrollWidth` and `clientWidth`, and Start's bounds.
- [x] #19 The user approved the look of the two controls on a preview screenshot at 390x844 and at the desktop width. Check: the approval card in the implementation conversation.
- [x] #20 The Backlog README describes the two controls. Check: read `extensions/backlog/README.md`.
- [x] #21 The models README names the dialog where a family shows with its color, and lists the three exports. Check: read `extensions/models/README.md`.
- [x] #22 `pnpm check` and `pnpm test extensions/backlog/` pass. Check: run both.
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

The Start branch dialog in `extensions/backlog/actions.tsx` offers the model family and the thinking level as two native selects, labelled `Model family` and `Thinking`, with plain text. A native select shows no family color, and the dialog gives no hint of the model behind a family or of the level the branch will run at, apart from a plain line under the selects. The composer's Branch mode shows the same two choices with the family's color dot, the family title with its model, and the brain icon on the thinking control. A person who starts a branch from the board therefore sees the choice in a way that hides which family runs and how much it thinks.

**Why:** "It is missing the nice visualizing of the model family, color and the thinking icon, as the chat uses." Success: a person chooses the family and the level in the dialog and sees the same controls as the composer's Branch mode.

### Outcome

The Start branch dialog offers the model family and the thinking level with the composer's Branch-mode controls (the family color dot, the family title with its model, the thinking brain icon), with the behavior that ULT-34.12 landed unchanged.

### Approach

Replace the two native selects and the `Runs on …` line in `StartBranchSession` with two controls, one on each row, built from the models extension's browser pieces and the `Popover` components. Both read the answer of `coding-workflow.branchDefaults` that the dialog already reads.

- The family trigger is a button with the dialog's `input` frame, the dot and the text at the composer's `font-mono text-[11.5px]`, and a `ChevronDownIcon` at the right, as the subagents' `ModelField` frames a choice inside a dialog (`extensions/subagents/fields.tsx`).
- Its text is what the composer's model button reads: the family title, then `(provider/modelId)`. The family comes from `familyOf(families, answer.model, answer.thinkingLevel, answer.family)` and the model from `answer.model`, which are the composer's own sources (`extensions/models/web.tsx:60`). The family title is its own span and always reads whole; the model part truncates, and the trigger's `title` holds the whole text.
- The cases that are not a family follow the composer's button (`extensions/models/web.tsx:79-96`): with no family (`answer.family` null and the model not the default family's) or with no families loaded, the trigger shows `CpuIcon` and `provider/modelId`; with no model at all, it shows `CpuIcon` and `no model` in the warning color.
- Before the first answer arrives, both triggers are disabled and read `model…` and `thinking…`, as the composer's buttons do (`extensions/models/web.tsx:79-91`, `:107-120`). The thinking row settles to the level, and leaves when the model does not reason.
- The family list is a `Popover` with a `Model family` header, then the rows of the composer's picker (`extensions/models/picker.tsx:246-292`): `Coordinator default` first with `CircleDotIcon` and the hint that it clears both choices, then each family that runs a model, in the families order, with `CheckIcon` (brand on the current family), `FamilyDot`, the family title, and `modelId · level` at the right. There is no search field.
- The thinking trigger appears only when the model the choices resolve to reasons. It holds `BrainIcon`, in the brand color when the level is not `off`, the level, and a `ChevronDownIcon`. Its `Popover` has a `Thinking` header and the resolved model's levels, each with a check on the current one, as the composer's thinking popover lists them (`extensions/models/web.tsx:104-176`). The `⇧ Tab cycles` footer does not apply: the dialog has no cycle.
- Every change still reads `coding-workflow.branchDefaults` again with only the chosen arguments, a family change still clears the chosen level, the reasons that disable Start stay the same, and Start still sends `family` and `thinkingLevel` only when chosen. The dialog's session still mounts at each opening.
- The thinking trigger stays disabled while a changed choice is read, because the held answer still carries the level of the family the user left (`extensions/backlog/actions.tsx:522-523`). The family trigger stays available, so a second family starts its own read.
- Each trigger carries an `aria-label` (`Model family`, `Thinking`), because the visible labels are gone.

### Scope

**Size:** one branch, two components: `extensions/backlog` (the dialog, its tests and its README) and `extensions/models` (three exports in `ui.tsx` and one paragraph of `README.md`). Five files.

**Non-goals:**
- Do not change the composer's model and thinking controls, the models picker, or any other behavior of the models extension. Its only changes are the three exports and the README paragraph.
- Do not change `coding-workflow.branchDefaults` or `coding-workflow.startBranch`, or how a start resolves a family and a level.
- Do not offer a search field, a single model, a login control, or a key that cycles the levels in the dialog.
- Do not remember the family or the level for the next opening.
- Do not change the Folder choice, the row that explains both branch kinds, the start text, `settings: {task}`, the missing `starter`, or the ledger write.
- Do not record who started the branch: ULT-65 owns that.

**Unchanged:** The family and level behavior ULT-34.12 landed: every change reads `branchDefaults` again with only the chosen arguments, a family change clears the chosen level, a resolved model without reasoning shows no thinking control, a family whose model has no login keeps Start disabled with the answer's reason, Start sends each choice only when chosen, and each opening starts on `Coordinator default`.

**Files** (in `/repo/src`):
- `extensions/backlog/actions.tsx`: the two controls, their lists and their arguments, in place of the two selects and the line.
- `extensions/backlog/test/web/branch-start.test.ts`: the cases for the controls, their lists and their requests, in place of the select cases.
- `extensions/backlog/README.md`: the dialog's controls.
- `extensions/models/ui.tsx`: exports `familyOf`, `thinkingOf` and `modelIdOf`, which `extensions/models/families.tsx` already defines.
- `extensions/models/README.md`: the paragraph that names where families show with their color, and the list of exported family helpers.

**Related tasks:**
- ULT-34.12: it landed the dialog with the two native selects and the `Runs on …` line; this task replaces them.
- ULT-65: it records who started a branch and changes the same dialog later. No order is needed.

### Decisions

1. Two controls in the dialog replace the two native selects; the models extension gets no new control. Rejected: a shared control exported from the models extension, because it changes a second component and its tests while the composer does not adopt it here. [user, card 1159]
2. The family control shows what the composer's model button shows: the family's color dot, `FamilyTitle (provider/modelId)`, and a chevron. Its list shows the `Coordinator default` row first, then each family that runs a model with a check on the current one, its color dot, its title, and `modelId · level`. [user, card 1193 and the reply to card 1220]
3. The thinking control is the composer's brain button: the brain icon in the brand color when the level is not `off`, the level, and a chevron that opens the resolved model's levels with a check on the current one. Rejected: a row of level buttons, because six levels do not fit at 390 px. [user, card 1211]
4. The two controls take one row each, at full width. [user, card 1215]
5. The controls carry no visible label; the family list and the thinking list each keep a header that names it, as the composer's thinking popover does. [user, card 1217]
6. The dialog shows no line under the controls: the family button carries the family and the model, and the thinking button carries the level. This removes the `Runs on …` line and the criterion that proved it. [user, card 1226]
7. The family resolution rule stays defined once, in the models extension: `familyOf`, `thinkingOf` and `modelIdOf` become exports of `extensions/models/ui.tsx`, and the dialog imports them by name, as it imports `runsOn`. Rejected: a copy of the rule in the dialog, because it can drift from what the conversation shows. [user, card 1261]
8. The trigger's text is the composer's: mono at 11.5 px, the family title never cut, the model part truncated, and the whole text in the trigger's `title`. [fact: `extensions/models/web.tsx:39` and `:85-96`, and a family title of at most 24 characters by `isFamilyName` in `extensions/models/refs.ts`]
9. Before the first answer arrives, the two triggers are disabled and read `model…` and `thinking…`, as the composer's buttons do. [user, card 1270]
10. `extensions/models/README.md` records the dialog among the places where a family shows with its color, and the three new exports. [user, card 1273]
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Approved by the user on 2026-12-08 in #62404 (card 1292).
Rejected: a shared control exported from the models extension: it changes a second component and its tests while the composer does not adopt it here (card 1159).
Rejected: decorate the native selects only: the option rows and the closed control stay plain text, so most of the missing visualisation stays (card 1159).
Rejected: a row of level buttons: six levels do not fit at 390 px (card 1211).
Rejected: keep the `Runs on …` line: the family button already carries the family and the model (card 1226).
Rejected: copy the family resolution rule into the dialog: it can drift from what the conversation shows (card 1261).
Refinement review run twice (independent, isolation none). It found the three helpers the dialog cannot import, the loading state that would flash `no model`, and the models README sentence that the exports make false. All three are settled in this task.

## Implementation round, branch #71248 (tip b92c1326)

**Approved look, card 1311** (round two): the user first asked for two changes on round one (card 1308): one label that encompasses both controls, and the same chevron on the folder choice and the two model controls.

- Decision 4 and 5 changed: a `Model` label now sits above both controls, and the two controls form a `role="group"` labelled by it. The thinking control leaves the group when the resolved model does not reason.
- The folder choice keeps its native `<select>` and its behaviour; it hides the browser's arrow (`appearance-none pr-7`) and draws the dialog's own `ChevronDownIcon` at 11px from its right edge (its 1px border plus the 2.5 padding the two controls use). All three chevrons are the same icon at the same place.
- `extensions/backlog/README.md` and the test record both.

**Evidence**

- Criteria 1-17: `extensions/backlog/test/web/branch-start.test.ts`, 22 cases, each named after the behaviour it proves. The suite has no DOM: it mocks `@/components/ui/popover` so a trigger hands the test its click and a closed list creates no rows (proved by deleting one `openList` call: the rows read `[]` and the case failed). The models ui mock re-exports the extension's real `FamilyDot`, `familyOf`, `modelIdOf`, `runsOn` and `thinkingOf`, so the rows, order, titles and dots stay the models extension's own.
- Criterion 18 and the truncation: a throwaway e2e (`prepareFauxServer` + Chromium via `playwright-core`, a real ledger through the `backlog` CLI, project families default=faux/faux-1 off and review=faux/faux-2 high), deleted after the run. At 390x844: family control x 41, width 308, y 541.125; thinking control x 41, width 308, y 581.125 (its own row); family title span scrollWidth 40 = clientWidth 40; Start right 349, bottom 682.125, inside 844. A family whose model id cannot fit keeps its title whole (23 of 23 px) and truncates the model (385 of 227 px). Chevrons: x 326..338 at 390x844 and x 800..812 at 1280x900 for all three. The two controls' left border strips are byte-identical.
- Criterion 19: approved on card 1311 ("Approve as is"). No `instance` preview is available (the `instance` extension is disabled here), so the round was shown as screenshots of that throwaway run.
- Criteria 20-21: `extensions/backlog/README.md` (the Model label, the shared chevron, both lists) and `extensions/models/README.md` (the dialog among the places a family shows with its color, and `familyOf`, `thinkingOf`, `modelIdOf`).
- Criterion 22: `pnpm check` passes. `pnpm test extensions/backlog/` passes (65 tests). `pnpm test` at the default worker count timed out 29 core cases in 7 files in this container (each such file passes alone in 6-10 s); `pnpm test --maxWorkers=2` passed all 250 files and 1732 tests.

**Commits:** b6d46a0f (the two controls, the exports, the READMEs, the tests), b3afcf01 (the lists take the trigger's width), 8cec52ac (the `Model` label and the shared chevron), b92c1326 (README and test for them).

**Pending:** the task is closed after the landing, by the starter whose card carries it.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as `351b47a3` on `ulti-agent-main` in `/repo/src` (merge of `b92c132` from #71248), four commits. Not pushed.

**What changed:** the Start branch dialog offers the family and the level with the composer's Branch-mode controls.
- `extensions/backlog/actions.tsx`: a family trigger with the color dot, the title and the model; a list with `Coordinator default` first and each family with its dot, title and `modelId · level`; a thinking trigger with the brain icon, brand-colored unless the level is `off`; a re-read of `coding-workflow.branchDefaults` on each change; the `Model` label above both controls with one shared chevron, the Folder choice included; `family` and `thinkingLevel` sent only when chosen.
- `extensions/models/ui.tsx`: the three family helpers, exported through `ui.tsx` instead of copied.
- `extensions/backlog/README.md` and `extensions/models/README.md`: the dialog's controls, and the export list.

**Evidence on the landed tree:**
- `vp check`: 1141 files formatted, no lint or type error in 1003 files.
- `test/web/branch-start.test.ts` and the `extensions/models/` tests: 24 passed in 3 files, `branch-start.test.ts` with 22.
- Criterion 20 and 21: read in the two READMEs.
- Criterion 19: the user approved the look in the preview round on card 1308, and the preview screenshots came from the branch's throwaway browser run.
- Scope: no path outside `extensions/backlog`, `extensions/models` and the ledger records.

**Divergence, both from the preview approval round and recorded in this task's notes:** the `Model` label above the two controls, which decision 5 had left out, and the Folder choice drawing the dialog's own chevron so all three choices open the same way. The Folder choice keeps its behaviour; only its arrow is drawn by the dialog.

**Pending:** the `src` pointer commit in `/repo`.
<!-- SECTION:FINAL_SUMMARY:END -->
