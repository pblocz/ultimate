---
id: ULT-108
title: The Info panel shows the project's context files, not the ones a branch loads
status: To refine
assignee: []
created_date: '2026-12-13T12:38:24Z'
updated_date: '2026-12-13T13:08:31Z'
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

Refinement in progress, #182148. Refinement review, findings on the criteria, each resolved in the draft. Fixed: criterion 1 now names a project root that is not a repository and a checkout of its own repository, so the third file appears; the replace rule for a checkout of the project's own repository (README and e2e context-files test) is unchanged and out of this criterion. Fixed: criterion 2 no longer claims a both-sides regression; it pins the two rows that the panel shows today. Fixed: criterion 3 names the copy title, the empty message after an empty answer and the error text, so the row markup is checked and the empty state cannot flash while loading. Fixed: criterion 5 also asserts that the project's conversation gets none of the checkout's warnings. Fixed: criterion 6 names each part of a skill row, the header count, the empty message and one line per warning. Fixed: criterion 8 was a type check plus a diff read; it is now a fast test over `extensionHarness()`, which reports the real system information without a server, and asserts that the three keys are absent. Fixed: criterion 9 said the documents name the conversation's folder as the source, but the user, extension and project sources stay; the wording now names only the instruction files and the `.pi/skills` layer. No change: the switch of conversation is not re-tested in the sections (a section render test sees no store); it is `useAction`'s existing conversation scoping, covered by `test/web/conversation-scope.test.ts`, and the plan names it.
<!-- SECTION:NOTES:END -->
