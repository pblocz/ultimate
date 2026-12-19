---
id: ULT-171
title: The automation tool fails with "id is required" for kinds and describe
status: Done
assignee: []
created_date: '2026-12-19T11:48:52Z'
updated_date: '2026-12-19T13:02:35Z'
labels:
  - automations
milestone: m-7
dependencies: []
type: bug
ordinal: 206000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Found on 2026-12-18 in #313018 while checking the landings of ULT-169.1 and ULT-169.2. The user asked to capture it as a `To refine` task (answer to message 3083).

What happens: the `automation` tool with `{ operation: 'kinds' }` fails with `id is required`. The tool's description says "Use kinds to list what is registered and describe to preview a schedule." The trace shows the tool call with the error `id is required`.

Facts found, not decisions:
- The tool's `execute` in `extensions/automations/server.ts` sends every operation through `api.prepare` and `api.change`.
- `change` in `extensions/automations/engine.ts` handles `list` and `create`, then calls `required(args.id, 'id')` for every other operation. `kinds` and `describe` reach that line.
- `operate` in `engine.ts`, which the `automations.kinds` and `automations.describe` actions use, handles `kinds` and `describe` first. `ultimate.action('automations', 'kinds')` works.
- `git blame` dates both paths to ULT-95.4, "Make automations a generic trigger and action extension" (commit `2f00f9fa8`, 2026-12-13). The landings of ULT-169.1 and ULT-169.2 did not cause it.
- `describe` through the tool was not run; the same code path suggests it fails the same way.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The `automation` tool with `operation: 'kinds'` and no `id` returns the registered kinds, the same result as the `automations.kinds` action. Check: one fast test in `extensions/automations/`: call the tool's registered `execute` from the fixture's extension with a tool api over the real harness and `{ operation: 'kinds' }`; the call succeeds, its output parses to the result of the `automations.kinds` action, and it names the `schedule` trigger.
- [x] #2 The `automation` tool with `operation: 'describe'`, a trigger and no `id` returns the trigger's description and its next three fire times, the same result as the `automations.describe` action. Check: one fast test in `extensions/automations/`: with the fixture's frozen clock, call the tool's registered `execute` with `{ operation: 'describe', trigger: { kind: 'schedule', every: '1h' } }`; the call succeeds, its output matches the result of the `automations.describe` action for the same trigger, and the three next times are the clock plus 1h, 2h and 3h.
- [x] #3 A `describe` preview through the tool does not run a trigger's optional `verify` check. Check: one fast test in `extensions/automations/`: register a trigger whose `verify` throws; call the tool with `operation: 'describe'` for that trigger; the call succeeds and returns the description and next times.
- [x] #4 A `kinds` or `describe` call through the tool leaves the automation ledger and the task's receipts unchanged. Check: one fast test in `extensions/automations/`: call the tool through a tool api over the real harness that records commits; after a `kinds` call and a `describe` call, the api made no commit and the `Automations` snapshot is unchanged.
- [x] #5 An operation that takes an `id` still fails with `id is required` when the call has none. Check: one fast regression test in `extensions/automations/`: call the tool with `{ operation: 'pause' }` and no `id`; it fails with `id is required`. The same test passes on the base revision.
- [x] #6 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

The `automation` tool fails with `id is required` when the call uses `operation: 'kinds'` or `operation: 'describe'`. The tool's description names both operations, and the `automations.kinds` and `automations.describe` actions already serve them. An agent cannot list the registered kinds or preview a trigger's next fires through the tool. Reproduced in #316822: `automation { operation: 'kinds' }` and `automation { operation: 'describe', trigger: { kind: 'schedule', every: '1h' } }` both fail with `id is required`.

### Outcome

The `automation` tool accepts `kinds` and `describe` without an `id`, and returns the same result as the matching automations action. Operations that take an `id` still fail with `id is required` when it is missing.

### Approach

The engine owns one shared read path for `kinds` and `describe`, and the extension actions and the tool both call it. A read opens no transaction, writes no receipt and runs no trigger `verify` check. The tool keeps its result memo, so the preview times stay the same on a replay. The tool already turns an object result into JSON text.

### Scope

**Size:** small change.

