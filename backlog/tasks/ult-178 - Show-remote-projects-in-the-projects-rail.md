---
id: ULT-178
title: Show remote projects in the projects rail
status: To refine
assignee: []
created_date: '2026-12-19T16:07:57Z'
labels:
  - ui
dependencies: []
type: feature
ordinal: 213000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
User's words: "Let's create a task to extend the rails for projects with remote projects. We have two projects here in docker and would like a way to connect them".

Today the rail lists only the projects of the same machine. The `projects` extension's `list` action calls `host.projects()`, which reads the folders and lock files under `~/.ultimate/projects` (`server/project.ts`, `projects()`). Each Docker container has its own `~/.ultimate`, so a container's rail shows only its own project. A remote Ultimate is reachable by URL, and the rail's link rule already builds a link to the page's host on a project's port, but there is no setting or action that adds a remote project to the rail.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->
