---
id: ULT-11
title: Show Claude Code and Codex usage in the UI
status: To Do
assignee: []
created_date: '2026-12-05T20:31:16Z'
updated_date: '2026-12-05T20:31:51Z'
labels:
  - ui
  - limits
milestone: m-2
dependencies: []
priority: medium
type: feature
ordinal: 11000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: create a task for adding Claude Code and Codex usage display to the UI. For reference, the OpenCode Go implementation, and the implementation upstream did in the original Ultimate repository.

Located for the research: /shared/extensions/opencode-go-usage (a status-line chip with a progress bar per window and time to reset, reading a key from the secrets store), and extensions/limits in HazAT/ultimate (one status-line chip with a popover per subscription: Claude readings from the claude-code.rate-limit diagnostic's unifiedWindows, Codex from chatgpt.com/backend-api/wham/usage with the ChatGPT login at most every 10 minutes, state kept in a conversation-1 document).
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
<!-- DOD:END -->