**Non-goals:**
- Do not change the result shape of the `automations.kinds` and `automations.describe` actions.
- Do not change the `id is required` check for `update`, `pause`, `resume`, `run`, `runs` and `delete`.
- Do not change how `list` stores its receipt. It is a read that commits today; that is outside this bug.
- Do not run a trigger's optional `verify` check for a preview.

**Files:**
- `extensions/automations/`: the engine and tool path of the extension, plus fast tests.

### Decisions

1. The fix uses one shared read path in the engine for `kinds` and `describe`, called by the extension actions and the tool. [user]

### Choices I made

- A preview does not run a trigger's optional `verify` check, as the action path does today.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Draft 1 (unapproved), #316822

### Problem

The `automation` tool fails with `id is required` when the call uses `operation: 'kinds'` or `operation: 'describe'`. The tool's description names both operations, and the `automations.kinds` and `automations.describe` actions already serve them. An agent cannot list the registered kinds or preview a trigger's next fires through the tool. Reproduced in #316822: `automation { operation: 'kinds' }` and `automation { operation: 'describe', trigger: { kind: 'schedule', every: '1h' } }` both fail with `id is required`.

### Outcome

The `automation` tool accepts `kinds` and `describe` without an `id`, and returns the same result as the matching automations action. Operations that take an `id` still fail with `id is required` when it is missing.

### Scope

**Size:** small change.

**Non-goals:**
- Do not change the result shape of the `automations.kinds` and `automations.describe` actions.
- Do not change the `id is required` check for `update`, `pause`, `resume`, `run`, `runs` and `delete`.

**Files:**
- `extensions/automations/`: the tool and engine path of the extension, its README if needed, and fast tests.

### Choices I made

- The tool's text output carries the same result as the matching action: the tool already encodes an unknown result as JSON, and a model can read it.
- The branch updates no document: `extensions/automations/README.md` already names `kinds` and `describe` as tool operations, so the fix restores the documented contract.

### Acceptance criteria

1. The `automation` tool with `operation: 'kinds'` and no `id` returns the registered kinds, the same summary as the `automations.kinds` action. Check: one fast test in `extensions/automations/`: call the tool with `{ operation: 'kinds' }`; the call succeeds and its output parses to the result of the `automations.kinds` action.
2. The `automation` tool with `operation: 'describe'`, a trigger and no `id` returns the trigger's description and its next three fire times, the same result as the `automations.describe` action. Check: one fast test in `extensions/automations/`: call the tool with `{ operation: 'describe', trigger: { kind: 'schedule', every: '1h' } }`; the call succeeds and its output parses to the result of the `automations.describe` action for the same trigger.
3. An operation that takes an `id` still fails with `id is required` when the call has none. Check: one fast regression test in `extensions/automations/`: call the tool with `{ operation: 'pause' }`; it fails with `id is required`. The same test passes on the base revision.
4. The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.

### Refinement review

Independent review skipped: small change in one module (`extensions/automations/`), and the behavior follows from the bug report.

Criteria check:
1. Behavior that changes: the test fails on the base revision with `id is required`; it calls the tool's `execute` directly in a fast test.
2. Behavior that changes: the test fails on the base revision with `id is required`; it calls the tool's `execute` directly in a fast test. The extension fixture freezes `Date`, so the tool and the action compute the same next times.
3. Behavior that must not change: a fast regression test that passes on the base revision and after the change.
4. Standard review criterion for a source change.

Documentation check: the fix records no lasting design decision. `extensions/automations/README.md` already states that the tool takes `kinds` and `describe`, so no document is false and no document changes.

Refinement in progress, #316822

Decision (user, message 3100): ULT-171 uses one shared read path in the engine. The extension actions and the tool both call it for `kinds` and `describe`. An independent design review in #316822 (subagent reviewer, message 3099) agreed with this path and found no better fourth path.
Rejected: put all operations through prepare and change, because it commits reads, stores their result as a receipt, and runs a trigger's optional `verify` check for a preview.
Rejected: add only a branch in the tool, because the list of read operations would live in two files.

Draft 2 (unapproved), #316822

### Problem

