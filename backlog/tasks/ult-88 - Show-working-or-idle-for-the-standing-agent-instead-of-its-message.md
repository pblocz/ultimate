---
id: ULT-88
title: Show working or idle for the standing agent instead of its message
status: Done
assignee: []
created_date: '2026-12-11T02:53:59Z'
updated_date: '2026-12-13T23:06:38Z'
labels:
  - ui
  - sidebar
milestone: m-6
dependencies: []
type: feature
ordinal: 103000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "Create a task to make the standing agent show working or idle instead of showing the message or improve the visualizing. When there is a message it override the agent status."

The problem: the row of the standing agent in the sidebar shows its latest message, and that text replaces the agent's status. The user cannot tell at a glance whether the agent works or is idle.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Checks pass
- [ ] #2 Docs updated
- [x] #3 Final summary written
- [x] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
The premise no longer matches the code. No sidebar row shows a conversation's last message: the standing row renders the state word, or the working phase while the agent works (`extensions/coding-workflow/sidebar.tsx:387`), and `StandingRow` documents one quiet line of state, never a summary (`extensions/coding-workflow/rows.tsx:303`). The ordinary and the pinned rows use the same word (`extensions/sidebar/row.tsx:114`, `extensions/sidebar/pinned.tsx:142`). No code change was needed, and none was made.
<!-- SECTION:FINAL_SUMMARY:END -->
