---
id: ULT-95.5
title: Keep server notices and failed runs in Inbox
status: To refine
assignee: []
created_date: '2026-12-12T01:53:35Z'
updated_date: '2026-12-12T01:53:46Z'
labels: []
milestone: m-1
dependencies: []
parent_task_id: ULT-95
type: feature
ordinal: 116000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Make Inbox the place to find and dismiss server notices and failed runs, in addition to unanswered questions. Keep all server notices regardless of severity, as upstream does. Do not add ordinary logs or temporary browser feedback to Inbox. Keep question cards, direct user approval, and the existing division between `messages` and `questions`. Do not reintroduce to-dos.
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
## Research for refinement

- User decision in conversation #124345: keep server notices and failed runs in Inbox, as upstream does. Retain notices regardless of their severity. A server notice is an explicit event, not an ordinary log or a browser confirmation. Keep browser feedback temporary.
- Upstream: [One Board commit](https://github.com/HazAT/ultimate/commit/77bbc673b), [Inbox behavior](https://github.com/HazAT/ultimate/blob/5e8abb3d2/extensions/inbox/README.md), and [server implementation](https://github.com/HazAT/ultimate/blob/5e8abb3d2/extensions/inbox/server.ts#L231). Upstream listens to `ultimate.notice` and failed-run events. Same-text notices share one open item. Watchdog still reports failures even if Inbox does not process them. Upstream also stores to-dos in Inbox and moved question handling into Messages; neither is in our scope.
- Our [Inbox](../../extensions/inbox/README.md) currently reads open questions from Messages and owns no server state. Our [Notices](../../extensions/notices/README.md) shows server and browser feedback as temporary pop-ups. Inspect current notice producers, Watchdog's failure report, and event delivery before choosing how to store and deduplicate dismissible items.
- Apply [Core and extensions](../../docs/architecture/core-and-extensions.md): Inbox displays what needs attention. `messages` owns question and answer formats, `questions` owns card rendering, and Watchdog owns failure reports. Keep direct user approval and existing question links. Ordinary logs and to-dos are out of scope.
<!-- SECTION:NOTES:END -->
