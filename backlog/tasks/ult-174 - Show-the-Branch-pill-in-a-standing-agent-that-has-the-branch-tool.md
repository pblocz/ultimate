---
id: ULT-174
title: Show the Branch pill in a standing agent that has the branch tool
status: Done
assignee: []
created_date: '2026-12-19T15:14:57Z'
updated_date: '2026-12-19T16:29:27Z'
labels:
  - ui
  - lineage
  - subagents
milestone: m-6
dependencies: []
type: feature
ordinal: 209000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
User's words: "Why does a different standing agent with the branch tool not show the branch pill?" The user chose: "Show the pill where the agent has the branch tool".

The `lineage` extension's `useBranchMode` (`extensions/lineage/branchmode.tsx`) offers Branch mode only when the composer's conversation is the active coordinator's conversation (`conversation === coordinator?.id`). `supercoordinator` sets the coordinator name to the constant `ultimate` (`extensions/supercoordinator/server.ts`). A different standing agent has the `branch` tool when its definition adds it, but its conversation is never the coordinator's, so its composer has no Branch pill. The requested change makes the pill follow the agent's tool list instead: any standing agent whose definition includes `branch` gets Branch mode.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A standing agent conversation other than the active coordinator's gets Branch mode in its composer when its definition names `branch`. Check: one fast test in `extensions/lineage/test/web/`: with the standing index holding a conversation that is not the coordinator's, its profile naming a definition with `deferredTools: ['branch']`, the offered mode is Branch mode with its label and order.
- [x] #2 A definition has the `branch` tool when it names `branch` in `tools`, in `deferredTools` or in an overlay's tool additions, and does not list it in `denyTools`. Check: one fast test in `extensions/lineage/test/web/` of the tool check over a table of definitions: each of the three naming forms yields yes, and a definition that denies `branch` or names it in none of the lists yields no.
- [x] #3 A standing agent whose definition denies `branch`, or names it in none of those lists, gets no Branch mode, also when its conversation is the active coordinator's. Check: one fast test in `extensions/lineage/test/web/`: the coordinator's conversation whose definition denies `branch`, and one whose definition names none, get no Branch mode.
- [x] #4 A standing agent offers no Branch mode while the definitions read has no data or fails. Check: one fast test in `extensions/lineage/test/web/`: with no action result yet and with a failed read, a standing agent yields no Branch mode.
- [x] #5 The definitions read is not called for a composer whose conversation is not a standing agent. Check: one fast test in `extensions/lineage/test/web/`: an ordinary chat's composer makes no definitions-read call.
- [x] #6 In that standing agent's composer, the Branch folder picker shows in Branch mode under the same condition as the pill, and the start names that conversation as the branch's `starter`. Check: one fast test in `extensions/lineage/test/web/`: with the shown conversation set to the standing agent conversation in Branch mode, the rendered folder picker shows, and the mode's send calls `startBranch` with `starter` equal to that conversation and its ID as the call's conversation.
- [x] #7 The @ultimate coordinator keeps Branch mode once the definition read returns its `ultimate` definition, which names `branch`. Check: a fast regression test in `extensions/lineage/test/web/` that passes after the change: the coordinator's conversation, with the standing index, profile and definition fixtures, gets Branch mode.
- [x] #8 A docked composer and a conversation that is not a standing agent get no Branch mode. Check: a fast regression test in `extensions/lineage/test/web/` that passes after the change: a standing agent whose definition names `branch` in a docked composer, and an ordinary chat outside the standing index whose profile names a definition with `branch`, both yield no mode.
- [x] #9 The documentation states when Branch mode appears: the UI section of `extensions/lineage/README.md` says it appears in the composer of each standing agent whose definition has the `branch` tool, the coordinator included, and not in another conversation or a docked composer; the comments beside the mode in `extensions/lineage/branchmode.tsx` no longer say it is @ultimate's composer only. Check: read the UI section of `extensions/lineage/README.md` and the comments beside the Branch mode condition in `extensions/lineage/branchmode.tsx`; both hold their statements.
- [x] #10 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
### Problem

