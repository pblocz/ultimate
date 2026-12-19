---
id: ULT-171
title: The automation tool fails with "id is required" for kinds and describe
status: To refine
assignee: []
created_date: '2026-12-19T11:48:52Z'
updated_date: '2026-12-19T11:54:30Z'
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

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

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
<!-- SECTION:NOTES:END -->
