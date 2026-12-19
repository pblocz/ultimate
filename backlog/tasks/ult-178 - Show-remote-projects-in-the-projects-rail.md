---
id: ULT-178
title: Show remote projects in the projects rail
status: To refine
assignee: []
created_date: '2026-12-19T16:07:57Z'
updated_date: '2026-12-19T16:26:52Z'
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

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #324186. Investigation only, no decision yet: upstream `HazAT/ultimate` `main` lists remote projects from the user setting `remotes` (`{ "<machine>": { "<project>": "<url>" } }`, `lib/remote.ts`). `projects/list` takes `{ local?: boolean }`: without it, the answer is local running projects then each remote machine's projects; with `local: true`, local only. The server asks each remote entry URL with `projects/list { local: true }` by POST to `/api/extensions/projects/actions/list` with `Origin` set to that URL's origin. A machine's first read waits up to 2 s; later reads refresh in the background every 3 s and return the last answer; an offline machine retries after 10 s. If no entry answers, the machine's configured entries show as offline rows. Upstream links a remote row with `https://<host>:<tailnetPort>/?conversation=` from `~/.ultimate/tailscale.json`, and leaves out remote projects without a `tailnetPort`. The rail groups rows by machine (initials collapsed; wide label with dot, machine name and offline), shows the machine beside repeated project names, and gives offline rows dashed swatches and no link. The picker groups by machine (`This machine` for local), filters by project or machine name, and marks offline groups. This fork has no Tailscale extension, port registry or `tailnetPort`; remote pages use `remoteAccess.origins` and reverse proxies, and a configured URL can map one project (for example port 8443 to one container). Open question: which adaptation to build.
<!-- SECTION:NOTES:END -->