The Branch pill appears only in @ultimate's standing conversation. A different standing agent whose definition has the `branch` tool can start branches with the tool, but its composer offers no Branch mode and no Branch folder picker.

**Why:** "Show the pill where the agent has the branch tool." Success: the Branch pill shows in the composer of every standing agent whose definition includes the `branch` tool, as it does for @ultimate, and stays absent where the agent has no such tool.

### Outcome

Each standing agent whose definition includes the `branch` tool offers Branch mode in its composer, and a branch started there has that agent as its starter.

### Approach

`lineage` owns Branch mode and its folder picker. Today both appear only when the composer's conversation is the active coordinator's conversation. The change replaces that condition with whether the conversation is a standing agent whose definition has the `branch` tool.

A conversation is a standing agent when its ID is a value in the standing index, the record on conversation 1 that maps each standing name to its conversation. Its definition is the name in the conversation's agent profile, which the server records when it opens the standing agent. A conversation outside the standing index, or whose profile names no definition, gets no Branch mode.

The browser already has the facts the condition needs: the standing index, the conversation's profile and the reading of every definition with its tool lists, all from `subagents`. The check reads those and stays in `lineage`. A definition has the `branch` tool when it names `branch` in `tools`, in `deferredTools` or in the tool additions an overlay adds, and does not list `branch` in `denyTools`. A definition with no `tools` list still has no `branch` tool unless it names it, because `branch` is a deferred tool.

```mermaid
flowchart LR
  facts["standing index, agent profile and definitions in subagents"] -- "the standing agent's definition names branch" --> check["Branch mode condition in lineage"]
  check --> pill["Branch pill and folder picker in that standing agent's composer"]
  check -- "not a standing agent, or its definition lacks branch" --> none["no Branch mode"]
```

The definitions read is asynchronous. While it has no data or fails, a standing agent offers no Branch mode, and the read runs only while the composer's conversation is a standing agent.

The user start (`startBranch`) already accepts any top-level conversation as the branch's `starter` and forks that conversation, so no server behavior changes. The Branch pill and folder picker keep their current look, labels, hint, folder list and blocked messages. The folder picker appears under the same condition as the pill.

### Scope

**Size:** one branch, `extensions/lineage` and one type declaration in `extensions/subagents`.

**Non-goals:**
- Do not show Branch mode in an ordinary chat, even when its persona is a definition with the `branch` tool.
- Do not show Branch mode in a docked composer.
- Do not change who may start a branch, how a start resolves its coordinator, folder, model or settings, or what the `branch` tool accepts.
- Do not change the look, label, hint or blocked messages of the Branch pill or the folder picker.

**Files:**
- `extensions/lineage/`: the Branch mode condition, the folder picker condition, their comments and tests, and `README.md` (the UI section).
- `extensions/subagents/refs.ts`: the browser `Definition` type gains `addTools`, the overlay tool additions that the definitions read already returns.

**Related tasks:**
- ULT-58 Promote a conversation into a branch: another possible action on a branch start, which can land before or after this change without changing when the Branch pill appears.

### Decisions

1. Who gets Branch mode: each standing agent whose definition includes the `branch` tool, in place of only the active coordinator's conversation. [user]

### Choices I made

