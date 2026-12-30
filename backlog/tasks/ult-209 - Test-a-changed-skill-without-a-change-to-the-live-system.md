---
id: ULT-209
title: Test a changed skill without a change to the live system
status: To refine
assignee: []
created_date: '2026-12-30T13:21:05Z'
labels:
  - skills
  - tests
milestone: m-4
dependencies: []
type: spike
ordinal: 262000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**User's words:** "Create a backlog task to find a better way to test skills so we don't need to change the live system."

**Problem:** Today, a test of a changed skill against real agent behaviour needs the change in the live skill folder. The running host loads a skill folder such as `/home/node/.ultimate/skills/` (`/shared/skills`) for every conversation at once. So the candidate version reaches every agent before the test proves it.

**Where it came from:** Conversation #395908 changed the `skill-creator` description (commit `18827559` in `/repo`). It followed the description test of the `skill-creator` skill. Two subagents judged three queries, one with the old description and one with the new. They read a copied skill list (`/home/node/skill-evals/skill-creator-workspace/`). Both descriptions passed 3 of 3, so the test did not tell them apart. The real failure is about timing: an agent checks the skill list when a request arrives, and the skill file appears only later in the work. A live before-and-after test can show that, but its second run needs the new description in the live skill folder. The user chose to apply the change without that test.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->
