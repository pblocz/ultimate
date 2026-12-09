---
id: ULT-72
title: The Bash tool card crashes on a command that is only cd
status: To refine
assignee: []
created_date: '2026-12-08T23:01:36Z'
updated_date: '2026-12-09T19:23:35Z'
labels: []
milestone: m-4
dependencies: []
type: bug
ordinal: 87000
complexity: 2
effort: 2
uncertainty: 3
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Filed as a bug on the user's instruction in conversation #45452: "file both as task, as bugs specifically."

## Symptom

The running host reported: `Extension 'coding-tools' failed: a component threw.` with

```
Error: can't access property "replace", i[0] is undefined
formatBashCommand@extensions/coding-tools/bash-command.tsx:168
Bash@extensions/coding-tools/web.tsx:329
```

The whole Bash tool card fails to render, so the reader sees a boundary error in place of the command.

## Cause

A command that is only `cd <dir>`, for example `cd /tmp`. `formatBashCommand` parses it into one step and one summary entry. It then takes the `cd` shortcut at `bash-command.tsx:155-168`: `steps.shift()` and `summary.shift()` empty both arrays, and `summary[0].replace(/^ && /, '')` reads `undefined`.

Every command with more than one stage, such as `cd /repo/src && git status`, keeps two entries and does not fail. That is why the bug stayed hidden.

Introduced by `0d7bd5a81` (2026-10-15, "render bash commands from a real shell parse").

## Repro

Render a Bash tool call whose command is `cd /tmp` alone.

## Direction for the refinement

Take the `cd` shortcut only when a step remains after the shift, and guard the summary line. Add a test that calls the formatter with a lone `cd`, and one that keeps the current `cd x && y` behaviour. The refinement settles the exact shape.

## Evidence

- The stack above, from build `bf50562e0883`, generation 9.
- Source read: `extensions/coding-tools/bash-command.tsx:120-172`, and `git blame` placing the line in `0d7bd5a81`.
- No test in `extensions/coding-tools/test/` covers a lone `cd`.

Refine this task before implementation.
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
## Triage 2026-12-09, checked at e1778eac

Origin: #45452, "Okay, file both as task, as bugs specifically." The earlier message (70990) gives the stack: "Extension `coding-tools` failed: a component threw. ... formatBashCommand@/opt/ultimate/extensions/coding-tools/bash-command.tsx:168:5". Created in dfa6490d9. Siblings: ULT-73, from the same create call (entry 71227).

Record: type bug; no criteria and no plan; no open points in the task.

Estimate: complexity 2, effort 2, uncertainty 3; one branch.
- One owner folder, `extensions/coding-tools`: the fix is in `bash-command.tsx` and the test in `test/web/bash-command.test.ts`. The cause claim is false, so refinement must choose the input and the scope.

Claims tested:
- "A command that is only `cd <dir>`, for example `cd /tmp`" is the cause: false. Evidence: a vitest repro in `/tmp/triage-ULT-72` imports `formatBashCommand` and `formatBashCommand('cd /tmp')` returns `{"steps":[{"text":"cd /tmp","programs":["cd"],"heredocs":[]}],"summary":"cd"}`; nothing throws. `first.type === 'AndOr'` (line 156) is false for a lone command, so the shortcut is not entered.
- Line 168 "reads `undefined`": fails for a different input. Evidence: the same repro throws `Cannot read properties of undefined (reading 'replace')` for `cd /tmp && time`, and also for `cd /tmp && timeout`, `cd /tmp && sudo` and `cd /tmp && env`. A second stage with no program name (`label` returns '') pushes no summary entry, so `summary.shift()` leaves the array empty.
- "`steps.shift()` and `summary.shift()` empty both arrays": false. Evidence: an `AndOr` holds two or more commands, so `steps` keeps at least one entry after the shift; and `delete steps[0].operator` (line 166) would throw before line 168 if `steps` were empty. The line that the Direction proposes to guard cannot throw.
- "Every command with more than one stage, such as `cd /repo/src && git status`, keeps two entries and does not fail": holds. Evidence: the repro returns `{"directory":"/repo/src","steps":[{"text":"git status","programs":["git status"],"heredocs":[]}],"summary":"git status"}`.
- "Introduced by `0d7bd5a81`": holds. Evidence: `git blame -L 152,172` puts lines 153 to 168 on `0d7bd5a81` (2026-10-15, "feat(coding-tools): render bash commands from a real shell parse").
- "No test in `extensions/coding-tools/test/` covers a lone `cd`": holds. Evidence: `grep -rn 'cd ' extensions/coding-tools/test/` returns two-stage forms only (`cd /work && ...`, `cd - && pwd`, `cd /path; pwd`).
- "The stack above, from build `bf50562e0883`, generation 9": not tested. Evidence: `git log -1 bf50562e0883` prints `fatal: ambiguous argument`; the code is the same, because `diff /opt/ultimate/extensions/coding-tools/bash-command.tsx extensions/coding-tools/bash-command.tsx` prints nothing.
- Title: 2, the title names a case that the code does not show.

