---
id: ULT-71
title: Show the landing audit's own conversation while the backlog gate runs
status: To refine
assignee: []
created_date: '2026-12-08T22:37:06Z'
updated_date: '2026-12-08T22:37:13Z'
labels: []
milestone: m-0
dependencies: []
ordinal: 86000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "Add a task as an improvement to the lander backlog gate. At the moment it starts as a subagent but it doesn't show anywhere so you can really see what it's doing. You can normally do this for branches, so it would be good to add an option for this."

Asked in conversation #45452 on 2026-12-08, right after ULT-34.7 landed the `backlog.audit` gate.

## What exists

- `extensions/backlog/audit.ts` starts one `landing-audit` subagent per submit (`agents/landing-audit.md`, family `fast`, tools `read` and `bash`).
- The gate's block message names each finding and the audit conversation ID, and a dirty pass leaves a `lineage.note` in the branch.
- Nothing in the UI opens or follows the audit's own conversation while it runs, so a person cannot see what it reads or decides. The review card lists the findings only after the gate finishes.

## Why it matters

The gate decides whether a submit lands. When it blocks, the branch and the user see the findings, not the reasoning that produced them. Subagents of a branch are visible in the same way the user expects, so this gap is an inconsistency in the UI, not in the gate's logic.

## What the refinement settles

- Whether the audit conversation is always created as a visible branch-style conversation, or only when an option is set.
- Where it shows: the lander conversation, the branch's sidebar section, the landing card, or the sidebar's subagent group.
- What the option is, its default, and where it lives in settings.
- Whether a person can open the audit while it runs, or only after the gate finishes.

Do not decide these here. Refine this task before implementation.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->
