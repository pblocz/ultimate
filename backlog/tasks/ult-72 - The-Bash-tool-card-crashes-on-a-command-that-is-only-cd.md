---
id: ULT-72
title: The Bash tool card crashes on a command that is only cd
status: To refine
assignee: []
created_date: '2026-12-08T23:01:36Z'
labels: []
milestone: m-4
dependencies: []
type: bug
ordinal: 87000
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