- The check applies to standing agents only. An ordinary chat whose persona is a definition with the `branch` tool, and a branch conversation, get no Branch mode; the approved rule names standing agents.
- The active coordinator follows the same rule as any other standing agent. @ultimate keeps the pill because its `ultimate` definition names `branch`; a coordinator definition without `branch` does not get the pill, because the rule is the agent's tool list.
- "Has the branch tool" means the definition names `branch` in `tools`, `deferredTools` or an overlay's tool additions, and does not list it in `denyTools`. This is the rule the agent configuration already uses, and `branch` is a deferred tool, so a definition with no `tools` list does not get it unless it names it.
- While the definitions read has no data or fails, no Branch mode is offered, so the composer never offers a mode that cannot decide whether the agent has the tool. The read runs only for a standing agent's composer.
- The browser type for a definition adds `addTools`, so the existing definitions read carries overlay additions without a new action or server behavior.
- The folder picker uses the same condition as the pill, since it only applies in Branch mode and was gated the same way before.
- The look does not change, so no mock or approved look values are needed; the existing Branch pill and folder picker are the look.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #321919. Facts checked in the code: Branch mode and the folder picker are gated on `conversation === coordinator?.id` (`extensions/lineage/branchmode.tsx`); `supercoordinator` fixes the coordinator name to `ultimate`; each standing conversation's profile names its definition (`extensions/subagents/server.ts`, `openStanding`); the definitions read returns merged definitions with `tools`, `deferredTools`, `denyTools` and `addTools` (discovery in `lib/agents.ts`); `definitionAgent` offers the deferred tool `branch` only when the definition names it in `tools`, `deferredTools` or an overlay's `addTools`, unless `denyTools` excludes it; `startBranch` accepts any top-level conversation as `starter` and forks it (`extensions/lineage/start.ts`). No server behavior changes. Draft fix [agent, not a user decision]: the Branch mode condition reuses the standing index, the conversation's agent profile and the definitions read; `Definition` in `extensions/subagents/refs.ts` gains `addTools`.

Refinement in progress, #321919. Independent refinement review (`refinement-review`) findings and results:
- Blocking evidence gap: the docked and non-standing criterion fixtures did not show Branch mode if the guards were removed. Fixed: criterion 7 uses a standing agent whose definition names `branch` in a docked composer, and an ordinary chat whose profile names a definition with `branch`.
- Minor evidence gap: the draft claimed that two of the new tests pass on the base revision, but the test file's mocks change with the change. Fixed: criteria 6 and 7 are regression tests that pass after the change; criterion 1, which fails on the base, proves the change.
- Minor gap: loading and failure of the asynchronous definitions read were not stated. Fixed: a Choice states that no Branch mode is offered without data, and criterion 4 checks it and checks that the read runs only for a standing agent.
- Minor too much and boundary: criteria 2 and 3 rendered the hook for each naming form. Fixed: criterion 2 tests the rule as a pure function over a table of definitions; criterion 3 stays a hook-level check for a denied or unnamed `branch`.
- Minor gap: the draft did not say how "standing agent" and "its definition" are decided. Fixed: the Approach names the standing index for standing status and the agent profile for the definition; a conversation outside the index or with no profile definition gets no Branch mode.
- Minor documentation gap: stale comments in `extensions/lineage/branchmode.tsx` that say "@ultimate's composer only" were not checked. Fixed: criterion 8 checks the README UI section and the comments beside the Branch mode condition.
- Minor note: the folder picker test mocks the shown conversation to the coordinator. No change: criterion 5 requires the picker to show for a non-coordinator conversation, so the implementer varies the shown conversation in the test mock.

Draft 1 (unapproved), #321919

### Problem

The Branch pill appears only in @ultimate's standing conversation. A different standing agent whose definition has the `branch` tool can start branches with the tool, but its composer offers no Branch mode and no Branch folder picker.

**Why:** "Show the pill where the agent has the branch tool." Success: the Branch pill shows in the composer of every standing agent whose definition includes the `branch` tool, as it does for @ultimate, and stays absent where the agent has no such tool.

### Outcome

Each standing agent whose definition includes the `branch` tool offers Branch mode in its composer, and a branch started there has that agent as its starter.

### Approach

`lineage` owns Branch mode and its folder picker. Today both appear only when the composer's conversation is the active coordinator's conversation. The change replaces that condition with whether the conversation is a standing agent whose definition has the `branch` tool.

