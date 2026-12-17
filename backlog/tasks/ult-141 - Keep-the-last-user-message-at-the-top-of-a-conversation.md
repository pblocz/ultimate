---
id: ULT-141
title: Keep the last user message at the top of a conversation
status: To implement
assignee: []
created_date: '2026-12-16T13:09:07Z'
updated_date: '2026-12-17T01:22:48Z'
labels: []
milestone: m-6
dependencies: []
type: feature
ordinal: 174000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "Create a task to have last user message always at the top. Other chats do this to keep track ir what the agent is replying to when you go back, so you don't need to scroll up"
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 The strip shows the words of the newest user message in the shown conversation, with the label `You`. Check: a fast web test renders the strip over entries with two user turns, an assistant reply and a row from another conversation; the strip shows only the newest user turn's words and `You`.
- [ ] #2 A conversation with no user message shows no strip. Check: a fast web test renders the extension over assistant-only entries and finds no `last-user-pin` element.
- [ ] #3 A message that ran a skill shows the skill name and its request, not the expanded skill body. Check: a fast web test renders the strip for a stored skill input; the text includes the skill name and request and excludes the body.
- [ ] #4 A message with only images or files shows a short count, such as `1 image` or `2 files`. Check: a fast web test renders the strip for an image-only entry and a file-only entry and asserts their count text.
- [ ] #5 The strip shows while the real last user message row is above the top of the transcript view. Check: a fast web test places the row above the view and asserts the strip button is rendered.
- [ ] #6 The strip hides while the real row is in view and while the view is above it. Check: a fast web test places the row inside the view and below it; both render no strip.
- [ ] #7 A click on the strip asks the transcript to reveal its last user message. Check: a fast web test fires the strip's click handler and asserts `ultimate:reveal-entry` with the shown conversation id and the last user entry id.
- [ ] #8 The strip has the approved look in dark and light themes. Check: screenshots of the branch preview at desktop and 390 px width show the 32 px and 34 px row, the label `You`, one line with an ellipsis, the up arrow, and readable contrast, compared with the approved mock.
- [ ] #9 The strip sits below the pinned prompt card in a top-level conversation and runs edge to edge at 390 px width. Check: a screenshot of the branch preview shows the prompt card above the strip, and the strip reaches the screen edges on a phone.
- [ ] #10 A click on the strip shows the real user message below the prompt card with the strip hidden. Check: in the branch preview, click the strip; the user bubble sits below the prompt card and no strip shows.
- [ ] #11 The extension README explains the strip, its place below the prompt card, its show and hide rule, the click jump, and the phone layout. Check: read `extensions/last-user/README.md`; it states each behavior.
- [ ] #12 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
### Problem

When a reply is long, the newest user message scrolls above the top of the transcript. The user must scroll up to remember what they asked. This affects every conversation transcript with a user message.

**Why:** In the user's words: "have last user message always at the top. Other chats do this to keep track of what the agent is replying to when you go back, so you don't need to scroll up". Success means the newest user message stays readable at the top while its real row is out of view, and a click returns to it.

### Outcome

A one-line strip at the top of the transcript shows the newest user message while its real row is above the view, below the pinned prompt card, and returns to the message on a click.

### Approach

Add a new optional web extension in `extensions/last-user/`. It fills the existing `transcript.top` slot with `order: 1`, so it appears below the `context` extension's pinned prompt card (order 0).

The extension finds the newest visible `pi.user` entry of the shown conversation with `useTranscript()` and `useConversation()`. It compares the row with the transcript view through `useTranscriptScroll()` to show only while the row is above the view. It shows the message text with `UserText`, reusing the user-message text helpers through `@/sdk`. A click emits the existing `ultimate:reveal-entry` event, which scrolls the row below the top pins and stops following. Hide the strip before that reveal, so the row lands below the prompt card without a gap from the strip.

**Approved look:** the strip is a 32 px button row on desktop and 34 px on a phone. It has the label `You` in muted mono, the message in 13 px sans text on one line with an ellipsis, and an up arrow of 14 px at the right. It uses a bordered secondary surface, with the page background behind the top area. On a phone it runs edge to edge. Dark and light themes keep readable contrast.

![Approved mock](../assets/ULT-141/mock.png)

Mock source: [mock.html](../assets/ULT-141/mock.html)

### Scope

**Size:** small change

**Non-goals:**
- Do not change the pinned prompt card, its hide rule, or the offscreen question marks.
- Do not add an expand control, copy button, or editing to the strip.
- Do not add a setting that turns the strip off.
- Do not keep older user messages at the top; only the newest one.

**Files:**
- `extensions/last-user/`: the new web extension (`web.tsx`, helper files if needed, and `README.md`).
- `web/src/sdk/index.ts`: re-export the user-message text helpers that the pin reuses.

### Decisions

1. Place with the prompt card: the pinned user message sits below the prompt card (agent, definition and context), directly above the transcript rows. [user]
2. Look and order: approved the render with the one-line strip, label `You`, ellipsis, jump arrow, prompt card order, and phone cases. [user]

### Choices I made

- Show only while the real message row is above the view, and hide when the row is in view or the view is above it: a duplicate bubble or a newest message over older history would confuse the reader.
- Reuse the existing `ultimate:reveal-entry` event for the click: it already scrolls a stored row below the top pins and stops following.
- Keep long text on one line with an ellipsis, with the full text in the button's `title`: the strip keeps a fixed height, and hover shows the full text.
- Show a short count for an attachment-only message, such as `1 image` or `2 files`: an empty strip names nothing.
- Show the skill name and the request for a skill input, not the expanded skill body: the pin must show the user's visible input.
- Fill the shared `transcript.top` slot so the strip works in every conversation transcript: branches, threads, scoped docked chats and subagents.
- Use no setting, server facet, document or stored state: the behavior is UI only.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #267790. Decision (user, message 2638): the pinned last user message strip sits below the pinned prompt card (agent, definition and context) in top-level conversations. Proposed in the mock renders: a one-line strip with the label You, the message text cut with an ellipsis, and a jump arrow; it shows while the real message row is above the view, hides when the row is in view or the view is above it, jumps back to the message on a click, stacks with the existing pinned prompt card, and runs edge to edge on a phone.

Refinement in progress, #267790. Decision (user, message 2643): the rendered look and order are approved as shown in the mock (six cases: short and long message, prompt card above the strip, no strip in view or above the last message, two phone cases). The mock is saved at /home/node/refine/ULT-141/mock.html and its final image at /home/node/refine/ULT-141/mock.png. Draft proposal: new optional web extension `extensions/last-user/` in the existing `transcript.top` slot, after the prompt card; it finds the newest visible pi.user entry of the shown conversation, shows while its real row is above the view, hides in view or when the view is above it, and on click emits the existing `ultimate:reveal-entry` event.

Approved by the user on 2026-12-17 in #267790.

Rejected: placing the user message strip above the pinned prompt card, because the user said the chat bubble sits below the agent, definition and context.

Refinement review shown with the approved draft: no independent review, because the change is one new extension module with one small re-export and the behavior and look are settled by the approved render. Self-check fixed the click criteria by splitting the fast event test (criterion 7) from the preview observation (criterion 10). Criteria 8, 9 and 10 are preview observations that the branch can capture before submission. The documentation check found the new README in Files with criterion 11 and no existing document that becomes false. The source change has the standard review criterion as criterion 12.

The approved mock is attached at `../assets/ULT-141/mock.png` with its source at `../assets/ULT-141/mock.html`.
<!-- SECTION:NOTES:END -->
