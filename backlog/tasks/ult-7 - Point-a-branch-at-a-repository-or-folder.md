---
id: ULT-7
title: Point a branch at a repository or folder
status: Done
assignee: []
created_date: '2026-12-05T19:04:37Z'
updated_date: '2026-12-06T11:29:08Z'
labels:
  - coding-workflow
  - workspaces
milestone: m-1
dependencies:
  - ULT-6
priority: medium
type: feature
ordinal: 7000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Isolation must not be tied to the project root. The project root stays the default. A branch can also name a repository or a working folder, for example a submodule such as `src/` or another folder. That folder becomes the branch's root and working directory, and isolation happens in that folder's repository: its worktree, its submit step and its lander.

The user's words: "have the coding workflow not tied to a single workspace and have the ability to point it to repos or workspace and work there. For example, create a branch on a workspace and that would automatically trigger all the isolation and all the processes there. In this case what I could see is then the repo is tied to the branch and then the lander is able to land the repo itself, the branch in the repo."

Depends on ULT-6: after it, a branch applies isolation through the persona point with a `cwd`, so a target folder enters there.

What the source shows today (`src` at `fd7ab8f0`):

- `workspaces.create(tx, id, cwd)` already takes a folder. It runs `isolatable(cwd)` and records a `source` and `target` for each workspace. Landing uses the recorded `source`, and `index.landerConversations` is keyed by source repository.
- The project root is fixed in other places. `branch` has no target, and lineage configures a fork with `cwd: host.projectRoot`. `standLander` stands a lander only for the project root's source, at startup. The checkout sweep, the disk statistics and `setupGit` read the project root. `landerSettings()`, the worktree path and setup read `host.projectSettings()`.
- Submodule support has landed: a branch at the project root isolates the wrapper with its top-level submodules.

Intended result:

- `branch` takes an optional path. A relative path resolves against the project root. Without it, the project root applies, as today.
- The branch's working directory is that path. Its isolation and landing use that path's repository. A lander stands when that repository first needs one, not only at startup. The sweep covers every recorded source.

Decisions (recommended, to confirm in the plan):

1. Allowed paths: paths inside the project root (submodules and subfolders). Other folders only when project settings list them. The project's trust stays the only trust that applies.
2. Settings: the project's settings apply to checks, the push remote and setup, with optional entries keyed by target path. The target's own `.ultimate/` is not read, so a nested repository does not become a second project.
3. Presentation: how a branch on a target reads in the sidebar and the lander queue.

Risk: a branch on `src/` lands only the `src` repository, to its own target branch. The wrapper's submodule pointer then shows as changed until someone bumps it. Document this.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Checks pass
- [x] #2 Docs updated
- [x] #3 Final summary written
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Plan approved by the user in #16080: plans/branch-on-a-folder.md in the wrapper repository (rev 2, fd8dbd1). Decisions: 1a folders inside the project, outside only when the project's `folders` setting lists them; 2 the project's settings guide every branch, another repository uses its `folders` entry and is not isolated without one, a repository's own .ultimate/ is not read (follow-up possible); 3a name the folder in result, card, lander title, queue, status line, tally line and compare links, sidebar rows unchanged; 4a a submodule branch isolates in the submodule's own repository. Added: the prompt loads user, project, then cwd AGENTS.md files, once each.

Implemented in #16080 (src cada86b32..17cfdb1a7, wrapper 98db7a4..fb86640). branch { path } resolves against the project root; lineage forks with that cwd and its repository HEAD as baseline. New project setting `folders` (lib/folders-settings.ts): outside folders a branch can name, and isolates/lander of another repository; a folder's own .ultimate/ is never read. workspaces/repository.ts decides settings per repository; another repository is isolated and lands only when listed (submit and lander refuse it otherwise). Lander per repository: `@lander <folder>`, pointer-behind line for a submodule landing, LandedData.repository {folder, github} for links, project lander holds a submodule repo's serial turn while moving its branch; sweep per listed repository. Prompt reads user, project, then cwd AGENTS.md once each. One reviewer approved (P2 fixed, P3s fixed or recorded in the plan). Not done: visual check of the web text changes (no screenshot tool), a test of commit catch-up after a landing in another repository. This project needs a `folders.src` entry (copy of src/.ultimate/settings.json isolates and lander) before a branch on src/ is isolated.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 008f41a on main (src cada86b32..17cfdb1a7 plus merge 7d41cc91), from #16080, plan plans/branch-on-a-folder.md rev 2. branch { path } names the folder a branch works in, relative to the project root by default; isolation and landing use that folder's repository. The project's new `folders` setting lists folders outside the project and gives another repository (such as a submodule) its isolates and lander settings; without an entry, another repository is not isolated and submit and the lander refuse it. A folder's own .ultimate/ is never read. Each repository has its own lander (@lander <folder>); the result, card, lander title, queue, status line, tally and compare links name the folder. The prompt now loads user, project, then cwd AGENTS.md once each. pnpm check, unit (310) and e2e (225) suites passed; one reviewer approved. Not verified: the web text changes visually, and commit catch-up after a landing in another repository. This project still needs a folders.src entry in .ultimate/settings.json before a branch on src/ is isolated.
<!-- SECTION:FINAL_SUMMARY:END -->