A conversation is a standing agent when its ID is a value in the standing index, the record on conversation 1 that maps each standing name to its conversation. Its definition is the name in the conversation's agent profile, which the server records when it opens the standing agent. A conversation outside the standing index, or whose profile names no definition, gets no Branch mode.

The browser already has the facts the condition needs: the standing index, the conversation's profile and the reading of every definition with its tool lists, all from `subagents`. The check reads those and stays in `lineage`. A definition has the `branch` tool when it names `branch` in `tools`, in `deferredTools` or in the tool additions an overlay adds, and does not list `branch` in `denyTools`. A definition with no `tools` list still has no `branch` tool unless it names it, because `branch` is a deferred tool.

```mermaid
flowchart LR
  facts["standing index, agent profile and definitions in subagents"] -- "the standing agent's definition names branch" --> check["Branch mode condition in lineage"]
  check --> pill["Branch pill and folder picker in that standing agent's composer"]
  check -- "not a standing agent, or its definition lacks branch" --> none["no Branch mode"]
```

The definitions read is asynchronous. While it has no data or fails, a standing agent offers no Branch mode, and the read runs only while the composer's conversation is a standing agent.

The user start (`startBranch`) already accepts any top-level conversation as the branch's `starter` and forks that conversation, so no server behavior changes. The Branch pill and folder picker keep their current look, labels, hint, folder list and blocked messages. The folder picker appears under the same condition as the pill.

### Scope

**Size:** one branch, `extensions/lineage` and one type declaration in `extensions/subagents`.

**Non-goals:**
- Do not show Branch mode in an ordinary chat, even when its persona is a definition with the `branch` tool.
- Do not show Branch mode in a docked composer.
- Do not change who may start a branch, how a start resolves its coordinator, folder, model or settings, or what the `branch` tool accepts.
- Do not change the look, label, hint or blocked messages of the Branch pill or the folder picker.

**Files:**
- `extensions/lineage/`: the Branch mode condition, the folder picker condition, their comments and tests, and `README.md` (the UI section).
- `extensions/subagents/refs.ts`: the browser `Definition` type gains `addTools`, the overlay tool additions that the definitions read already returns.

**Related tasks:**
- ULT-58 Promote a conversation into a branch: another possible action on a branch start, which can land before or after this change without changing when the Branch pill appears.

### Decisions

1. Who gets Branch mode: each standing agent whose definition includes the `branch` tool, in place of only the active coordinator's conversation. [user]

### Choices I made

- The check applies to standing agents only. An ordinary chat whose persona is a definition with the `branch` tool, and a branch conversation, get no Branch mode; the approved rule names standing agents.
- The active coordinator follows the same rule as any other standing agent. @ultimate keeps the pill because its `ultimate` definition names `branch`; a coordinator definition without `branch` does not get the pill, because the rule is the agent's tool list.
- "Has the branch tool" means the definition names `branch` in `tools`, `deferredTools` or an overlay's tool additions, and does not list it in `denyTools`. This is the rule the agent configuration already uses, and `branch` is a deferred tool, so a definition with no `tools` list does not get it unless it names it.
- While the definitions read has no data or fails, no Branch mode is offered, so the composer never offers a mode that cannot decide whether the agent has the tool. The read runs only for a standing agent's composer.
- The browser type for a definition adds `addTools`, so the existing definitions read carries overlay additions without a new action or server behavior.
- The folder picker uses the same condition as the pill, since it only applies in Branch mode and was gated the same way before.
- The look does not change, so no mock or approved look values are needed; the existing Branch pill and folder picker are the look.

### Acceptance criteria

