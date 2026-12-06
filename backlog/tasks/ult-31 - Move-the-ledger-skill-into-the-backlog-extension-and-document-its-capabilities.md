---
id: ULT-31
title: Move the ledger skill into the backlog extension and document its capabilities
status: To refine
assignee: []
created_date: '2026-12-06T13:11:25Z'
updated_date: '2026-12-06T16:29:34Z'
labels:
  - backlog
  - docs
milestone: m-0
dependencies:
  - ULT-30
  - ULT-34.2
priority: medium
type: feature
ordinal: 31000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "update the ledger skill with the capabilities of the extension and move it to the backlog extension itself if it is not". The skill is not in the extension: it is the project skill /workspace/.ultimate/skills/ledger/SKILL.md, and it tells agents to run the Backlog CLI directly. ULT-10's notes name this gap as a follow-up. The extension's skills live in extensions/backlog/skills/<name>/SKILL.md, and a trusted project skill overrides an extension skill of the same name, so the move also needs the project copy removed or renamed. The skill must name the tool and its read capability (ULT-30), the read actions, the location action, and the commit that each write makes.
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
ULT-34.2 rewrites this skill's content first; this task then moves it (#17425).

Scope change decided by the user in #19026: ULT-34.2 now rewrites the ledger skill and moves it into extensions/backlog/skills/ledger/ in one task. This task keeps only the documentation of the tool's read capability (ULT-30), the location action and the commit that each write makes.
<!-- SECTION:NOTES:END -->
