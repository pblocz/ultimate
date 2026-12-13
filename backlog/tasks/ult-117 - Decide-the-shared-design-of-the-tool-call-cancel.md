---
id: ULT-117
title: Decide the shared design of the tool-call cancel
status: To refine
assignee: []
created_date: '2026-12-13T19:38:53Z'
updated_date: '2026-12-13T19:38:59Z'
labels:
  - tools
  - refactor
dependencies: []
priority: medium
ordinal: 149000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "Let's copy the pattern for now and let's add a follow-up task with all the details to decide on the design of the shared pattern here. Because it might be that we want to do some more refactoring. So for now let's just copy it and add this follow-up task."

ULT-115 gives a running `wait` call a cancel control, and copies the mechanism that a running `bash` call already uses (`extensions/coding-tools/server.ts`, `refs.ts`, `web.tsx`): a conversation-scoped durable document of cancelled call ids, a user-only `cancel { callId }` action that reads the conversation's live tool calls, refuses a call that is not running, and drops the marks of calls that ended, a watch inside the long call that ends it with a notice, and an × on the running card.

Two extensions now hold that shape. This task decides the design: one shared helper in `lib/`, a registration point that several tools use, or two copies kept on purpose. It reads both copies after ULT-115 lands, names what differs between them, and decides whether a further refactor is worth it. It also owns the follow-up refactor when the design calls for one.

Open points for the refinement: whether a third waiting tool (the browser's `until` steps run up to 5 minutes) should take the control too; whether the durable document can be shared rather than one per extension; and whether a cancel belongs to the tool or to the conversation.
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
Filed from the refinement of ULT-115, which records the copy and its reason in its notes. The follow-up stays in the first status until its own refinement.
<!-- SECTION:NOTES:END -->