The `automation` tool fails with `id is required` when the call uses `operation: 'kinds'` or `operation: 'describe'`. The tool's description names both operations, and the `automations.kinds` and `automations.describe` actions already serve them. An agent cannot list the registered kinds or preview a trigger's next fires through the tool. Reproduced in #316822: `automation { operation: 'kinds' }` and `automation { operation: 'describe', trigger: { kind: 'schedule', every: '1h' } }` both fail with `id is required`.

### Outcome

The `automation` tool accepts `kinds` and `describe` without an `id`, and returns the same result as the matching automations action. Operations that take an `id` still fail with `id is required` when it is missing.

### Approach

The engine owns one read path for `kinds` and `describe`. It returns the result for those two operations and nothing for the other operations. The extension actions and the tool both call it. The tool calls it after its result memo and before the prepare and receipt steps, so a read opens no transaction, writes no receipt and calls no trigger `verify` check. The result memo keeps the `describe` preview times stable on a replay. The tool already turns an object result into JSON text.

### Scope

**Size:** small change.

**Non-goals:**
- Do not change the result shape of the `automations.kinds` and `automations.describe` actions.
- Do not change the `id is required` check for `update`, `pause`, `resume`, `run`, `runs` and `delete`.
- Do not change how `list` stores its receipt. It is a read that commits today; that is outside this bug.
- Do not run a trigger's optional `verify` check for a preview.

**Files:**
- `extensions/automations/`: the engine and tool path of the extension, plus fast tests.

### Decisions

1. The fix uses one shared read path in the engine for `kinds` and `describe`, called by the extension actions and the tool. [user]

### Choices I made

- Reads open no transaction and write no receipt: they change no ledger record, and a receipt is for a change that needs deduplication.
- A preview does not run a trigger's optional `verify` check, as the action path does today.
- The tool keeps its result memo, so the preview times stay the same on a replay.
- The tool's text output is JSON, as it already encodes an object result.

### Acceptance criteria

1. The `automation` tool with `operation: 'kinds'` and no `id` returns the registered kinds, the same result as the `automations.kinds` action. Check: one fast test in `extensions/automations/`: call the tool with `{ operation: 'kinds' }`; the call succeeds and its output parses to the result of the `automations.kinds` action.
2. The `automation` tool with `operation: 'describe'`, a trigger and no `id` returns the trigger's description and its next three fire times, the same result as the `automations.describe` action. Check: one fast test in `extensions/automations/`: call the tool with `{ operation: 'describe', trigger: { kind: 'schedule', every: '1h' } }`; the call succeeds and its output parses to the result of the `automations.describe` action for the same trigger.
3. A `describe` preview through the tool does not run a trigger's optional `verify` check. Check: one fast test in `extensions/automations/`: register a trigger whose `verify` throws; call the tool with `operation: 'describe'` for that trigger; the call succeeds and returns the description and next times.
4. A `kinds` or `describe` call through the tool stores no receipt and makes no ledger change. Check: one fast test in `extensions/automations/`: call the tool with `operation: 'kinds'` and with `operation: 'describe'` using a test tool api that records commits; no commit happens.
5. An operation that takes an `id` still fails with `id is required` when the call has none. Check: one fast regression test in `extensions/automations/`: call the tool with `{ operation: 'pause' }` and no `id`; it fails with `id is required`. The same test passes on the base revision.
6. The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.

### Refinement review

Independent review skipped for the draft: small change in one module (`extensions/automations/`), with the behavior settled from the source and the approach chosen by the user. A separate design review of the approaches in #316822 agreed with the chosen read path.

Criteria check:
1. Changed behavior: the test fails on the base revision with `id is required`; it calls the tool's `execute` directly in a fast test.
2. Changed behavior: the test fails on the base revision with `id is required`; it calls the tool's `execute` directly in a fast test. The extension fixture freezes `Date`, so the action and the tool compute the same next times.
3. Changed behavior: the test fails on the base revision with the trigger's `verify` error, which the prepare step runs there, and passes after the fix.
4. Changed behavior: the test fails on the base revision because the tool commits a receipt read for every call, and passes after the fix.
5. Preserved behavior: a fast regression test passes on the base revision and after the change.
6. Standard review criterion for a source change.

Documentation check: the fix records no lasting design decision. `extensions/automations/README.md` already documents that the tool takes `kinds` and `describe`, so no document is false after the fix and no document changes.

