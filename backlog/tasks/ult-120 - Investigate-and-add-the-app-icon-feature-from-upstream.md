---
id: ULT-120
title: Investigate and add the app icon feature from upstream
status: To refine
assignee: []
created_date: '2026-12-13T22:37:52Z'
updated_date: '2026-12-13T23:03:32Z'
labels: []
milestone: m-7
dependencies: []
type: feature
ordinal: 152000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words (#18088): "create a task to investigate and add the app icon feature from upstream".

Origin: in the ULT-95.5 refinement, the user's note named an "App icon badge" among the items that the Inbox work left out, with "card links in transcripts" and "⌘K Show open questions". The user chose "Provided items point, ⌘K questions-only view" to join ULT-95.5, so the app icon badge stayed out as a follow-up idea.

The task is to read how the upstream source does its app icon, then add it here.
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
Refinement in progress, #34502. Scope decision, user: ULT-120 adds both upstream app-icon features, not only the badge. From the investigation: upstream commit `2cdc8b6e4` "Inbox: show the waiting count as the installed app's icon badge" calls `navigator.setAppBadge(count)` from a small `extensions/inbox` overlay, clears it at zero and waits until the messages have loaded; upstream commit `b1012b4fb` "a project's own installed-app name, icon and port from .ultimate/settings.json" adds `app.name`, `app.icon` and `port`. Neither commit is in this fork's history: the fork split from upstream at `cba8151e2`. The fork already ships the installable app (`web/public/manifest.webmanifest`, three PNG icons and `sw.js`), and it serves the web files from `extensions/web/bundle.ts`, whose facet `extensions/web/server.ts` can read `host.projectSettings()`, so the name and icon fit inside the `web` extension without a core edit.

Refinement in progress, #34502. Scope decision, user: the `port` key stays out of ULT-120. The user asked whether a fixed port already exists here, and it does: `--port N`, `ULTIMATE_PORT=N` and `local.sh --port N` all fix it, and `extensions/web/server.ts` scans upward only when no port was requested (`scan` in `server/main.ts`). Upstream's `port` key only moves the same pin into the project's `.ultimate/settings.json`, so it is a follow-up idea, not part of the icon work.
<!-- SECTION:NOTES:END -->
