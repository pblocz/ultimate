---
id: ULT-49
title: Explore making report_user not end the turn
status: To refine
assignee: []
created_date: '2026-12-06T19:27:16Z'
updated_date: '2026-12-07T19:27:16Z'
labels:
  - spike
  - tools
milestone: m-4
dependencies: []
priority: medium
ordinal: 60000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "exploring making report_user not end the turn".

Current behaviour, from the code: `report_user` ends the turn. `extensions/messages/tools.ts` returns `control: { terminate: true }` for it when no delivered message is still owed a reply, and `extensions/messages/README.md` says "It ends the turn unless there is a delivered message still owed a reply."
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
From the ULT-64 refinement (#48318), with the user's decision: ULT-64 gives `report_user` the same permission rule as `ask_user` (any conversation except a subagent). The refinement of ULT-49 also decides whether to remove `report_user`.

Usage data from #48318, store from 2026-12-05 16:22 to 2026-12-07: 35 calls in 10 conversations, all on 2026-12-05 and 2026-12-06 (363 `ask_user` calls in the same period). An earlier @ultimate conversation, #4251: 9 calls, mostly screenshots with `images: "latest"` and a caption. Eight branches: 25 calls, mostly drafts and status lines before an `ask_user` card. One ordinary chat, #33584: 1 call, refused.

What removal would lose: the "finished" sound for an @ultimate update after a run that an agent woke (`sounds/cues.ts:35-48`), the record in the message log, the one way to send the user an image without a question, and a path for an update in the middle of a turn. Upstream removed one-way messages to the user ("Write to the user in your final answer", `HazAT/ultimate` `fb35b4e9`, `extensions/messages/server.ts`).
<!-- SECTION:NOTES:END -->