Refinement review of Draft 2 resolved, #316822: all findings are minor or answered, none is a user decision.
- Evidence gap (minor): criteria 1 to 4 had no way to run the tool; the fixture exposes only actions. Fixed in Draft 3: the checks name the tool's registered `execute` from the fixture's extension and a tool api over the real harness; criterion 4 asserts the api made no commit and the `Automations` snapshot is unchanged.
- Weak comparison (minor): comparing the tool output with the action output alone can pass on an empty result. Fixed in Draft 3: criterion 1 also asserts the `schedule` trigger is named; criterion 2 states the frozen clock and asserts the three next times at clock plus 1h, 2h and 3h.
- Verify and regression criteria (answered): criterion 3 fails on the base revision and rejects a fix that sends `describe` through prepare; criterion 5 passes on the base revision as a guard against a broad fix. No change.
- Excess detail (minor): the Approach named the call order and the "returns nothing" detail, and the Choices repeated criteria 3 and 4 and the Approach. Fixed in Draft 3: the Approach keeps the shared read path and its observable results; the Choices keeps only the `verify` choice; criterion 4 states the unchanged ledger and receipts.
- Minor gaps (answered): JSON text output stays, as the tool already encodes an object result; skipping `verify` is the action path's behavior in `engine.ts`. No change.
- Documentation gap: none. There is no lasting decision, and `extensions/automations/README.md` line 122 already documents the tool's `kinds` and `describe` operations.

Draft 3 (unapproved), #316822

### Problem

The `automation` tool fails with `id is required` when the call uses `operation: 'kinds'` or `operation: 'describe'`. The tool's description names both operations, and the `automations.kinds` and `automations.describe` actions already serve them. An agent cannot list the registered kinds or preview a trigger's next fires through the tool. Reproduced in #316822: `automation { operation: 'kinds' }` and `automation { operation: 'describe', trigger: { kind: 'schedule', every: '1h' } }` both fail with `id is required`.

### Outcome

The `automation` tool accepts `kinds` and `describe` without an `id`, and returns the same result as the matching automations action. Operations that take an `id` still fail with `id is required` when it is missing.

### Approach

The engine owns one shared read path for `kinds` and `describe`, and the extension actions and the tool both call it. A read opens no transaction, writes no receipt and runs no trigger `verify` check. The tool keeps its result memo, so the preview times stay the same on a replay. The tool already turns an object result into JSON text.

### Scope

**Size:** small change.

**Non-goals:**
- Do not change the result shape of the `automations.kinds` and `automations.describe` actions.
- Do not change the `id is required` check for `update`, `pause`, `resume`, `run`, `runs` and `delete`.
- Do not change how `list` stores its receipt. It is a read that commits today; that is outside this bug.
- Do not run a trigger's optional `verify` check for a preview.

**Files:**
- `extensions/automations/`: the engine and tool path of the extension, plus fast tests.

### Decisions

1. The fix uses one shared read path in the engine for `kinds` and `describe`, called by the extension actions and the tool. [user]

### Choices I made

- A preview does not run a trigger's optional `verify` check, as the action path does today.

### Acceptance criteria

1. The `automation` tool with `operation: 'kinds'` and no `id` returns the registered kinds, the same result as the `automations.kinds` action. Check: one fast test in `extensions/automations/`: call the tool's registered `execute` from the fixture's extension with a tool api over the real harness and `{ operation: 'kinds' }`; the call succeeds, its output parses to the result of the `automations.kinds` action, and it names the `schedule` trigger.
2. The `automation` tool with `operation: 'describe'`, a trigger and no `id` returns the trigger's description and its next three fire times, the same result as the `automations.describe` action. Check: one fast test in `extensions/automations/`: with the fixture's frozen clock, call the tool's registered `execute` with `{ operation: 'describe', trigger: { kind: 'schedule', every: '1h' } }`; the call succeeds, its output matches the result of the `automations.describe` action for the same trigger, and the three next times are the clock plus 1h, 2h and 3h.
3. A `describe` preview through the tool does not run a trigger's optional `verify` check. Check: one fast test in `extensions/automations/`: register a trigger whose `verify` throws; call the tool with `operation: 'describe'` for that trigger; the call succeeds and returns the description and next times.
4. A `kinds` or `describe` call through the tool leaves the automation ledger and the task's receipts unchanged. Check: one fast test in `extensions/automations/`: call the tool through a tool api over the real harness that records commits; after a `kinds` call and a `describe` call, the api made no commit and the `Automations` snapshot is unchanged.
5. An operation that takes an `id` still fails with `id is required` when the call has none. Check: one fast regression test in `extensions/automations/`: call the tool with `{ operation: 'pause' }` and no `id`; it fails with `id is required`. The same test passes on the base revision.
6. The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.

