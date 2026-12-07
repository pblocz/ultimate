---
id: ULT-34.4
title: Let extensions add optional parameters to a branch start
status: Done
assignee: []
created_date: '2026-12-06T14:04:20Z'
updated_date: '2026-12-07T00:34:16Z'
labels:
  - workflow
milestone: m-0
dependencies: []
parent_task_id: ULT-34
priority: medium
type: feature
ordinal: 38000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Part of the scoped task workflow (parent task, decision 11).

The user's words: "can the branch be extended with optional parameters that other modules can implement? This would allow for the backlog extension to extend branches with an optional task, that get recorded properly."

Outcome: an extension can add optional parameters to the `branch` tool. The extension gets a call in the start transaction and records the value on the branch.

Known facts:
- Today the `branch` tool has a fixed schema: `prompt`, `title`, `family`, `path`, `isolated` (`extensions/coding-workflow/branch.ts`).
- A pattern for this already exists: isolation is the `PersonaApplication` point (`shared/persona-application.ts`). `workspaces` provides it, and `branch` calls it inside the start transaction (`applyIsolation`).

Refine this task before implementation.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Record: with a test extension that registers `task`, `branch {settings: {task: 'X'}}` starts a branch whose `coding-workflow` settings document holds `{ task: <the value parse returned> }`. Check: `pnpm test:e2e extensions/coding-workflow/` passes, with a test for it.
- [x] #2 Event: that start emits one `coding-workflow.branch-started` event with the branch id and the settings. Check: `pnpm test:e2e extensions/coding-workflow/`.
- [x] #3 No settings, no record: a start without `settings` writes no settings document and emits no `coding-workflow.branch-started` event. Check: `pnpm test:e2e extensions/coding-workflow/`.
- [x] #4 Unknown key: a key that no extension registered fails the call with `Unknown branch setting: <key>`, and no branch exists. Check: `pnpm test:e2e extensions/coding-workflow/`.
- [x] #5 Parse refuses: a `parse` that throws fails the call with its message, and no branch exists. Check: `pnpm test:e2e extensions/coding-workflow/`.
- [x] #6 Apply rolls back: an `apply` that throws rolls the start back, with no branch, no settings document and no event. Check: `pnpm test:e2e extensions/coding-workflow/`.
- [x] #7 Entry gone at setup: an entry removed between `parse` and `setup` fails the start with `Unknown branch setting: <key>`, and no branch exists. Check: `pnpm test:e2e extensions/coding-workflow/`.
- [x] #8 Tool text: the `settings` description of `branch` lists each registered entry as `<key>: <text>`, and no longer lists a key after its remover runs. Check: `pnpm test extensions/coding-workflow/` passes, with a test for it.
- [x] #9 Duplicate key: a second `register` of a key that is already registered throws. Check: `pnpm test extensions/coding-workflow/`.
- [x] #10 Release clears: after the `coding-workflow` `onRelease`, the list is empty, a remover called then does not throw, and a new `register` of the same key succeeds. Check: `pnpm test extensions/coding-workflow/`.
- [x] #11 Rerun skips parse: a rerun of the same `branch` call after the fork does not call `parse` again. Check: `pnpm test:e2e extensions/coding-workflow/`.
- [x] #12 startBranch: `startBranch {text, settings}` records the settings and emits the event, as the tool does. Check: `pnpm test:e2e extensions/coding-workflow/`.
- [x] #13 Result and parser: the result reads `Branch #<id> started <mode>; settings: task <raw input>; message <n> sent.`, `branchStarted` returns the settings from it, and a result without settings parses as today. Check: `pnpm test extensions/messages/` passes, with a test for it.
- [x] #14 Card: the "Started branch · coordinator" card shows one muted line under the mode, `task ULT-34.4`, with the raw input. Check: a preview round, approved by the user with a screenshot.
- [x] #15 Checks: `pnpm check` passes.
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
**Why:** The user's words: "can the branch be extended with optional parameters that other modules can implement? This would allow for the backlog extension to extend branches with an optional task, that get recorded properly." Success: an extension (first `backlog` in ULT-34.5) registers a branch setting such as `task`, the model passes it on `branch`, and the value is recorded on the branch in the start transaction.

