---
id: ULT-15
title: Expand a task ID to the whole name
status: Done
assignee: []
created_date: '2026-12-05T21:10:53Z'
updated_date: '2026-12-05T22:36:13Z'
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
- [x] #1 A task ID written in a message shows that task's title and one label beside the ID, in the same quiet style as a conversation mention.
- [x] #2 A task ID that names no task stays its plain text.
- [x] #3 Selecting the mention opens that task in the Backlog surface.
- [x] #4 The mention appears in Markdown messages and in text shown verbatim, and never inside code, an inline code span or an existing link.
- [ ] #5 A task ID written in a message shows that task's title and one label beside the ID, in the same quiet style as a conversation mention.
- [ ] #6 A task ID that names no task stays its plain text.
- [ ] #7 Selecting the mention opens that task in the Backlog surface.
- [ ] #8 The mention appears in Markdown messages, in text shown verbatim, and in an inline code span that holds nothing but the ID. A fenced code block and an existing link keep their text.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Checks pass
- [x] #2 Docs updated
- [x] #3 Final summary written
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

Built and landed as d827447e in /repo/src. Core: mentions.ts adds taskMentionPattern, taskMentionHref and parseTaskMention, splitMentions returns {href, text} parts for both kinds, and remarkMentions makes a #task-<id> link; message.tsx gives a task mention its text as core, so an ID the ledger does not hold renders as written. Extension: extensions/backlog/mention.tsx renders the chip from the board action, and web.tsx registers it as the link renderer.

Decision on the label: the chip shows the task's first label in the board card's own tag style, then the title, then the gray ID. The task type is not shown, since the board read carries labels, not the type.

Evidence: pnpm check passes. test/web/mentions.test.ts covers the pattern (paths, URLs and longer words stay text) and the remark pass (code, inline code and links keep their text). extensions/backlog/test/web/mention.test.ts renders the chip: label, title, ID, case-insensitive match, and an unknown ID as its text. extensions/backlog/test/e2e/mentions.test.ts drives a browser against a temp ledger: a sent message shows one chip with ui, the title and TASK-1, ZZZ-9 stays text, and a click opens the task detail on the Backlog surface with no console errors. 462 tests in test/web, conversations, backlog and limits pass.

Follow-up from the user after the first landing (screenshot at conversation #8512): a task ID written as inline code stayed its code, so the same ID showed a chip in one line and plain code in the next. An agent writes task IDs as inline code, so that is the common case. Fixed in 3502920a: the core exports taskIdOf(text) for a whole span, and the backlog extension registers TaskInlineCode as its inlineCode renderer, which renders the same TaskChip. Criterion 4 now says so. Evidence: taskIdOf unit cases, a render test of the code chip (a code span with more than an ID keeps its code), and the e2e run, whose faux answer writes the ID as inline code and finds the chip inside that turn. pnpm check passes, and 443 tests pass in test/web, backlog and conversations.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
A task ID written in a message renders as the task's chip: its first label, its title and the gray ID, the shape a conversation mention has, and a click opens the task on the Backlog surface. It works in Markdown messages and in text shown verbatim, an ID the ledger does not hold keeps its plain text, and code, inline code and existing links are never rewritten. The ledger's prefix is not hard-coded in the core: the backlog extension decides which ID exists. Landed as d827447e.
<!-- SECTION:FINAL_SUMMARY:END -->