### Refinement review

Independent review of Draft 3 skipped: small change in one module (`extensions/automations/`), with the behavior settled from the source and the approach chosen by the user. Draft 2 got the independent refinement review from the `refinement-review` subagent; its findings and results are in the note above.

Criteria check:
1. Changed behavior: fails on the base revision with `id is required`; direct fast test of the tool's `execute`, also asserting the `schedule` trigger is named.
2. Changed behavior: fails on the base revision with `id is required`; direct fast test with the fixture's frozen clock, also asserting the three next times.
3. Changed behavior: fails on the base revision with the trigger's `verify` error, which the prepare step runs there; passes after the fix.
4. Changed behavior: fails on the base revision because the tool commits a receipt read for every call; passes after the fix.
5. Preserved behavior: a fast regression test passes on the base revision and after the change.
6. Standard review criterion for a source change.

No criterion needs a post-landing check. Documentation check: the fix records no lasting design decision, and `extensions/automations/README.md` already documents the tool's `kinds` and `describe` operations, so no document is false after the fix and no document changes.

Approved by the user on 2026-12-19 in #316822: Draft 3 (unapproved), option "Approve and request implementation".

Rejected: put all operations through prepare and change, because it commits reads, stores their result as a receipt, and runs a trigger's optional `verify` check for a preview.
Rejected: add only a branch in the tool, because the list of read operations would live in two files.

Refinement review outcome for Draft 2 (the draft approved as Draft 3 after fixes): all findings were minor or answered. Fixed: the checks name the tool's registered `execute` and a tool api over the real harness; criteria 1 and 2 assert the `schedule` trigger and the next times; the Approach and Choices drop excess detail; criterion 4 states the unchanged ledger and receipts. Answered and kept: criterion 3's `verify` behavior, criterion 5's regression guard, JSON text output, and skipping `verify` as the action path does. Documentation gap: none; no lasting decision and `extensions/automations/README.md` already documents the tool's `kinds` and `describe` operations.

Implementation, #318372, commit 37565f346

Failing run (base 4ede484ac with extensions/automations/test/tool.test.ts copied in): pnpm test --run extensions/automations/test/tool.test.ts -> 6 tests, 5 failed, 1 passed. kinds, describe, one-shot describe and no-receipt failed with "id is required"; the verify preview failed with "verify must not run"; the pause regression passed.

Passing run (tip 37565f346): pnpm test --run extensions/automations/ -> 11 files, 95 passed (tool.test.ts 7 passed); pnpm exec vp lint and pnpm exec vp check --no-fmt on extensions/automations/engine.ts, server.ts and test/tool.test.ts -> pass; node scripts/deps.ts -> 54 extensions, 108 edges, no cycles.

Mutation (tip 37565f346): pnpm test:mutation --force --mutate extensions/automations/engine.ts:525-526,extensions/automations/engine.ts:542-547,extensions/automations/engine.ts:583-583,extensions/automations/server.ts:229-235 --testFiles extensions/automations/test/tool.test.ts,extensions/automations/test/automations.test.ts,extensions/automations/test/codemode.test.ts --ignoreStatic -> 10 killed, 0 timeout, 0 survived, 0 no coverage, 0 errors. --force because the covering test file changed after the recorded run.

