---
id: ULT-112
title: >-
  Guide the coordinator when the landing gate blocks: a fix for each finding in
  the audit's block message, and a section in branch-work
status: To refine
assignee: []
created_date: '2026-12-13T16:40:13Z'
labels: []
dependencies: []
ordinal: 138000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
User's words: "the question is how we got here and how to avoid this in the future. How can we guide the coordinator in the future", then "lets do 1. on 'When the landing gate blocks' to branch-work".

Evidence: #19169 (ULT-108) and #18974 (ULT-95.10) answered audit blocks with overrides and resubmits instead of fixes. #18974 made commit 2c05114e1 (one blank line) to get a new tip with three new override attempts, left that commit unreviewed, kept open review findings as "Not done" or "Needs the user's decision", and put nine extra files only in the override reason, not as a scope change in the notes.

Causes found:
- The lander's hint after a block (`extensions/workspaces/lander.ts`) leads with "Retry with `workspace submit` and `override`"; "fix the cause" appears only after all attempts are used.
- The backlog gate's block message gives the audit's reason for each finding but not how to fix it.
- No coordinator skill says what to do when a gate blocks.

Direction from the user:
1. The backlog gate's block message ends each finding with its fix: an extra file needs an approved scope change in the task notes, after the user approves it; an unmet criterion needs evidence or a recorded user decision; the review criterion needs the new range sent to the same reviewer and a `Review follow-up` line, and each open P0 to P2 finding needs `fixed in`, `no change:` or `user decision:`.
2. A section "When the landing gate blocks" in `extensions/coding-workflow/skills/branch-work/SKILL.md`, general for any gate: fix the cause with a commit or a notes edit; ask the user for each decision and record it; do not commit only to get a new tip; do not start a gate's audit by hand; do not resubmit an unchanged tip; use an override only to point to a user decision that is already recorded.

Constraint: `coding-workflow` must not depend on the optional `backlog` extension, so the audit-specific fixes stay in the backlog gate.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->
