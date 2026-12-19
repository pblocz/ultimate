---
id: ULT-179
title: Show an unread mark on the standing agent row
status: To refine
assignee: []
created_date: '2026-12-19T17:31:47Z'
labels:
  - ui
  - sidebar
milestone: m-6
dependencies: []
priority: medium
type: enhancement
ordinal: 216000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "the standing agent shows either working or idle, but it doesn't have any sign or anything like that for when there is a message or a final reply I haven't read. Which makes it so I do not click it as much."

The standing agent's row in the sidebar header (@ultimate, the other standing agents, and the lander rows) shows its state word and presence dot, which only cover working, waiting, and idle. When the agent answers the user and goes idle, the row shows "idle" with no mark that the reply is unread. The ordinary chat rows, pinned rows, and open branch rows already show an unseen answer dot.

The check the user asked for: the upstream repository has the same gap. Upstream's StandingRow (extensions/sidebar/sidebar.solid.tsx) draws only presence and the state word; only Row (rows.solid.tsx) and PhasedFlightRow (root.solid.tsx) use data.unseen. This is not a fork regression.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->
