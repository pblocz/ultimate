---
id: ULT-135
title: Port the upstream projects rail to React
status: To refine
assignee: []
created_date: '2026-12-15T15:47:55Z'
updated_date: '2026-12-16T00:34:54Z'
labels: []
dependencies: []
type: feature
ordinal: 167000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "create a task for porting this feature. We do not want the solid piece, but port it to react."

Problem. Ultimate runs one dedicated process for each project, and `host.projects()` lists them with the URL of each running instance. No screen shows that list, so the user cannot see the other running projects or switch to one. Upstream `HazAT/ultimate` has this feature: the `projects` extension (`extensions/projects/`, with its README), a project rail at the window's left edge and a Go to project picker in the command palette. This fork has no `projects` extension, and the fork's UI is React while upstream's is Solid. The port must be React. The Solid files must not come into the fork.

What upstream does (from its README, and from a run of upstream commit `97fccf5d` on scratch instances):
- The rail (`shell.rail`) shows one row for each running instance. It shows only while two or more instances run. Collapsed, it is a column of colour swatches. Hover opens it, and a pin keeps it open.
- A row links to that instance's own URL, opening its @ultimate. Each project stays a separate process with its own history. The rail is a switcher and does not merge conversations.
- It polls every 4 seconds and shows the live state of each project: working, a question waiting, and stats such as `3 running · 2 idle · 1 question`.
- The command palette entry "Go to project…" lists the same projects.
- On a page opened over Tailscale, a row goes to the host the page came from.
- Other machines come from the `remotes` user setting. `projects.order` sorts the list.

What this fork already has: the `shell.rail` slot (empty), `host.projects()`, and the `status` extension.

What this fork lacks, as found by comparing the code (not tried): upstream's UI is Solid (`*.solid.tsx`: rail 536 lines, picker 352 lines), and the fork would need a React version of both. Five helper files are missing: `lib/project-identity.ts`, `lib/remote.ts`, `lib/timers.shared.ts`, `lib/plural.web.ts`, `lib/errors.shared.ts`. The server code of the extension calls the `status` action and `host.system().process.url`; whether the fork has both in the needed form is not checked.

The scope is open: a minimal version first (one swatch for each running project, linked to its running URL) or the full feature. The user has not chosen. Decide in refinement.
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
Refinement in progress, #6376. Scope decision of the user: option B, "Rail, live state and picker". In scope: a new React `projects` extension that fills the `shell.rail` slot with one swatch for each running project on this machine (shown only while two or more run), the hover panel with names and ports, the shared pin, the working glow and the amber waiting ring from the `status` action, the footer sum, and the command palette entry "Go to project…". Out of scope: other machines (`remotes`), GitHub repo labels, the failed, behind and broken-extension stats, the phone button, and "+ New project" (upstream `launcher`, absent in this fork). The user also asked for a mock of upstream with all features, for future reference.

Refinement in progress, #6376. Link decision of the user: on a page that is not on loopback, a rail row links to the page's own host on the other project's port (for example `http://192.168.1.151:4748/` from a page on `192.168.1.151:4747`). This replaces upstream's rule (Tailscale port or no link), because the `tailscale` extension is off and the user reaches the UI through `remoteAccess.origins`. On a loopback page a row links to the project's loopback URL, as upstream does. A project whose origin `remoteAccess.origins` does not list opens a 403 page; that is accepted.

Refinement in progress, #6376. Follow-up decision of the user: no follow-up task for the upstream parts that scope B leaves out (other machines through `remotes`, GitHub labels, the failed, behind and broken-extension stats bar, the phone button, "+ New project"). They go into the Non-goals of ULT-135. The five mocks of the full upstream feature (`/tmp/ult-135-mock/*.png`, made in #6376 from upstream commit 97fccf5d) are attached to ULT-135 as reference after approval. Verified fact: another instance's `status` action answers over loopback when the request has an `Origin` header (tested on :4748); without one it answers 403 "Extension actions require a browser request".

Refinement in progress, #6376. Colour decision of the user (review finding 1, the swatch colour clash): the rail uses the sidebar's existing rule (`projectSwatch` in `extensions/lineage/sidebar.tsx`: one cool hue from the folder name, `hsl(190 + hash % 90, 55%, 58%)`), so a project has one colour everywhere. This replaces my draft choice to copy upstream's `colourOf` (brand purple for Ultimate's family, joined shades for a shared name stem). No brand purple and no joined strips in the rail. `extensions/lineage/` does not change.
<!-- SECTION:NOTES:END -->
