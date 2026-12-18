---
id: ULT-141
title: Keep the last user message at the top of a conversation
status: Done
assignee: []
created_date: '2026-12-16T13:09:07Z'
updated_date: '2026-12-17T02:04:46Z'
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
- [x] #1 The strip shows the words of the newest user message in the shown conversation, with the label `You`. Check: a fast web test renders the strip over entries with two user turns, an assistant reply and a row from another conversation; the strip shows only the newest user turn's words and `You`.
- [x] #2 A conversation with no user message shows no strip. Check: a fast web test renders the extension over assistant-only entries and finds no `last-user-pin` element.
- [x] #3 A message that ran a skill shows the skill name and its request, not the expanded skill body. Check: a fast web test renders the strip for a stored skill input; the text includes the skill name and request and excludes the body.
- [x] #4 A message with only images or files shows a short count, such as `1 image` or `2 files`. Check: a fast web test renders the strip for an image-only entry and a file-only entry and asserts their count text.
- [x] #5 The strip shows while the real last user message row is above the top of the transcript view. Check: a fast web test places the row above the view and asserts the strip button is rendered.
- [x] #6 The strip hides while the real row is in view and while the view is above it. Check: a fast web test places the row inside the view and below it; both render no strip.
- [x] #7 A click on the strip asks the transcript to reveal its last user message. Check: a fast web test fires the strip's click handler and asserts `ultimate:reveal-entry` with the shown conversation id and the last user entry id.
- [x] #8 The strip has the approved look in dark and light themes. Check: screenshots of the branch preview at desktop and 390 px width show the 32 px and 34 px row, the label `You`, one line with an ellipsis, the up arrow, and readable contrast, compared with the approved mock.
- [x] #9 The strip sits below the pinned prompt card in a top-level conversation and runs edge to edge at 390 px width. Check: a screenshot of the branch preview shows the prompt card above the strip, and the strip reaches the screen edges on a phone.
- [x] #10 A click on the strip shows the real user message below the prompt card with the strip hidden. Check: in the branch preview, click the strip; the user bubble sits below the prompt card and no strip shows.
- [x] #11 The extension README explains the strip, its place below the prompt card, its show and hide rule, the click jump, and the phone layout. Check: read `extensions/last-user/README.md`; it states each behavior.
- [x] #12 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

Implementation, commit d0a7b52992d8d1dfac1d675289dfe37522287bc6:
- Added `extensions/last-user/` (`web.tsx`, `message.tsx`, `place.tsx`, `README.md`, `test/web/last-user.test.ts`) in `transcript.top` with `order: 1`, below the context pinned prompt card (`order: 0`).
- Re-exported `textOf`, `skillInput` and `splitAttachments` through `web/src/sdk/index.ts` beside the existing `UserText`.
- Drift: none from the approved plan. Helper files use `.tsx` because `tsconfig.web.json` includes `extensions/**/*.tsx`; `.ts` helpers under `extensions/` belong to the server facet and Web-only imports are not in its project. No files outside the Files list changed.

Acceptance evidence:
1. `shows the newest user turn of the shown conversation with the label You` renders entries with two user turns, an assistant reply and a row from conversation 9; asserts `data-ui="last-user-pin"`, `>You<`, newest text, no older text, no other-conversation text, aria-label and title. Passed in `pnpm test --run extensions/last-user/test/web/last-user.test.ts` (14 tests) at d0a7b5299.
2. `shows no strip in a conversation with no user message` renders assistant-only entries and an undefined shown conversation; asserts no `last-user-pin`. Passed same run.
3. `shows the skill name and request for a skill input, not the expanded skill body` renders a stored `<skill name="review" ...>` input; asserts `/skill:review check this change`, the name and request, and not the body. Passed same run.
4. `shows a short count for a message with only images or only files` renders image-only and two-file entries; asserts `1 image` and `2 files` and not the attachment line. Passed same run.
5. `shows the strip while the real user row is above the view` sets view top 100 and row bottom 60; asserts the strip button is rendered. Passed same run.
6. `hides the strip while the real row is in the view or below it` sets row bottom 120 and 260 with view top 100; both render no strip. Passed same run.
7. `asks the transcript to reveal the last user message on a click` invokes the button's click handler; asserts `ultimate:reveal-entry` with `{ conversationId: 7, entryId: 2 }`, the shown conversation and newest user entry. Passed same run. Boundary test `shows the strip only while the row bottom is at or above the view top` covers rowAbove.
8. Preview screenshots attached: preview-dark-desktop.png and preview-light-desktop.png show the 32 px row; preview-dark-phone.png and preview-light-phone.png show the 34 px row. Observed computed styles: desktop height 32 px, phone height 34 px; label `You`; text `white-space: nowrap`, `text-overflow: ellipsis`, truncated true; up arrow 14 px; dark and light theme tokens gave readable contrast against the approved mock. Images: ![dark desktop](../assets/ULT-141/preview-dark-desktop.png) ![dark phone](../assets/ULT-141/preview-dark-phone.png) ![light desktop](../assets/ULT-141/preview-light-desktop.png) ![light phone](../assets/ULT-141/preview-light-phone.png)
9. In preview-dark-desktop.png and preview-dark-phone.png the pinned prompt card is above the strip (desktop prompt bottom 122 px, strip top 122 px). At 390 px viewport, `getBoundingClientRect` gave strip left 0, right 390, width 390 (edge to edge) and height 34 px.
10. After clicking the strip in the preview, the pinned prompt card was top 76 / bottom 122 px and the revealed user bubble was top 121.5 / bottom 209.5 px directly below it; no `last-user-pin` remained. Screenshot attached: ![reveal](../assets/ULT-141/preview-reveal-after-click.png)
11. `extensions/last-user/README.md` states the strip, its `transcript.top` place order 1 below the pinned prompt card, the above-view show and in-view/above-row hide rule, the click reveal rule with hiding first, and the desktop/phone layout.
12. Pending code review; the Review section is appended below after the review.

