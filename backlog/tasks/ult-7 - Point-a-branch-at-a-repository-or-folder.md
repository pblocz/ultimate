---
id: ULT-7
title: Point a branch at a repository or folder
status: In Progress
assignee: []
created_date: '2026-12-05T19:04:37Z'
updated_date: '2026-12-06T01:56:42Z'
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
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Plan approved by the user in #16080: plans/branch-on-a-folder.md in the wrapper repository (rev 2, fd8dbd1). Decisions: 1a folders inside the project, outside only when the project's `folders` setting lists them; 2 the project's settings guide every branch, another repository uses its `folders` entry and is not isolated without one, a repository's own .ultimate/ is not read (follow-up possible); 3a name the folder in result, card, lander title, queue, status line, tally line and compare links, sidebar rows unchanged; 4a a submodule branch isolates in the submodule's own repository. Added: the prompt loads user, project, then cwd AGENTS.md files, once each.
<!-- SECTION:NOTES:END -->
