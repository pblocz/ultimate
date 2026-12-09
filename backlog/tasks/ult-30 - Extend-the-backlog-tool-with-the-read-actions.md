---
id: ULT-30
title: Extend the backlog tool with the read actions
status: To refine
assignee: []
created_date: '2026-12-06T13:11:25Z'
updated_date: '2026-12-09T19:40:36Z'
labels:
  - backlog
  - agents
milestone: m-0
dependencies: []
priority: medium
type: feature
ordinal: 30000
complexity: 2
effort: 3
uncertainty: 3
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "extend the tool to do read also. we can keep both paths, action and tool". Today the backlog tool takes only create, edit and close (WRITE_ACTIONS in extensions/backlog/server.ts). Reads go through the extension actions board, task and location, called in codemode. In the stored log that is 47 task reads, 18 board reads and 11 location reads, while agents ran backlog task view or list in bash 105 times, because the tool answers no read. Add read capability to the tool and keep the actions as they are, so one agent path covers both. A guard on bash follows in ULT-31.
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
## Triage 2026-12-09, checked at ae51a8d6

Origin: #17103, "Ok, lets create a few dedicated tasks for this: 1. extend the tool to do read also. we can keep both paths, action and tool". Created in e04fea332. Siblings: ULT-31, ULT-32.

Record: type feature; no criteria and no plan; no open points.

Estimate: complexity 2, effort 3, uncertainty 3; one branch.
- One owner folder, `extensions/backlog`: the tool definition and its execute branches in `server.ts`, the action list in `README.md`, and the tests in `test/server.test.ts` and `test/e2e/tool-writes.test.ts`. The uncertainty is the false sibling reference and the two log counts that no command of this run reproduces.

Claims tested:
- "Today the backlog tool takes only create, edit and close (WRITE_ACTIONS in extensions/backlog/server.ts)": holds. Evidence: `grep -n "const WRITE_ACTIONS" extensions/backlog/server.ts` prints `679:const WRITE_ACTIONS = ['create', 'edit', 'close'] as const`, and line 701 makes it the `action` parameter.
- "Reads go through the extension actions board, task and location, called in codemode": holds. Evidence: `sed -n 114,118p extensions/backlog/refs.ts` prints the actionRefs of `board`, `task` and `location`, and `extensions/backlog/README.md:113` prints "An agent calls them in codemode".
- "Add read capability to the tool": holds, and the capability is absent. Evidence: `grep -n "tools: \[backlogTool(host)\]" extensions/backlog/server.ts` prints `957` and the extension registers no other tool, and the tool's `action` enum holds the three writes.
- "In the stored log that is 47 task reads, 18 board reads and 11 location reads": not tested. The counts are a snapshot of the write; `ultimate.search("ultimate.action('backlog', 'task'")` returns 565 unique hits today, 182 for `board` and 108 for `location`.
- "while agents ran backlog task view or list in bash 105 times": not tested, for the same reason; `ultimate.search('backlog task view')` returns 755 unique hits today.
- "A guard on bash follows in ULT-31": false. The guard is ULT-32 "Warn when bash writes the ledger with the Backlog CLI", which depends on ULT-31, and ULT-31 keeps only the docs: "This task keeps only the documentation of the tool's read capability (ULT-30), the location action and the commit that each write makes".
- Title: the title and the description agree.

Paths checked: `extensions/backlog/server.ts`, `extensions/backlog/refs.ts`, `extensions/backlog/README.md`, `extensions/backlog/test`.

Context:
- Today: the tool takes `create`, `edit` and `close` only; the three reads are extension actions, and the README names codemode as the way to call them.
- ULT-31 (To refine) leaves the docs of the tool's read capability to this task: "The skill must name the tool and its read capability (ULT-30)".
- ULT-34.2 (Done) kept this work off the skill: "Do not add ULT-30 tool reads or the location and commit details reserved for ULT-31."
- related: ULT-34.11 (Done), the same tool parameters in `server.ts` and `test/server.test.ts`, and a different outcome.
- related: ULT-14 (To refine), the same `server.ts` and `refs.ts`, and the board's edit dialog instead of the tool.
- related: ULT-31 (To refine), a dependency on this task and a shared decision on the tool's read documentation.
- Milestone: m-0 Backlog extension; it fits, because ULT-31, ULT-32, ULT-14 and ULT-22 in it change the same extension.
- The installed copy is the same file: `diff /opt/ultimate/extensions/backlog/server.ts extensions/backlog/server.ts` prints nothing.

Not checked: the extension's test suite, because the task claims no code defect and the read path does not exist yet. The counts in ULT-31's own text. The bash guard code, which is ULT-32's subject.
<!-- SECTION:NOTES:END -->
