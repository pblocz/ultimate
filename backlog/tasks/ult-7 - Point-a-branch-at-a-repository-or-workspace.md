---
id: ULT-7
title: Point a branch at a repository or workspace
status: To Do
assignee: []
created_date: '2026-12-05T19:04:37Z'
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
The user's words: "have the coding workflow not tied to a single workspace and have the ability to point it to repos or workspace and work there. For example, create a branch on a workspace and that would automatically trigger all the isolation and all the processes there. In this case what I could see is then the repo is tied to the branch and then the lander is able to land the repo itself, the branch in the repo."

What the source shows today:

- `branch` takes `prompt`, `title`, `root`, `family`, `isolated` and `images`, and no target. The fork is configured with `cwd: host.projectRoot`.
- Isolation reads the project root: `create` calls `isolatable(cwd)` for the one project folder. The lander stands for that folder's source (`standLander` calls `isolatable(host.projectRoot)`), the sweep and the disk statistics read the project root, and `land(id)` fast-forwards the worker's source, which is a checkout of that one source.
- `landerSettings()` reads the checks and the push remote from `host.projectSettings()`, so a landing always runs the project's checks and pushes to the project's remote.
- The lander side is already closer to the model than the branch side: checkouts are recorded per source and `index.landerConversations` is keyed by source repository.

What the decision must settle: where a target comes from, for example a path on `branch`, a named workspace, or a project setting that lists repositories; whether the branch inherits the target's instructions, memory and settings; and how one branch on one target reads next to the others in the sidebar and the lander queue.

Risk to weigh: a branch on another repository reads that repository's settings, so its trust, its `.ultimate/` setup, its checks and its push remote apply to the landing. The same work on the project folder runs the project's checks instead.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
<!-- DOD:END -->