1. A standing agent conversation other than the active coordinator's gets Branch mode in its composer when its definition names `branch`. Check: one fast test in `extensions/lineage/test/web/`: with the standing index holding a conversation that is not the coordinator's, its profile naming a definition with `deferredTools: ['branch']`, the offered mode is Branch mode with its label and order.
2. A definition has the `branch` tool when it names `branch` in `tools`, in `deferredTools` or in an overlay's tool additions, and does not list it in `denyTools`. Check: one fast test in `extensions/lineage/test/web/` of the tool check over a table of definitions: each of the three naming forms yields yes, and a definition that denies `branch` or names it in none of the lists yields no.
3. A standing agent whose definition denies `branch`, or names it in none of those lists, gets no Branch mode, also when its conversation is the active coordinator's. Check: one fast test in `extensions/lineage/test/web/`: the coordinator's conversation whose definition denies `branch`, and one whose definition names none, get no Branch mode.
4. A standing agent offers no Branch mode while the definitions read has no data or fails. Check: one fast test in `extensions/lineage/test/web/`: with no action result yet and with a failed read, a standing agent yields no Branch mode.
5. The definitions read is not called for a composer whose conversation is not a standing agent. Check: one fast test in `extensions/lineage/test/web/`: an ordinary chat's composer makes no definitions-read call.
6. In that standing agent's composer, the Branch folder picker shows in Branch mode under the same condition as the pill, and the start names that conversation as the branch's `starter`. Check: one fast test in `extensions/lineage/test/web/`: with the shown conversation set to the standing agent conversation in Branch mode, the rendered folder picker shows, and the mode's send calls `startBranch` with `starter` equal to that conversation and its ID as the call's conversation.
7. The @ultimate coordinator keeps Branch mode once the definition read returns its `ultimate` definition, which names `branch`. Check: a fast regression test in `extensions/lineage/test/web/` that passes after the change: the coordinator's conversation, with the standing index, profile and definition fixtures, gets Branch mode.
8. A docked composer and a conversation that is not a standing agent get no Branch mode. Check: a fast regression test in `extensions/lineage/test/web/` that passes after the change: a standing agent whose definition names `branch` in a docked composer, and an ordinary chat outside the standing index whose profile names a definition with `branch`, both yield no mode.
9. The documentation states when Branch mode appears: the UI section of `extensions/lineage/README.md` says it appears in the composer of each standing agent whose definition has the `branch` tool, the coordinator included, and not in another conversation or a docked composer; the comments beside the mode in `extensions/lineage/branchmode.tsx` no longer say it is @ultimate's composer only. Check: read the UI section of `extensions/lineage/README.md` and the comments beside the Branch mode condition in `extensions/lineage/branchmode.tsx`; both hold their statements.
10. The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.

### Refinement review report for Draft 1

Independent review by `refinement-review` (claude-sonnet-5-5). Answers to the three questions in the brief: criteria 1 to 4 and 7 tell the new behavior apart from its absence before the fixes below; the branch can obtain all evidence before submission; all tests are fast tests. No criterion requires or includes a post-landing check. The reviewer found no other documentation gap than the stale comments below.

- Blocking evidence gap: the docked and non-standing criterion fixtures did not show Branch mode if the guards were removed. Fixed: criterion 8 uses a standing agent whose definition names `branch` in a docked composer, and an ordinary chat whose profile names a definition with `branch`.
- Evidence gap: the draft claimed that two of the new tests pass on the base revision, but the test file's mocks change with the change. Fixed: criteria 7 and 8 are regression tests that pass after the change; criterion 1, which fails on the base, proves the change.
- Gap: loading and failure of the asynchronous definitions read were not stated. Fixed: a Choice states that no Branch mode is offered without data; criteria 4 and 5 check it and check that the read runs only for a standing agent.
- Too much and boundary: the draft rendered the hook for each naming form and each deny case. Fixed: criterion 2 tests the tool check over a table of definitions; criterion 3 stays a hook-level check for a denied or unnamed `branch`.
- Gap: the draft did not say how "standing agent" and "its definition" are decided. Fixed: the Approach names the standing index for standing status and the agent profile for the definition; a conversation outside the index or with no profile definition gets no Branch mode.
- Documentation gap: the stale comments in `extensions/lineage/branchmode.tsx` that say "@ultimate's composer only" were not checked. Fixed: criterion 9 checks the README UI section and the comments beside the Branch mode condition.
- Minor note: the folder picker test mocks the shown conversation to the coordinator. No change: criterion 6 requires the picker to show for a non-coordinator conversation, so the implementer varies the shown conversation in the test mock.

