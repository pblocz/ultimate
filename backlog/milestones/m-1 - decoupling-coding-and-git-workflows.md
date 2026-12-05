---
id: m-1
title: "Decoupling coding and Git workflows"
---

## Description

The coding workflow and the Git workflow stop being required to run an agent.

Two things are still tied to Git and to one project folder today:

- Branches: lineage requires the workspaces extension, and the `branch` tool defaults to an isolated checkout that only a Git repository can supply. A branch in a folder that is not a repository starts only with `isolated: false`, and with the workspaces extension disabled, lineage does not load at all.
- One folder: isolation, the lander, the checkout sweep, the checks and the push remote all read the project root and the project settings. A branch has no way to name another repository or workspace.

What is already done, recorded in docs/agent-core.md: the host runs without Git, workspaces and lineage are optional extensions, the standing coordinator is separate from the coding workflow, and the worktree behavior sits behind the persona and child extension points. This milestone tracks the remaining coupling. The plans under plans/ are background, not authority: the agent and its use have changed since they were written.
