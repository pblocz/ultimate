---
id: ULT-147
title: Show the last input the agent is replying to in the top strip
status: To refine
assignee: []
created_date: '2026-12-17T11:37:12Z'
labels:
  - ui
  - conversations
milestone: m-6
dependencies: []
type: enhancement
ordinal: 180000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "I see the gap. I think it is only showing my own messages rather than showing the last input the agent is replying to. As an example, like branch starts or other agent messages, so it's a bit confusing when the agent might be replying to something else."

What exists today: ULT-141 "Keep the last user message at the top of a conversation" added the strip at the top of the transcript (`extensions/last-user/`). The strip reads only `pi.user` entries with the label `You` (`extensions/last-user/message.tsx`).

The gap: other inputs start a turn and are not in the strip. Examples: a branch start, a lander report (`workspaces.lander-report`), a message or reply from another agent (`board.message`, `board.reply`), an automation run, and an answer card. While the agent replies to one of those, the strip still names the user's earlier message under the label `You`.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->
