---
id: ULT-171
title: The automation tool fails with "id is required" for kinds and describe
status: To refine
assignee: []
created_date: '2026-12-19T11:48:52Z'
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