Paths checked: `extensions/coding-tools/bash-command.tsx`, `extensions/coding-tools/web.tsx`, `extensions/coding-tools/test/web/bash-command.test.ts`, `/opt/ultimate/extensions/coding-tools/bash-command.tsx`, `backlog/tasks/`, `backlog/milestones/m-4 - improvements-to-tools.md`.

Context:
- Today: `formatBashCommand` (`bash-command.tsx:114-171`) parses the command with `unbash` 5.1.0 into `steps` and a `summary`; the shortcut at lines 154 to 169 lifts a literal leading `cd <dir> &&` into `directory`. `Bash` calls it in a `useMemo` at `web.tsx:329`.
- `formatBashCommand('cd /tmp || true')` returns the summary " || true": line 168 strips only a leading ` && `, so the `||` operator stays.
- #45452 holds a code reading, not a repro from the user: entries 71002 and 71014 read the code and name the lone `cd`. The user's message 70990 gives the stack only.
- related: ULT-73, a sibling from the same create call; it keeps a web build failure as a durable record, a different outcome.
- No other file in `backlog/tasks/` names `bash-command` or `extensions/coding-tools`.
- Milestone m-4 "Improvements to tools" states no goal beyond its title.

Questions for the user:
- Which input must the fix and the tests cover: the input that the triage reproduced (`cd /tmp && time`), a lone `cd` for safety, or both, because the title and the Cause section name the lone `cd`, which does not fail?
- Is the `||` prefix in the summary (`cd /tmp || true` gives " || true") in this task's scope, or a separate task?

Not checked: the `Bash` card render in a browser; I called the function that `web.tsx:329` calls. Build `bf50562e0883` and its generation 9.

## Triage 2026-12-09, checked at 5deca096

Correction of the triage note above. Only these lines change; the rest of that note stays valid.

Claims tested:
- "Every command with more than one stage, such as `cd /repo/src && git status`, keeps two entries and does not fail": false, not `holds`. Evidence: a vitest repro of `formatBashCommand` prints `OK` for `cd /repo/src && git status`, and `THROWS ... TypeError: Cannot read properties of undefined (reading 'replace')` for `cd /tmp && time` and `cd /tmp && FOO=1`. Both have two stages.

Estimate: complexity 2, effort 2, uncertainty 4 (was 3); one branch.
- The note above has two questions for the user, and the current skill scores two or more points that need the user as 4.

Paths checked: `extensions/coding-tools/bash-command.tsx`, `extensions/coding-tools/web.tsx`, `extensions/coding-tools/test/web/bash-command.test.ts`.
- This list replaces the one above, which named `backlog/` and a path outside the checkout.

Removed: the line "Milestone m-4 states no goal beyond its title". Milestone: m-4; it fits, because ULT-49 and ULT-66 in m-4 also change how a tool behaves.
<!-- SECTION:NOTES:END -->