Documentation check: the lasting decision is that Branch mode follows the standing agent's tool list, not the coordinator role. It is owned by `extensions/lineage/README.md` (UI section) and the comments in `extensions/lineage/branchmode.tsx`; both are in the Files list and covered by criterion 9. No design or architecture page states that Branch mode is @ultimate-only; `docs/architecture/conversations-and-branches.md` and `docs/architecture/core-and-extensions.md` only state that `lineage` owns Branch mode, which stays true.

Approved by the user on 2026-12-19 in #321919. Approved draft: `Draft 1 (unapproved), #321919`. The approved plan and criteria are the task fields, not the draft notes.

Rejected: keep the pill only in @ultimate's composer: the user chose to show the pill where the agent has the branch tool (conversation #321024, message 3157).

Refinement review outcome for Draft 1:
- Blocking evidence gap, fixed: criterion 8 uses a standing agent whose definition names `branch` in a docked composer, and an ordinary chat whose profile names a definition with `branch`.
- Evidence gap, fixed: criteria 7 and 8 are regression tests that pass after the change; criterion 1, which fails on the base, proves the change.
- Loading and failure gap, fixed: a Choice states that no Branch mode is offered without data; criteria 4 and 5 check it and check that the read runs only for a standing agent.
- Too much and boundary, fixed: criterion 2 tests the tool check over a table of definitions; criterion 3 stays a hook-level check for a denied or unnamed `branch`.
- Standing agent and definition gap, fixed: the Approach names the standing index and the agent profile; a conversation outside the index or with no profile definition gets no Branch mode.
- Documentation gap, fixed: criterion 9 checks the README UI section and the comments beside the Branch mode condition in `extensions/lineage/branchmode.tsx`.
- Folder picker test note, no change: criterion 6 requires the picker to show for a non-coordinator conversation, so the test varies the shown conversation in its mock.

Documentation check: the lasting rule is recorded in `extensions/lineage/README.md` (UI section) and the comments in `extensions/lineage/branchmode.tsx`, both in the Files list and covered by criterion 9. No architecture page becomes false.

Implementation branch: the `branch` tool is not offered in this refinement conversation. The starter is asked to start the implementation branch in `/repo/src` with the `branch` tool, the prompt `Start work on ledger task ULT-174.` and `settings: {task: 'ULT-174'}`.

Implementation #323529, branch 9d0388250 on base 4497a264f.

Changed files:
- extensions/lineage/branchmode.tsx: hasBranchTool, useHasBranchTool (standing index + profile + definitions read), BranchFolderPicker and useBranchMode conditions, comments.
- extensions/subagents/refs.ts: Definition gains addTools.
- extensions/lineage/README.md: UI section states when Branch mode and its folder picker appear.
- extensions/lineage/test/web/branchmode.test.ts: tests for criteria 1-8 and guard cases.

