---
id: ULT-108
title: The Info panel shows the project's context files, not the ones a branch loads
status: To refine
assignee: []
created_date: '2026-12-13T12:38:24Z'
updated_date: '2026-12-13T13:07:46Z'
labels: []
dependencies: []
type: bug
ordinal: 134000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user looked at the Info panel of a branch. Its "Context files" section listed two files, `~/.ultimate/AGENTS.md` and `/workspace/AGENTS.md`. The branch's model also reads the `AGENTS.md` at the root of its worktree, and the panel does not show it. The user asked to raise a bug for the Info panel.

Found in conversation #180100 on 2026-12-13:
- The panel's list comes from `server/system.ts` (lines 153 to 156): `loadProjectContextFiles({ cwd: host.projectRoot, ... })`, which is the same for every conversation of the project.
- The system prompt's `project_context` section comes from `contextFiles(host, cwd)` in `extensions/prompt/server.ts` (lines 96 to 110 and 312 to 313), which uses the conversation's own working directory and adds the worktree's `AGENTS.md`.
- The stored system prompts of branches #175901 and #180959 hold three `project_instructions` paths; the third is `worktrees/<id>/AGENTS.md`.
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
Refinement in progress, #182148. Decision (user): the Skills section of the Info panel has the same defect as its Context files section; fix both in this task. Reason: one fix for the whole panel, chosen over a follow-up task. Findings from the code and this installation: `server/system.ts` builds both lists once from the project root; the prompt's `contextFiles` for the branch worktree #182148 adds `worktrees/182148/AGENTS.md` (measured with the function itself, no code change); `host.skills(cwd)` already takes a folder but returns no diagnostics; `skillInfo` in `server/system.ts` maps a loaded skill to the panel's row.

Refinement in progress, #182148. Decision (user): the ⌘K Run a skill picker follows the shown conversation too; it does not stay project-wide. Reason: the command it writes runs with the shown conversation's skills, so the picker must offer those. Consequence: the project-wide skills list leaves the system event for all three readers. Review findings and their results are being recorded as they are resolved.
<!-- SECTION:NOTES:END -->