Checks:
- `pnpm test --run extensions/last-user/test/web/last-user.test.ts`: 14 passed.
- `pnpm exec vp check --no-fmt extensions/last-user web/src/sdk/index.ts`: pass (no warnings, lint or type errors).
- `pnpm test:mutation --mutate extensions/last-user/message.tsx:1-39,extensions/last-user/place.tsx:1-42,extensions/last-user/web.tsx:1-52,web/src/sdk/index.ts:77-79 --testFiles extensions/last-user/test/web/last-user.test.ts`: 113 killed, 4 ignored static (the module-level `slots` object literal in web.tsx:50-51, covered by `registers in transcript.top after the pinned prompt card`), 0 survived, 0 no coverage.

Review, #271774, range 5635043bfcdf70dbf46d8aad84afaa111fb9af0f..d0a7b52992d8d1dfac1d675289dfe37522287bc6: APPROVED
- [P3] Failing run was an import error (missing new module), not an assertion: no change: new module has no pre-change code to assert against; the mutation run (113 killed, 0 survived) proves the tests fail when behavior is removed.
- [P3] `useRowAbove` resubscribes each render: no change: acceptable cost for a small slot component; it covers the row appearing after a render.
- [P3] Hiding is a single-commit state before the reveal: no change: the newest user row is always loaded and is a thread row, so the transcript reveals it in one layout step; the preview confirms the bubble lands directly under the prompt card.
- [P3] `lastUser` reads `pi.user` entries only, not `board.message` from the user: no change: the approved plan names the newest visible `pi.user` entry and leaves other entry kinds out of scope.
- [P3] Tie at `transcript.top` order 1 with `OffscreenQuestions`: no change: discovery order places `last-user` before `messages`, and `OffscreenQuestions` draws only side marks, not the stacked rows.
- [P3] Row under the top pins is hidden without a strip: no change: matches criterion 6 and the approved mock; it is a short dead zone under the pinned card.
- [P3] Test harness mocks react hooks and jsx-dev-runtime: no change: fast server-rendered web test as the task requires; preview covers the browser behavior.
Decisions: none

Criterion 12: covered by this review at d0a7b52992d8d1dfac1d675289dfe37522287bc6; no P0-P2 findings.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-17T01:59:33Z

---

Landing audit #271921 checked d0a7b52: passed.
- Criterion 1: met. The test 'shows the newest user turn of the shown conversation with the label You' renders two user turns, an assistant reply and a row from conversation 9, and passes at d0a7b5299.
- Criterion 2: met. The test 'shows no strip in a conversation with no user message' renders assistant-only entries and an undefined shown conversation, and passes at d0a7b5299.
- Criterion 3: met. The test 'shows the skill name and request for a skill input, not the expanded skill body' asserts the skill name and request and excludes the body, and passes at d0a7b5299.
- Criterion 4: met. The test 'shows a short count for a message with only images or only files' asserts '1 image' and '2 files', and passes at d0a7b5299.
- Criterion 5: met. The test 'shows the strip while the real user row is above the view' sets the row bottom above the view top and asserts the strip button, and passes at d0a7b5299.
- Criterion 6: met. The test 'hides the strip while the real row is in the view or below it' renders no strip for both cases, and passes at d0a7b5299.
- Criterion 7: met. The test 'asks the transcript to reveal the last user message on a click' fires the click handler and asserts 'ultimate:reveal-entry' with conversation 7 and entry 2, and passes at d0a7b5299.
- Criterion 8: met. The task notes hold the dark and light desktop and 390 px screenshots, compared with the approved mock, and give computed heights of 32 px and 34 px, the label You, one line with an ellipsis, the 14 px arrow and readable contrast.
- Criterion 9: met. The desktop screenshots show the pinned prompt card above the strip, and the 390 px screenshots and notes give the strip at full viewport width from 0 to 390.
- Criterion 10: met. The notes hold `preview-reveal-after-click.png` and the positions: the user bubble sits directly below the prompt card and no 'last-user-pin' remains.
- Criterion 11: met. `extensions/last-user/README.md` states the strip, its order 1 place below the pinned prompt card, the show and hide rule, the click reveal, and the desktop and phone layout.
- Criterion 12: met. The Review section in the task notes, conversation #271774, covers the range 5635043bfcdf..d0a7b52992d8 which ends at the submitted tip, approved with no P0 to P2 findings and a reason for each P3 finding.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 39f44bbef5d411a680afce878b320c0a18285f59 on ulti-agent-main (#24069), 2 commits.

The branch adds the last-user extension in the transcript top slot and re-exports three user-message helpers from the SDK. Fast web tests passed for criteria 1 to 7. Preview screenshots show the approved look, the placement below the prompt card and the reveal after a click for criteria 8 to 10. The README states each behaviour for criterion 11, and the recorded review covers the submitted tip for criterion 12. The submit has not landed or pushed yet.
<!-- SECTION:FINAL_SUMMARY:END -->