Acceptance evidence:
1. `extensions/lineage/test/web/branchmode.test.ts` > 'offers Branch mode to a standing agent that is not the coordinator when its definition has branch': standing index holds helper 7 (not coordinator 3), profile names helper, definition deferredTools ['branch']; asserts mode matches id lineage.branch, label Branch, order 20. Failing on base 4497a264f (received undefined), passing at 9d0388250.
2. Same file > 'gives a definition the branch tool only when it names branch and does not deny it': table over hasBranchTool; tools, deferredTools and addTools yield true; denyTools ['branch'] (with or without listing branch), other names, and no lists yield false. Passing at 9d0388250 (new interface).
3. Same file > 'offers no Branch mode to the coordinator when its definition denies branch or does not name it': coordinator 3 in standing index, profile ultimate; denyTools case and none-named case both yield undefined. Failing on base 4497a264f (received Branch mode), passing at 9d0388250.
4. Same file > 'offers no Branch mode while the definitions read has no result or fails': pending definitions promise and failed definitions action both yield undefined for standing agents whose definitions do name branch; definitions read was called. Passing at 9d0388250.
5. Same file > 'does not read definitions for a composer outside the standing agents': ordinary chat 9 renders no picker and no mode and makes no DefinitionsAction call. Passing at 9d0388250.
6. Same file > 'shows the folder picker and starts the branch for a standing agent that is not the coordinator': shown conversation 7 in Branch mode renders 'Branch folder: Project root'; mode send calls StartBranchAction with starter 7 and options { conversationId: 7 }. Failing on base 4497a264f (empty html), passing at 9d0388250.
7. Same file > 'keeps Branch mode in @ultimate’s coordinator conversation when its ultimate definition has branch': coordinator conversation with standing index, profile and ultimate definition fixtures yields Branch mode label/order, target defaults and branchDefaults call. Passing on base 4497a264f and after the change at 9d0388250 (regression).
8. Same file > 'offers no Branch mode in a docked composer or to a conversation outside the standing index': standing helper with branch definition docked yields undefined; ordinary chat 9 outside standing index whose profile names the branch definition yields undefined. Passing on base 4497a264f and after the change at 9d0388250 (regression).
Additional guard tests at 9d0388250: 'offers no Branch mode when the standing index is absent' and 'offers no Branch mode when a standing agent has no profile definition'.
9. Observed at 9d0388250: the UI section of extensions/lineage/README.md says Branch mode appears in the composer of each standing agent whose definition has the branch tool, the coordinator included, and not in another conversation or a docked composer; the folder picker shows under the same condition. Comments in extensions/lineage/branchmode.tsx describe a standing agent whose definition has the branch tool and no longer say @ultimate's composer only.

Checks:
- Failing run on base 4497a264f: pnpm test --run extensions/lineage/test/web/branchmode.test.ts -> 12 tests, 5 failed, 7 passed.
- Passing runs at 9d0388250: pnpm test --run extensions/lineage/test/web/branchmode.test.ts -> 14 tests passed; pnpm test --run extensions/lineage/ -> 20 files, 99 tests passed.
- Lint/type check: pnpm exec vp lint and pnpm exec vp check --no-fmt on the changed source and test files -> 0 warnings, 0 errors.
- Mutation run at 9d0388250: pnpm test:mutation:ranges 4497a264f3e58d62a3283949e581e6972ed6a750 HEAD gave extensions/lineage/branchmode.tsx:2-3,22-22,28-29,74-106,110-110,112-112,163-163,171-171,178-178 and extensions/subagents/refs.ts:40-41. pnpm test:mutation --mutate with those ranges --testFiles extensions/lineage/test/web/branchmode.test.ts --force -> 51 mutants, 51 killed, 0 survived, 0 no coverage, 0 ignored (100%).

Divergence: none.

Review, #324469, range 4497a264f3e58d62a3283949e581e6972ed6a750..9d0388250cfbc5ca390770437f84eb08731152c5: APPROVED
- [P3] Unused useCoordinator mock and coordinator state in the branchmode test, extensions/lineage/test/web/branchmode.test.ts: fixed in eb525aab4
Decisions: none

Review follow-up, #324469, range 9d0388250cfbc5ca390770437f84eb08731152c5..eb525aab4e05f47789a83495935fe634e10f8d93: APPROVED
- [P3] Unused useCoordinator mock and coordinator state in the branchmode test: fixed in eb525aab4
Decisions: none

