---
id: ULT-108
title: The Info panel shows the project's context files, not the ones a branch loads
status: To refine
assignee: []
created_date: '2026-12-13T12:38:24Z'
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
