---
id: ULT-209
title: Test a changed skill without a change to the live system
status: To refine
assignee: []
created_date: '2026-12-30T13:21:05Z'
updated_date: '2026-12-30T13:28:20Z'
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

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #397071

Draft correction: An agent test does not require a change to the live skill folder. `docs/running.md` describes an Ultimate server with a separate user home and state. `docs/settings.md` and `server/skills.ts` show that the user home selects personal skills. A Git worktree alone does not isolate those skills. The installed host has the `instance` preview extension disabled, so the draft uses the documented scratch server without a live settings change. This route still needs a real model run to prove it works for this case.

Existing checks: `pnpm test --run test/skills.test.ts test/prompt.test.ts extensions/instance/test/instance-previews.test.ts` passed 43 tests. These tests check skill discovery, prompt content and preview copy behavior. They do not check whether a model reads `skill-creator` in time.

Relationship check: ULT-209 has no parent, dependencies or dependents. ULT-132, “Add skill overlays that append to a shipped skill,” is completed context in the same milestone, Improvements to tools. ULT-210, “Make refinement diagrams show real components and use sequence diagrams,” may use the procedure later but does not need this spike to start. No ledger relationship or milestone change proposed.
<!-- SECTION:NOTES:END -->
