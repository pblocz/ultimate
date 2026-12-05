---
id: ULT-15
title: Expand a task ID to the whole name
status: To Do
assignee: []
created_date: '2026-12-05T21:10:53Z'
updated_date: '2026-12-05T21:42:39Z'
labels:
  - ui
  - ledger
milestone: m-0
dependencies: []
priority: medium
type: feature
ordinal: 15000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: add a task to expand a task ID to the whole name. Then: the goal is to expand task IDs in the chat, as when you link another chat, that it shows its name and label (conversation #8512).

A task ID written in a message, such as ULT-15, should show the task's title and its label, the way a #123 mention shows the conversation feature tag and title, and it should open the task.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A task ID written in a message shows that task's title and one label beside the ID, in the same quiet style as a conversation mention.
- [ ] #2 A task ID that names no task stays its plain text.
- [ ] #3 Selecting the mention opens that task in the Backlog surface.
- [ ] #4 The mention appears in Markdown messages and in text shown verbatim, and never inside code, an inline code span or an existing link.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Copy the conversation mention, which is the model the user named. Read web/src/components/ai/mentions.ts (remarkMentions turns #123 into a #conversation-<id> link), MessageResponse and MentionText in web/src/components/ai/message.tsx, and the chip in extensions/conversations/mention.tsx (feature tag, title, gray #id, a click that opens it).
2. Teach the core to write a task reference as a link. Core does not know the ledger prefix, so it matches a task-shaped token (an upper-case word, a hyphen and a number) and makes a #task-<ID> link. The backlog extension decides whether the token is really a task, as the conversations extension does for #id.
3. Add a link renderer to extensions/backlog/web.tsx. It resolves the token against the board it already reads, and renders the label and the title in the same quiet style as the conversation chip. A token that names no task returns core, so its text stays as written.
4. Decide the label to show, one word like the conversation feature tag: the task type (feature) or one of its labels. Recommend the type, since a task can carry several labels.
5. Cover both Markdown messages and text shown verbatim, and keep the reference out of code, inline code and existing links.
6. Verify in the running app: a message with a real task ID shows the name and the label, a made-up ID stays text, and a click opens the task in the Backlog surface.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Research (conversation #8512): the chat already renders #123 as a chip, and that is the model. Mentions are found by remarkMentions in web/src/components/ai/mentions.ts, which makes a #conversation-<id> link; MessageResponse and MentionText in web/src/components/ai/message.tsx apply it; extensions/conversations/mention.tsx renders the chip with FeatureTag, the title and a gray #id, and opens the conversation on click. An unknown id returns core and stays its text. A web extension can contribute only a link renderer, so the core needs the rule that turns a task token into a link. The ledger prefix comes from backlog/config.yml (task_prefix: ULT), and core must not hard-code it.

Replaced the first criteria (they were about the board, which already shows the title; that was the wrong reading).
<!-- SECTION:NOTES:END -->