**Outcome:** Extensions register branch settings on a `coding-workflow` registration point; `branch` and `startBranch` take them in one `settings` object, record them on the new branch in its forking transaction, emit a durable event with them, and the result and the branch card show them.

**Size:** one branch (the user chose it over a split): `coding-workflow` and `messages`, with a preview round for the card.

**Non-goals:**
- Do not register any setting, `task` included. ULT-34.5 owns `task`. The tests use a test extension.
- Do not change `server/`, and do not change the host's one-provider `implement` rule.
- Do not add a settings control to the Branch composer mode or the board. ULT-34.10 owns the board button.
- Do not add landing gates or read the settings in the lander. ULT-34.6 and ULT-34.7 own them.
- Do not change the result text or the card for a branch started without settings.
- Do not let an unregistered or misspelled key start a branch without an error.

**Decisions:** (all closed by the user in #35301)
1. Point type: a registration point that several extensions can use, not a one-provider `implement` point. New `extensions/coding-workflow/api.ts` exports `BranchSettings = defineApi<BranchSettingsService>()('coding-workflow.branch-settings')` with `register(entry): () => void`. `coding-workflow` implements it and keeps the list in `host.resource`, so its own reload keeps the entries. A second registration of the same key throws. [user]
2. Call shape: `branch` gets one optional open object, `settings` (`opt(obj({}, { open: true }))`). Before the fork, a key that no extension registered fails the call with `Unknown branch setting: <key>`, and nothing is written. [user]
3. Text: `coding-workflow` wraps its own `branch` tool with `wrapTool`. On each agent resolution, the wrapper writes the `settings` description from the registrations, one line `<key>: <text>` each. Without registrations, the description says that no settings are available. [user]
4. Record: `coding-workflow` writes the parsed settings to its own document on the branch, exported from `api.ts` (`{ [key]: JsonValue }`), then calls each entry's `apply` in the same transaction. [user]
5. Entry: `{ key: string; text: string; parse(value: JsonValue, ctx: Context): Promise<JsonValue>; apply?(tx: Tx, id: ConversationId, parsed: JsonValue, ctx: Context): Promise<void> }`. `parse` runs before the fork, outside the transaction; it returns the value to record or throws, and the call then fails with its message and writes nothing. `apply` runs inside the fork transaction after the record; a throw rolls back the whole start. `apply` can use only documents and `emit`: it runs after `tx.forkConversation`, so a table read throws `ReadAfterWrite` (`extensions/lineage/server.ts:820-848`). [user; the table rule is from the code]
6. Start paths: the `branch` tool and the user-only `startBranch` action (`StartBranchAction` gains `settings?`) both take `settings`, through one shared function. [user]
7. Display: the result becomes `Branch #12 started in a worktree; settings: task ULT-34.4; message 5 sent.`, with several keys separated by `, `. It shows the raw input from the call: a string as it is, another value as compact JSON. `branchStarted` reads it, and the card shows one muted line under the mode, in the mode's style: `task ULT-34.4`. Without settings, both stay as today. [user]
8. Replay: the tool memoizes the parsed settings with `api.memo('branch-settings', ...)` before the fork. A rerun reuses them and does not call `parse`. `parse` runs once for each call. [user]
9. Event: `coding-workflow` emits a new durable event `coding-workflow.branch-started` `{ branch, settings }` in the fork transaction, only when the call has settings. It is defined in `refs.ts` and re-exported from `api.ts`. The contract tells extensions: put Git, file and process writes in a `host.react` reactor, never in `parse` or `apply`. [user]
10. Registration timing: an extension calls `register` in `host.onOpen`, so entries exist before the harness resumes interrupted calls, and calls the remover in `host.onClose`. [user]
11. If an entry is gone when `setup` runs (a reload or a disable between `parse` and the fork), the start fails with `Unknown branch setting: <key>`, and the transaction rolls back. [user]
12. Rename the existing composer type `BranchSettings` in `refs.ts` to `BranchChoices`, and `settings()` in `start.ts` to `choices()`. No change in behavior. [user]
13. Reacquire: `coding-workflow` empties its list in its own `onRelease`. On `reacquire`, every extension's `onOpen` registers again. A remover called after the list was cleared does not throw. [user]

**Files:** (all in `/repo/src`)
- `extensions/coding-workflow/api.ts` (new): the point, the entry and service types with the contract, the settings document, the event re-export.
- `extensions/coding-workflow/settings.ts` (new): the registry in `host.resource`, cleared in `onRelease`; parse, record, event, apply; the description text.
- `extensions/coding-workflow/branch.ts`: the `settings` parameter, the memo, the call in `setup`, the result text.
- `extensions/coding-workflow/start.ts`: `settings` on `startBranch`; rename `settings()` to `choices()`.
- `extensions/coding-workflow/refs.ts`: the event token, `settings?` on `StartBranchAction`, rename `BranchSettings` to `BranchChoices`.
- `extensions/coding-workflow/branchmode.tsx`: the rename only.
- `extensions/coding-workflow/server.ts`: implement the point, the `wraps` entry, the `onRelease` that clears the list.
- `extensions/coding-workflow/README.md`: the point, the registration rules, the record and the event.
- `docs/extensions/events.md`: the event in "The events today".
- `extensions/messages/data.tsx`, `extensions/messages/cards.tsx`: `branchStarted` reads the settings; the card shows the line under the mode.
- Tests: `extensions/coding-workflow/test/` (new files allowed) and `extensions/messages/test/web/messages.test.ts`.

**Boundary:**

```mermaid
flowchart LR
  ext["registering extension"] -- "register(entry) in onOpen" --> cw["coding-workflow"]
  cw -- "coding-workflow.branch-started event" --> ext
  cw -- "result text with settings" --> msg["messages card"]
```
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Approved by the user on 2026-12-07 in #35301.
Rejected: two tasks (the point and the record in ULT-34.4, the result text and the card in a new child task after ULT-34.5): the user chose one task, end to end.
Rejected: the card first, then the point: the card would read a line that nothing writes yet.
Rejected: a one-provider `implement` point: the user wants several extensions to register.
Rejected: a provider list in the host (`server/`): not needed; a registration point in `coding-workflow` uses existing host features.
Rejected: typed keys in a rebuilt tool schema: `parse` already checks each value; the text on `settings` tells the model the meaning.
Rejected: a `started` hook after the commit: not durable on a crash; the durable event replaces it.

Correction: the approval date is 2026-12-06, not 2026-12-07.

Implementation branch: #37950 (ultimate/2d418b-37950).

Scope change approved by the user on 2026-12-06 in #37950 (message 523): the fake hosts of three existing tests gain the host members that coding-workflow now uses at construction. `extensions/messages/test/messages.test.ts` and `test/questions.test.ts` get `resource` and `onRelease`; `extensions/workspaces/test/e2e/workspaces-integration.test.ts` gets `onRelease`. Nothing else in those files changes.
Card preview approved by the user on 2026-12-06 in #37950 (message 521): dark and light screenshots of the branch card with the `task ULT-34.4` line, next to a card without settings.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as `306a5c40` on `ulti-agent-main` in /repo/src from #37950, a merge of `3c08344c`. An extension registers a branch setting on `coding-workflow.branch-settings` with `{key, text, parse, apply?}`. `branch` and `startBranch` take one open `settings` object. `coding-workflow` writes the parsed values in its document in the fork transaction, then emits `coding-workflow.branch-started`. The result and the branch card show `task <raw input>`. `server/` did not change.

Evidence on the landed commit in /repo/src: `vp check` passes (1123 files formatted, 980 files with no lint or type error); `extensions/coding-workflow/test/e2e/branch-settings.test.ts` passes 5 of 5; `extensions/coding-workflow/test/settings.test.ts` and `extensions/messages/test/web/messages.test.ts` pass; `extensions/messages` and `test/questions.test.ts` pass. The independent evidence and scope audit passed both verdicts: each of the 15 criteria has proof, and no change falls outside the approved scope or breaks a non-goal. The card preview was approved by the user in #37950 (message 521). One scope change was approved (message 523): three fake hosts gain host members that `coding-workflow` now uses at construction.

Two failures exist in the landed tree and predate the landing: `extensions/coding-workflow/test/definitions.test.ts` expects a definition list that lacks `refinement-review` of the backlog extension (failing since `05ea5a43`), and 6 tests of `extensions/workspaces/test/e2e/workspaces-integration.test.ts` time out. Both fail the same way at `8bf0916e`, the commit before the merge. Divergence: one approved scope change, named above.
<!-- SECTION:FINAL_SUMMARY:END -->