Acceptance criteria:
1. Met: tool.test.ts "lists the registered kinds through the tool, as the kinds action does" calls the registered execute over the real harness with { operation: 'kinds' }, parses the output, equals the automations.kinds action result, and asserts the schedule trigger is named. Fails on base with "id is required", passes on tip.
2. Met: tool.test.ts "describes a trigger through the tool with its next three fires, as the describe action does" uses the frozen clock, compares with the automations.describe action for { kind: 'schedule', every: '1h' }, and asserts next at clock + 1h, 2h, 3h. Fails on base with "id is required", passes on tip.
3. Met: tool.test.ts "previews a trigger through the tool without running its verify check" registers a trigger whose verify throws and asserts the preview returns its description and next times. Fails on base with "verify must not run", passes on tip.
4. Met: tool.test.ts "writes no receipt and changes no automation for a kinds or describe call" uses a tool api over the real harness that records commits, asserts no commit and the Automations snapshot unchanged after both calls. Fails on base with "id is required", passes on tip.
5. Met: tool.test.ts "still fails with id is required for an operation that takes an id and has none" calls { operation: 'pause' } and asserts the rejection. Passed on base and tip.
6. Pending code review.

Files changed: extensions/automations/engine.ts, extensions/automations/server.ts, extensions/automations/test/tool.test.ts. Drift from the plan: none.

Review, #318611, range 4ede484ac7dc21ead6e28d5763d129295d2b4e65..37565f346: APPROVED
- No P0 to P2 findings. P3 engine.ts:525-583: the actions reach the shared read path through operate, which still gives one read path with no transaction, receipt or verify. P3 commit message: no static mutant was ignored on a changed line, so no test is missing.
Decisions: none

Review follow-up, #318611, range 37565f346..ffb35888b: APPROVED
- Formatting only (vp fmt on extensions/automations/test/tool.test.ts); no token changes and no P0 to P2 finding. The whole reviewed range is 4ede484ac7dc21ead6e28d5763d129295d2b4e65..ffb35888b.
Decisions: none
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-19T12:57:18Z

---

Landing audit #318725 checked ffb3588: passed.
- Criterion 1: met. Commit 37565f346 adds the test "lists the registered kinds through the tool, as the kinds action does" in extensions/automations/test/tool.test.ts. It calls the registered execute with { operation: 'kinds' }, compares the parsed output with the automations.kinds action result and asserts the schedule trigger is named. The commit message records that it failed on the base revision with "id is required" and passed on the tip.
- Criterion 2: met. Commit 37565f346 adds the test "describes a trigger through the tool with its next three fires, as the describe action does", with the frozen clock, the trigger { kind: 'schedule', every: '1h' }, a comparison with the automations.describe action and the assertion next equal to clock plus 1h, 2h and 3h. The commit message records that it failed on the base revision with "id is required" and passed on the tip.
- Criterion 3: met. Commit 37565f346 adds the test "previews a trigger through the tool without running its verify check", which registers a trigger whose verify throws and asserts the returned description and next times. The commit message records that it failed on the base revision with "verify must not run" and passed on the tip.
- Criterion 4: met. Commit 37565f346 adds the test "writes no receipt and changes no automation for a kinds or describe call". Its tool api records commits over the real harness, and the test asserts both commit lists are empty and the Automations snapshot is unchanged. The commit message records that it failed on the base revision and passed on the tip.
- Criterion 5: met. Commit 37565f346 adds the regression test "still fails with id is required for an operation that takes an id and has none", which calls { operation: 'pause' } and expects the rejection. The commit message records that it passed on the base revision and on the tip.
- Criterion 6: met. The task notes hold the Review from #318611 for range 4ede484ac..37565f346 (APPROVED) and the Review follow-up for range 37565f346..ffb35888b (APPROVED). Together they end at the submitted tip ffb35888b, and they name no P0 to P2 finding. The commit ffb35888b is formatting only.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as a0bb6cac689293d58acf43748a25391507299e71 on ulti-agent-main (#24069), 3 commits.

The automation tool now accepts the read operations kinds and describe without an id, through one shared read path in the engine that the extension actions and the tool both call. A read opens no transaction, writes no receipt, runs no trigger verify check and keeps the result memo. The task notes show the new fast tests in extensions/automations/test/tool.test.ts failed on the base revision and passed on the tip, the mutation run killed all 10 mutants, and the recorded review covers the submitted tip with no P0 to P2 findings. The branch has not landed or pushed yet.
<!-- SECTION:FINAL_SUMMARY:END -->