Whole range covered by the reviews: 4497a264f3e58d62a3283949e581e6972ed6a750..eb525aab4e05f47789a83495935fe634e10f8d93.

Final tip checks at eb525aab4: pnpm test --run extensions/lineage/test/web/branchmode.test.ts -> 14 tests passed; vp lint and vp check --no-fmt on the changed test -> 0 warnings, 0 errors; forced mutation rerun with the same source ranges -> 51 mutants, 51 killed, 0 survived, 0 no coverage, 0 ignored. Criterion 10 met.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-19T16:22:36Z

---

Landing audit #324784 checked eb525aa: passed.
- Criterion 1: met. Commit 9d0388250 records the test 'offers Branch mode to a standing agent that is not the coordinator when its definition has branch' as failing on base 4497a264f and passing after, and record a 14-test pass at the tip. The test asserts the mode id, label and order.
- Criterion 2: met. Commit 9d0388250 records the table test 'gives a definition the branch tool only when it names branch and does not deny it' as passing at the tip. I read the test: it checks tools, deferredTools and addTools as true, and denyTools, other names and no lists as false.
- Criterion 3: met. Commit 9d0388250 records the test 'offers no Branch mode to the coordinator when its definition denies branch or does not name it' as failing on base 4497a264f and passing after. The test covers the coordinator conversation for both the deny case and the none-named case.
- Criterion 4: met. Commit 9d0388250 records the test 'offers no Branch mode while the definitions read has no result or fails' as passing at the tip. The test covers a pending read and a failed definitions action, and confirms the definitions read was called.
- Criterion 5: met. Commit 9d0388250 records the test 'does not read definitions for a composer outside the standing agents' as passing at the tip. The test asserts no DefinitionsAction call for an ordinary chat.
- Criterion 6: met. Commit 9d0388250 records the test 'shows the folder picker and starts the branch for a standing agent that is not the coordinator' as failing on base 4497a264f and passing after. I read the test: the picker renders 'Branch folder: Project root', and the send calls StartBranchAction with starter equal to the conversation and conversationId equal to that conversation.
- Criterion 7: met. Commit 9d0388250 records the regression test 'keeps Branch mode in @ultimates coordinator conversation when its ultimate definition has branch' as passing on base 4497a264f and after the change. It asserts the mode label and order.
- Criterion 8: met. Commit 9d0388250 records the regression test 'offers no Branch mode in a docked composer or to a conversation outside the standing index' as passing on base 4497a264f and after the change. The test covers a docked standing agent whose definition names branch and an ordinary chat outside the index whose profile names that definition.
- Criterion 9: met. I read the diff. The UI section of extensions/lineage/README.md states that Branch mode appears in the composer of each standing agent whose definition has the branch tool, the coordinator included, and not in another conversation or a docked composer. The comments beside the condition in extensions/lineage/branchmode.tsx describe a standing agent whose definition has the branch tool, and no comment still says @ultimate's composer only.
- Criterion 10: met. The task notes hold two Review sections from #324469 for ranges 4497a264f..9d0388250 and 9d0388250..eb525aab4, which together end at the submitted tip. Both are approved, the only finding is P3, and it is recorded as fixed in eb525aab4.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as bb3e0a2a03170903711fbe815e002d6f56b4dde1 on ulti-agent-main (#24069), 3 commits.

Branch mode and the Branch folder picker now follow the composer conversation's standing agent definition instead of the active coordinator's conversation. A standing agent gets Branch mode when its definition names the branch tool in tools, deferredTools or overlay addTools and does not deny it, and the definitions read runs only for a standing agent. The README UI section and the comments in branchmode.tsx state the new rule. Fast tests prove criteria 1 to 8, and the recorded code review covers the submitted tip. The lander still needs to run the full checks and land the branch.
<!-- SECTION:FINAL_SUMMARY:END -->
