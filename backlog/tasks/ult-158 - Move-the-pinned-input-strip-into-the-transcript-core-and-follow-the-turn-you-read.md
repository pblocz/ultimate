---
id: ULT-158
title: >-
  Move the pinned input strip into the transcript core and follow the turn you
  read
status: Done
assignee: []
created_date: '2026-12-17T23:44:03Z'
updated_date: '2026-12-18T02:38:20Z'
labels: []
milestone: m-6
dependencies: []
ordinal: 192000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "the feature of the last message is too literal the last message, so it only adds a bubble for the last message, but what I would like for it to be is that the bubble is for the previous message. And to be fair, I think we overcomplicated it by making it an extension. Who owns the conversation and the different parts of the chat? So it might be worth either moving it to that and making it part of the core design."

The user chose this rule: the strip shows the input of the turn you are reading. It shows the last input whose row is above the top of the transcript view. At the bottom it is the newest input, as today. When you scroll back to an older reply, it shows that turn's input. It hides when no input is above the view. A click jumps to that input.

Current state (17 December 2026):
- The feature is the `last-user` extension (`extensions/last-user/`), a strip in `transcript.top` order 1. It always picks the newest input of the conversation through `lastInput` in `message.tsx`.
- The conversation view is core: `web/src/app/` holds `transcript.tsx`, `user-turn.tsx`, the composer, the header, follow and history. The slots are declared in `web/src/sdk/types.ts`.
- `extensions/agent` is the home surface built from the core primitives. `extensions/conversations` owns conversation data, titles, summaries, compaction and context usage.
- `context` pins the prompt card at `transcript.top` order 0. `last-user` pins the input strip at order 1.
- `last-user` imports `messages/ui.tsx` and `subagents/ui.tsx` and declares `last-user.input-summary`, which `workspaces` and `automations` fill. The core cannot import extension contracts.

Proposal accepted by the user: move the strip into `web/src/app/` below the prompt card, delete `extensions/last-user`, move the input summary contract into the core web SDK so `messages`, `subagents`, `workspaces` and `automations` provide lines for their entries, and let the core render `pi.user` entries itself.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 In a transcript with several inputs, the strip shows the last input whose row top is at or above the reading line at the bottom of the pinned stack, not always the newest input: with two input rows that reached the line and a newer input row below it, it shows the second input; at the bottom, with the newest input row above the line, it shows the newest input. A row top at the line and 0.5 px below the line both count as reached. Check: one fast web test renders the core strip with input rows at set positions and asserts the second input's text for the first case, the newest input's text for the second, and that a row at the line and 0.5 px below it count as reached.
- [x] #2 The strip hides when no input row has reached the reading line. Check: one fast web test places every input row more than 1 px below the line and asserts no strip.
- [x] #3 An input with no row in the view, or whose row has no height, is skipped: the strip selects the last input whose row top is at or above the reading line, or hides when no input has a row there. Check: one fast web test removes the newest input's row while an older input's row is above the line and asserts the older input; it then renders a zero-height row for the newest input and asserts the older input still shows.
- [x] #4 A click on the strip keeps the strip showing the shown input and asks the transcript to reveal that input's row: `ultimate:reveal-entry` holds the shown conversation id and the shown input's entry id. The accessible name is `Jump to the input`. Check: one fast web test clicks the strip while an older input is shown and asserts the event payload, the accessible name, and that the strip stays shown. The row landing at the reading line is checked in criterion 19.
- [x] #5 The button's `title` holds the full one-line text of the shown input, before the ellipsis. Check: one fast web test renders a long Markdown message as the shown input and asserts the title equals its full plain one-line text and the text node holds it without marks.
- [x] #6 The core renders a typed user input itself, with no extension installed: label `You` in the neutral row, its words, `/skill:name request` for a skill input, and counts such as `1 image` or `2 files` for attachments. Check: one fast web test renders `pi.user` entries with no extension records and asserts the label, each text form and the neutral row.
- [x] #7 `messages` provides the line for a message from the user through the inbox or an ended answer card: label `You` in the neutral row and the message words without Markdown marks. Check: one fast web test of the `messages` provider renders its line for a user `board.message` and asserts the label, the plain words and no tint.
- [x] #8 `messages` provides the line for a message or reply from another conversation: the sender address as its message card names it, the message card accent in fill, edge and label, the 14 px mail icon and the plain words. Check: one fast web test of the `messages` provider renders its line for a `board.message` from the standing agent, a `board.reply` from another conversation and a `board.message` from a remote Ultimate; it asserts each sender address, the accent fill, edge and tone, the mail icon and the plain words.
- [x] #9 `subagents` provides the line for an instruction or report: the sender as its card names it, the brand fill and edge, the colored label, the 14 px bot icon and the plain body. Check: one fast web test of the `subagents` provider renders its line for a report and an instruction; it asserts the sender, the brand fill, edge and tone, the bot icon and the body.
- [x] #10 `workspaces` provides the lander line: label `lander`, the outcome tone in fill, edge, icon and label (green check landed, amber triangle push failed, red cross not landed), and the landing headline. Check: one fast web test of the `workspaces` provider renders its line for a landed, a push-failed and a failed report; it asserts the label, the headline and each tone's classes and icon.
- [x] #11 `automations` provides the fire line: the automation's name, the success fill and edge, the green dot, and `fired` with `: text` when the fire has text. Check: one fast web test of the `automations` provider renders its line for a fire with text and one without; it asserts the name, `fired`, the text when present, the success classes and the dot.
- [x] #12 Any other typed input, and an input whose owning extension is off, shows the neutral `system` row with the first line of its model input without Markdown marks and no source accent or icon. Check: one fast web test of the core strip renders a `watchdog.quiet` input with Markdown and a lander report with no `workspaces` provider; it asserts the label, the first line without marks, the neutral row and no accent or source icon.
- [x] #13 With the four providers installed, the strip renders each source's own line and no extension error card from the providers that decline another source's entry. Check: one fast web test installs the real `messages`, `subagents`, `workspaces` and `automations` providers and renders each source; it asserts the strip shows a line and no `data-extension-error`.
- [x] #14 `plainText` is a core helper in `lib/plain.ts`; `messages` keeps its question and reply format and exports no `plainText`; its callers in `messages`, `questions` and `automations` import it from `lib/plain.ts`. Check: a fast test in the top-level test folder asserts `plainText` turns Markdown into its one-line text for the same cases as before; `grep -nE "function plainText|export .*plainText" extensions/messages/ui.tsx extensions/messages/plain.ts` prints no output.
- [x] #15 The `last-user` extension is gone and no code or doc names it. Check: `extensions/last-user/` does not exist and `grep -rn "last-user" extensions web lib shared docs test` prints no match.
- [x] #16 The docs describe the strip and its input-summary contract: `docs/extensions/contracts.md` names the `InputSummary` point, the `InputLine` fields and optional tint, the four providers, the reading-line rule and the neutral `system` fallback; `docs/extensions/slots.md` states the strip's place below the prompt card and before the offscreen-question marks, its look and line cuts, the title and the click rule; each provider README names its strip line; `extensions/messages/README.md` states that `plain.ts` keeps the question and reply forms and that `plainText` is in `lib/plain.ts`; `docs/extensions/core-tier.md` no longer lists `last-user.input-summary`. Check: `grep -n "InputSummary" docs/extensions/contracts.md`, `grep -n "reading line" docs/extensions/contracts.md` and `grep -n "system" docs/extensions/contracts.md` each print a match; `grep -n "input strip" docs/extensions/slots.md` prints a match; `grep -l "input strip" extensions/messages/README.md extensions/subagents/README.md extensions/workspaces/README.md extensions/automations/README.md` lists all four files; `grep -n "plain.ts" extensions/messages/README.md` shows the question and reply forms and `lib/plain.ts`; `grep -n "last-user" docs/extensions/core-tier.md` prints nothing.
- [x] #17 In the branch preview in dark and light themes at desktop and 390 px width, the strip keeps the approved look and place: below the pinned prompt card, 32 px high on desktop, 34 px high and edge to edge at 390 px, the label and text on one line with an ellipsis, as in `../assets/ULT-147/mock.png` and `../assets/ULT-147/mock-light.png`. Check: screenshots of the branch preview in both themes and widths, compared with the approved mock and a screenshot of the base revision.
- [x] #18 With a waiting question offscreen and the strip shown, the question mark sits below the strip, clear of it, and keeps its place at the column edge or bottom, as before. Check: a preview screenshot with an offscreen waiting question and the strip shown, and the mark's position relative to the strip.
- [x] #19 In the branch preview the strip follows the turn the reader reads: at the bottom it shows the newest input; scrolled back to an older reply it shows that turn's input; above the first input it is absent; a click on the strip showing a middle input, the first input (with the start card on screen) or the newest input puts the row top 0 to 1 px below the strip bottom, and the strip keeps showing that input. Check: preview screenshots and the measured values at the bottom, at an older reply, above the first input, and for each of the three clicks.
- [x] #20 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

The strip pinned at the top of the transcript shows the newest input of the conversation, from the `last-user` extension. When the reader scrolls back to an older reply, the newest input is below the view, so the strip hides and says nothing about the turn that the reader is reading. The strip is an optional extension, so it cannot read the core transcript's rows and must import the UI contracts of `messages` and `subagents`.

**Why:** In the user's words: "the feature of the last message is too literal the last message... what I would like for it to be is that the bubble is for the previous message. And to be fair, I think we overcomplicated it by making it an extension. Who owns the conversation and the different parts of the chat? So it might be worth either moving it to that and making it part of the core design." Success: the strip shows the input of the turn you are reading, and the core conversation view owns it.

### Outcome

The core transcript renders the strip below the pinned prompt card. It shows the input of the turn at the top of the reading area: the last input whose row top has reached the reading line below the pinned stack, as a scroll-spy header does. A click jumps to that input. Source extensions provide their rows through one core web point.

### Approach

The strip moves from `extensions/last-user/` into `web/src/app/` and its extension is deleted, so the strip is always on in every transcript. The core transcript already has the rows, the scroll and the `ultimate:reveal-entry` jump. The strip takes no state or setting. It keeps the approved look and place from ULT-147: below the pinned prompt card and before the offscreen-question marks, a 32 px row on desktop and 34 px edge to edge on a phone, with the label and one line of text cut with an ellipsis, the full text in the button's `title`, the muted up arrow, and the same label and text classes as today. The approved look is in the attached images `mock.png` (dark) and `mock-light.png` (light).

![Approved look](../assets/ULT-147/mock.png)
![Approved look in light theme](../assets/ULT-147/mock-light.png)

Selection: the strip uses a reading line at the bottom of the pinned top stack (the prompt card and, when shown, the strip). It shows the last input entry of the shown conversation whose row top is at or above that line. An input is an entry that `isInput` in `lib/entries.ts` counts, except a `pi.user` entry with no user message. The strip hides when no input has reached the line. So at the bottom the newest input shows; scrolled back to an older reply, that turn's input shows; with the first input's row still below the line, the strip hides. An input with no row in the view, or whose row has no height, such as a folded background input in a compact transcript, is skipped. The strip follows scroll and resize. This is the standard scroll-spy rule with a sticky header: a click on the strip reveals the shown input's row at the reading line, directly below the strip, and the strip keeps showing that input. The reveal hold measures the same pinned stack height as the reading line.

Content: the core web SDK declares the input summary point `InputSummary` (`ultimate.inputSummary`) and its type `InputLine`: a `label`, a `text`, and an optional tint of `fill`, `edge`, `tone` and `icon`. A line with no tint uses the neutral row. The core renders a `pi.user` entry itself: label `You` in the neutral row, with its words, `/skill:name request` for a skill input, or an attachment count. For any other input, the strip shows the line a provider returns for that entry. Without a line it shows the neutral `system` row with the first line of the input's model message, without Markdown marks.

Providers (Web point pattern):
- `messages` provides a line for `board.message` and `board.reply`: `You` in the neutral row for a message from the user, and the sender address, accent fill, hairline edge, colored label, 14 px mail icon and plain words for a message from another conversation.
- `subagents` provides a line for `subagents.instruction` and `subagents.report`: the sender, brand fill and edge, colored label, 14 px bot icon and plain body.
- `workspaces` and `automations` provide the same lander and automation lines as today, now with the contract from the core SDK.

`plainText` moves from `extensions/messages/plain.ts` to `lib/plain.ts`, as a core helper for the `system` row. Its callers in `messages`, `questions` and `automations` import it from `lib/plain.ts`.

### Scope

**Size:** one branch. The strip moves to the core web app; four extensions provide lines through a core web point; `last-user` is deleted.

**Follow-up tasks:** none.

**Non-goals:**
- Do not change which entries count as inputs.
- Do not keep an extension switch or a setting for the strip.
- Do not change the pinned prompt card or the offscreen question marks; the strip only sits before them so they stay clear.
- Do not show the full text inside the strip; the button's `title` keeps the full one-line text before the ellipsis.
- Do not add a provider for watchdog, process, pause or wake inputs: they keep the neutral `system` row.
- Do not give a folded background input in a compact transcript a row of its own: an input without a row in the view is skipped.
- Do not keep a re-export of `plainText` in `messages` for old callers: update the callers.
- Do not change `docs/architecture/core-and-extensions.md`.
- Do not add stored state, a setting, a server facet, an action or a durable event.

**Files:**
- `web/src/app/`: the core strip, the reading-line selection across the transcript rows, the rendering of a `pi.user` entry and the `system` fallback, and its place in the pinned top stack below the prompt card and before the offscreen-question marks.
- `web/src/sdk/`: the `InputSummary` point and the `InputLine` type, exported from the SDK.
- `lib/plain.ts`: `plainText` moved from `messages`.
- `extensions/messages/`: the provider lines for `board.message` and `board.reply`; remove `plainText` from its plain helper and UI contract; update its own imports; its README names the strip line it provides and no longer says `plain.ts` holds the one-line text.
- `extensions/subagents/`: the provider lines for `subagents.instruction` and `subagents.report`; its README names the strip line it provides.
- `extensions/workspaces/`: the lander provider line, using the core SDK contract; its README names the strip line it provides.
- `extensions/automations/`: the fire provider line, using the core SDK contract; import `plainText` from `lib/plain.ts`; its README names the strip line it provides.
- `extensions/questions/`: import `plainText` from `lib/plain.ts`.
- `extensions/last-user/`: delete the extension.
- `docs/extensions/contracts.md`: the core `InputSummary` point, the `InputLine` shape, its providers, the reading-line rule and the `system` fallback.
- `docs/extensions/slots.md`: the strip's place, look, line cuts, title and click rule.
- `docs/extensions/core-tier.md`: remove `last-user.input-summary` from the web point list.

### Decisions

1. Selection rule: standard scroll-spy with a reading line at the bottom of the pinned stack. The strip shows the last input whose row top is at or above the line; it hides when no input has reached the line; a click jumps to the shown input and keeps showing it, with its row directly below the strip. [user]
2. Ownership and place: the core transcript renders the strip below the pinned prompt card, in every transcript, and `extensions/last-user` is deleted; the strip has no extension switch. [user]
3. Contract boundary: the input summary contract lives in the core web SDK; `messages`, `subagents`, `workspaces` and `automations` provide lines for their entries; the core renders `pi.user` itself. [user]
4. `plainText`: move it to `lib/plain.ts` as a core helper and update its callers in `messages`, `questions` and `automations`; `docs/architecture/core-and-extensions.md` stays unchanged. [user]
5. Documentation: `docs/extensions/contracts.md`, `docs/extensions/slots.md`, the four provider READMEs, and `docs/extensions/core-tier.md`. [user]
6. Look: keep the approved look and place of ULT-147; it does not change. [user]

### Choices I made

- The button's accessible name becomes `Jump to the input` instead of `Jump to the last input`: the strip can now show an older turn's input.
- `InputLine` takes an optional tint so `messages` can return the neutral `You` row; a line without a tint renders the neutral row.
- The reading line sits at the bottom of the pinned stack, and a row counts as reached when its top is at or above the line, with a 1 px tolerance below it for rounding: this is the scroll-spy rule with a sticky header, and it keeps the clicked input current.
- The click still emits `ultimate:reveal-entry`: the transcript already handles that event, including paged-in history, folded runs, stopping follow and the hold at the reading line.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #290405. Decision (user, message 2859): the scope is right. Move the strip into `web/src/app/` below the pinned prompt card, delete `extensions/last-user`, declare the input summary contract in the core web SDK with `messages`, `subagents`, `workspaces` and `automations` providing lines for their entries, and let the core render `pi.user` entries and the neutral `system` fallback. The user also confirmed moving `plainText` to `lib/plain.ts` and updating its callers in `messages`, `questions` and `automations`.

Refinement in progress, #290405. Decision (user, message 2872; replaces the earlier rule detail that a row is selected only when it is wholly above the top of the view): the strip uses the standard scroll-spy rule with a reading line at the bottom of the pinned top stack. It shows the last input whose row top is at or above that line. It hides when no input has reached the line. A click jumps to the input the strip shows; its row lands at the reading line, directly below the strip, and the strip keeps showing that input. This resolves the refinement review finding that, with the earlier rule, the strip would show the previous input after a click and the jumped row would land below the strip. The old click behavior (hide the strip first, row directly below the prompt card) is replaced by this standard behavior.

Refinement in progress, #290405. Decision (user, message 2874; resolves the review finding that moving `plainText` conflicts with the helper-ownership rule): move `plainText` to `lib/plain.ts` as a core helper and update its callers; this is core behavior, not an extension change. Do not change `docs/architecture/core-and-extensions.md`.

Refinement in progress, #290405. Decision (user, message 2877; resolves the review finding that deleting `extensions/last-user/README.md` removes the only record of the strip): document the strip in four places. `docs/extensions/contracts.md` holds the `InputSummary` point, the `InputLine` shape, its providers, the reading-line rule and the neutral `system` fallback. `docs/extensions/slots.md` holds the strip's place, look, line cuts, title and click rule. The README of each provider (`messages`, `subagents`, `workspaces`, `automations`) names the strip line it provides. `docs/extensions/core-tier.md` drops `last-user.input-summary`.

Refinement in progress, #290405. Second refinement review (after the scope change) findings and draft fixes: (1) Selection boundary: a row counts as reached when its top is at or above the reading line, with a 1 px tolerance below it; a zero-height row counts as no row; criteria 1 to 3 and Choices. (2) Criterion 4: the fast test proves the click emits the event, uses the accessible name and keeps the strip shown; the row landing at the line is proved by criterion 19. (3) Criterion 19 names three clicks (a middle input, the first input with the start card on screen, the newest input), each with the strip present and the row top 0 to 1 px below the strip bottom. (4) Criterion 14 uses `grep -nE "function plainText|export .*plainText" extensions/messages/ui.tsx extensions/messages/plain.ts` (no output) and drops the route suite check. (5) Criterion 16 checks fixed phrases: `InputSummary`, `reading line` and `system` in contracts.md; `input strip` in slots.md and the four provider READMEs; `last-user` absent from core-tier.md. (6) Criterion 13 asserts no `data-extension-error`. (7) Criterion 17 drops the class claim and compares preview screenshots with the mock and the base revision. (8) Criteria 7 to 11 test each provider in its own extension's provider test; criterion 13 is the combined strip test. (9) Documentation gap fixed: `extensions/messages/README.md` no longer says `plain.ts` holds the one-line text; the Files list and criterion 16 record the correction. (10) Too much removed: the `data-ui` rename choice, the route suite check and the repeated look non-goal. Gap 4 (where the core strip sits between the order-0 prompt card and the order-1 marks) is left to the implementer's mechanism; criteria 17 and 18 check the result.

Approved by the user on 2026-12-18 in #290405, with Approve and request implementation.

Rejected: showing the second-newest input wherever the view is, because the user chose the input of the turn you are reading.
Rejected: keeping the strip as an extension, because the user asked to make it part of the core design.
Rejected: hiding the strip until the reader scrolls after a click, because the user chose the standard scroll-spy rule where the clicked input stays shown.
Rejected: keeping `plainText` in `messages` with a second core helper, because the user chose to move `plainText` as a core helper.
Rejected: documenting only in `contracts.md` and `core-tier.md`, because the user chose contracts, slots, the provider READMEs and core-tier.

Refinement review report shown with the approved draft (independent review in two passes, after the scope change):
- No check after landing. Every criterion is proved by a fast test or a preview observation before submission.
- Changed behavior: criterion 1 asserts the second input's text where the old strip shows the newest input. Regression checks are criteria 6 to 13, written against the moved code and its providers.
- Preview: criteria 17 to 19 use the branch preview and check the look, the offscreen mark and the scroll-spy behavior with three clicks.
- Documentation check: `docs/extensions/contracts.md`, `docs/extensions/slots.md`, `docs/extensions/core-tier.md`, and the READMEs of `messages`, `subagents`, `workspaces` and `automations` are in Files with criterion 16. `docs/architecture/core-and-extensions.md` stays unchanged by the user's decision. The Web point pattern in `docs/architecture/patterns.md` already covers the core point, so no pattern changes.
- Selection rule after a click: User decision (message 2872): standard scroll-spy with the reading line at the bottom of the pinned stack. Criteria 1, 4 and 19 and Decision 1 reflect it.
- `plainText` against the helper rule: User decision (message 2874): move it as a core helper; no change to `docs/architecture/core-and-extensions.md`. Decision 4 and criterion 14.
- Where the strip is documented: User decision (message 2877): contracts, slots, provider READMEs and core-tier. Decision 5 and criterion 16.
- `plainText` had no criterion: Fixed. Criterion 14.
- Removal check used `rg`, and `data-ui="last-user-pin"` stayed: Fixed. Criterion 15 uses `grep`; the hook name no longer keys off `last-user`.
- Docs checks were vague: Fixed. Criterion 16 uses fixed phrases and commands.
- Offscreen-question marks could overlap the strip: Fixed. Criteria 16 and 18; the strip sits before the marks in the pinned stack.
- The old "at the bottom is the newest input" sentence: Fixed. The Approach states the scroll-spy rule and its top-of-first-input case.
- Criteria merged or trimmed: Fixed. Criteria 2, 3 and 13; Approach no longer names `<AllProvided>`.
- Boundary at the reading line and rounding: Fixed. 1 px tolerance and the 0.5 px test in criteria 1 and 2; zero-height row in criterion 3.
- The click landing is preview-only: Fixed. Criterion 4 proves the event and the shown strip; criterion 19 proves the row position for three clicks, including the first input with the start card.
- Provider criteria too large: Fixed. Criteria 7 to 11 test each provider; criterion 13 tests the four together.
- `messages` README line about `plain.ts` becomes false: Fixed. Files entry and criterion 16.
- Screenshot cannot show class names: Fixed. Criterion 17 compares screenshots with the mock and the base revision.
- Excess detail: Fixed. Removed the `data-ui` choice, the route suite check and the repeated look non-goal.

Milestone change approved with the draft: added m-6 Conversation improvements. No dependency changes.

Implementation, commits eb898ed78, 0882c6b7e, 36c3b1dd6 (tip 36c3b1dd646a7e8c81fcc45cf2358ee72c34fcb3).

Diff from the approved plan:
- Slot now takes optional below/from order bounds and slotItems keeps each item's order. The core exports TranscriptPins from web/src/app/input-strip.tsx and renders transcript.top items below order 1, then the input strip, then items from order 1 (the offscreen-question marks).
- The reveal move is a pure helper web/src/app/reveal.ts (revealMove), used by the transcript hold; it measures the current pinned stack and drops the prompt card only when the top of the transcript cannot clear the full stack, and lands 0.5 px inside the reading line so scroll rounding leaves the row below it.
- The strip's data-ui value is input-strip, so no code or doc names last-user.
- Added fast tests for the reveal helper, Slot order bounds and TranscriptPins placement; extended plainText tests with Markdown edge cases found by mutation testing. No scope change.

Acceptance evidence:
1. test/web/input-strip.test.ts "shows the last input whose row top reached the reading line..." passes: with rows id1 top40, id3 top100 (line), id5 top140 -> shows Second input (not First/Newest); id5 top90 -> Newest; id5 top100, 100.5, 101 -> Newest. Run after change: pass.
2. Same file "hides the strip when no input row reached..." rows at line+1.5 and line+100 -> no data-ui="input-strip". Pass.
3. Same file "skips an input with no row or with a zero-height row": newest row removed, then height 0 -> Older input shown. Pass.
4. Same file "asks the transcript to reveal the shown input on a click and keeps showing it": aria-label Jump to the input; click emits ultimate:reveal-entry {conversationId:7, entryId:3}; strip still shows Shown input, not Newer input. Pass.
5. Same file "keeps the full one-line text in the title, before the ellipsis": long Markdown board message -> title and text node hold the full plain one-line text without marks. Pass.
6. Same file "renders a typed user input in the neutral row...": no extension records; You in the neutral row (border-border/80 bg-secondary/80), plain words, /skill:review check this change, 1 image, 2 files, no source icons. Pass.
7. extensions/messages/test/web/input-strip.test.ts "provides the neutral You line...": user board.message -> You, plain words, data-tint="none", no mail/accent. Pass.
8. Same messages test "provides the sender address...": standing @ultimate, board.reply #14 (title, #14), remote Ultimate; accent fill/edge/name, 14 px lucide-mail icon, plain words. Pass.
9. extensions/subagents/test/web/input-strip.test.ts "provides the sender, brand tint, bot icon and plain body...": report scout #31; instruction @ultimate #43; brand fill/edge/text-brand and class lucide-bot size-3.5 shrink-0 text-brand; plain body. Pass.
10. extensions/workspaces/test/web/input-strip.test.ts "provides the lander line...": label lander; landed, push-failed and failed headlines; bg-success/warning/error fill, border-*/25 edge, text-*, check/triangle-alert/x icons size-3.5. Pass.
11. extensions/automations/test/web/input-strip.test.ts "provides the fire line...": name Daily checks; fired: Run the test suite.; no text -> fired only; success fill/edge/tone and inline-block size-1.5 shrink-0 rounded-full bg-success dot. Pass.
12. test/web/input-strip.test.ts "shows the neutral system row...": watchdog.quiet with Markdown and lander report without workspaces -> system, first line without marks, neutral classes, no mail/bot/check/text-brand/success. Pass.
13. Same file "renders each source through the four installed providers...": real messages, subagents, workspaces and automations providers; board.message, subagents.report, lander report, automations.fired all render their line and no data-extension-error. Pass.
14. test/plain.test.ts (9 tests) passes with the former cases plus added edge cases. grep -nE "function plainText|export .*plainText" extensions/messages/ui.tsx extensions/messages/plain.ts prints nothing (exit 1). extensions/messages/test/plain.test.ts (5 question/reply tests) passes.
15. extensions/last-user removed; grep -rn "last-user" extensions web lib shared docs test prints nothing (exit 1).
16. grep checks: contracts.md matches InputSummary (lines 170/176), reading line (189/190), system (186); slots.md matches "input strip" (line 50); grep -l "input strip" lists messages, subagents, workspaces, automations READMEs; messages README plain.ts lines 222/224 name question/reply forms and lib/plain.ts; core-tier.md grep last-user prints nothing.
17. Preview branch conversation #61 (server on 4799 from this worktree), screenshots attached: dark/light desktop and 390 px phone. Desktop strip box y122..154 (32 px); phone strip x0 width390 height34 edge to edge; one line with ellipsis, full text in title, muted arrow; compared with ULT-147 mock.png/mock-light.png and the base-revision screenshot assets/ULT-158/ULT-158-base-dark-desktop.png (base strip top122 bottom154 height32). Screenshot names: ULT-158-dark-desktop-bottom.png, -light-desktop-bottom, -dark-phone-bottom, -light-phone-bottom, -base-dark-desktop.
18. Offscreen waiting question with strip shown at bottom: mark aria "A question awaits your reply above", rect top170 bottom198; pinned stack bottom158 and strip button bottom154 -> mark 12 px below the pinned stack, 16 px below the button, at the column's left edge (x428..456, reading column starts x468); screenshots ULT-158-dark-desktop-bottom.png (dark) and -light-desktop-bottom.png.
19. Preview measurements (row top minus pinned-stack bottom = reading line; the strip button bottom is 4 px above the reading line from the approved 4 px bottom padding):
- bottom (scrollTop 3438): strip shows newest input "Seventh turn..." (newest row top -579.5).
- older reply (scrollTop 1301, Fourth input row top 100.25): strip shows Fourth turn.
- above first input (scrollTop 0): strip absent.
- click middle (Fourth): row top 158.25 vs pinned bottom 158, diff 0.25; strip stays Fourth; screenshot ULT-158-dark-desktop-click-middle.png.
- click first (First, start card intersects the view after click, prompt hidden, scrollTop 26): row top 120 vs pinned bottom 120, diff 0; strip stays First; screenshot ULT-158-dark-desktop-click-first.png.
- click newest (Seventh): row top 158.5 vs pinned bottom 158, diff 0.5; strip stays Seventh; screenshot ULT-158-dark-desktop-click-newest.png.
Also attached: ULT-158-dark-desktop-top.png (top, no strip), ULT-158-dark-desktop-older.png.

Mutation (changed ranges from pnpm test:mutation:ranges bb27c7705 HEAD, incremental report reports/):
- web/src/app/input-strip.tsx 136 killed, 0 survived, 0 no coverage; reveal.ts 18 killed, 0/0; boundary.tsx 26 killed, 0/0; registry.ts 5 killed, 0/0; types.ts no mutants.
- lib/plain.ts: 108 killed, 5 equivalent survivors, 0 no coverage: heading/list trailing \s+ vs \s (lines 12, 14), blank-line trim condition (line 33 true and text without trim), and code.trim() (line 42): the final whitespace collapse and trim normalize each difference in output.
- extensions/automations/web.tsx 4 killed, subagents 17 killed, workspaces 2 killed; messages/web.tsx 27 killed and 3 equivalent survivors at line 153: origin && origin.from !== 'user' ? origin.from : 'user' and the two 'user' literals all pass the same accent id for every branch (the non-message path returns undefined).
- transcript.tsx changed lines have no mutants.
- --force was not needed for the later runs; each covering test set was passed with --testFiles.

Evidence limits: the base-revision preview server's workspaces server facet failed to load from the temporary worktree node_modules link, which does not affect the strip comparison; the base screenshot shows the old last-user strip at the same box as this branch. All fast tests are new or extended and pass after the change; the core strip tests cannot run on the base revision because the core strip did not exist there.

Review, #297425, range bb27c7705cdc33d61c6cf1f3e65336d0f3b4e862..36c3b1dd646a7e8c81fcc45cf2358ee72c34fcb3: APPROVED
- [P3] Equivalence proof missing for 8 survivors, lib/plain.ts:12/14/33/42 and extensions/messages/web.tsx:153: fixed in b44574e (exact mutants applied by hand with covering test runs recorded in the commit message)
- [P3] Brittle useCallback dependency assertion, test/web/input-strip.test.ts: input-strip now passes an inline subscribe closure as place.tsx did; test asserts the subscription behavior only: fixed in b44574e
- [P3] Scroll cost of entries.toReversed() and per-input querySelector, web/src/app/input-strip.tsx:75: no change: no criterion names a long transcript, and this is the simple reading-line rule
- [P3] Hysteresis from the strip height: fixed in b44574e (docs/extensions/contracts.md now notes the reading line includes the shown strip)
- [P3] Criterion 19 edge wording: user decision: none; task notes record that the reading line is the pinned-stack bottom and the button bottom is 4 px above it from the approved mock padding
Decisions: none

Review follow-up, #297425, range 36c3b1dd646a7e8c81fcc45cf2358ee72c34fcb3..b44574e94acb78a12a2e81f0976fed1a5c60d9c3: APPROVED (whole reviewed range bb27c7705..b44574e9)
- [P3] Equivalence proof missing: fixed in b44574e; exact mutants and hand runs recorded in the commit message
- [P3] Brittle useCallback dependency test: fixed in b44574e
- [P3] Hysteresis note: fixed in b44574e
- [P3] Scroll cost: open, accepted; no criterion on long transcripts
- [P3] Criterion 19 edge: accepted by task notes
- [P3] Subscribe recreated per render (N1): no change, accepted with the scroll cost; the inline closure mirrors the old place.tsx, and the snapshot value does not change so it cannot loop
Decisions: none

Scope approval (user, message 2898, 2026-12-18): added tsconfig.web.json to the task's files. The web type-check project lists each lib/ file that web code imports; without lib/plain.ts in its include list pnpm check fails with TS6307. tsconfig.web.json now includes lib/plain.ts.

Formatting commit 377dce9f6: pnpm exec vp fmt on the 9 files pnpm check reported unformatted; no behavior change. pnpm check now passes (format, lint, types, deps, Pi couplings). Mutation rerun after formatting: web/src/app/input-strip.tsx 135 killed, web/src/app/reveal.ts 19 killed, 0 survived, 0 no coverage.

Review follow-up, #297425, range b44574e94acb78a12a2e81f0976fed1a5c60d9c3..377dce9f6a5e61186f8731ddcc4e376135992cfe: APPROVED (whole reviewed range bb27c7705..377dce9f6). Formatting only; no new findings; P3-1, P3-2, P3-4 fixed; P3-5 closed by notes; P3-3 and N1 accepted as non-blocking.

Lander test failure fixed in 12e711d68: the full fast-suite check exposed two stale fixtures for the contract change:
- extensions/sidebar/test/web/composed.test.ts @/sdk mock now includes InputSummary, so workspaces/web.tsx loads.
- test/agent-core-fixture.ts copies lib/plain.ts (foundation.lib), so messages loads in the agent-core fixture.
pnpm test --run extensions/sidebar/test/web/composed.test.ts test/agent-core.test.ts: 11 tests pass (6 + 5); vp check --no-fmt on both files passes.

Review follow-up, #297425, range 377dce9f6a5e61186f8731ddcc4e376135992cfe..12e711d687a4ffbd650f86bf3301f84f8fc98057: APPROVED (whole reviewed range bb27c7705..12e711d68). Fixture changes correct and complete; no new findings; earlier P3 statuses unchanged.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-18T02:10:02Z

---

Landing audit #297763 checked b44574e: blocked.
- Criterion 1: met. test/web/input-strip.test.ts 'shows the last input whose row top reached the reading line...' asserts Second input with rows at 40, 100 (line) and 140, Newest input with the newest row at 90, and Newest input with the newest row at the line, 0.5 px and 1 px below it. The notes record the run as passing.
- Criterion 2: met. test/web/input-strip.test.ts 'hides the strip when no input row reached the reading line' puts the rows at line+1.5 and line+100 and asserts no data-ui="input-strip".
- Criterion 3: met. test/web/input-strip.test.ts 'skips an input with no row or with a zero-height row' removes the newest row and then sets its height to 0; the test asserts the older input both times.
- Criterion 4: met. test/web/input-strip.test.ts 'asks the transcript to reveal the shown input on a click and keeps showing it' asserts aria-label="Jump to the input", the ultimate:reveal-entry payload {conversationId: 7, entryId: 3}, and that the strip still shows Shown input.
- Criterion 5: met. test/web/input-strip.test.ts 'keeps the full one-line text in the title, before the ellipsis' renders a long Markdown board.message and asserts title="<one line>", the same text node, and no ** marks.
- Criterion 6: met. test/web/input-strip.test.ts 'renders a typed user input in the neutral row...' uses no extension records and asserts >You</span>, the plain words, /skill:review check this change, 1 image, 2 files and the neutral classes border-border/80 bg-secondary/80.
- Criterion 7: met. extensions/messages/test/web/input-strip.test.ts 'provides the neutral You line for a message from the user through the inbox' asserts >You</span>, the plain words, data-tint="none" and no mail icon or accent class.
- Criterion 8: met. extensions/messages/test/web/input-strip.test.ts 'provides the sender address, accent, mail icon and words...' asserts the standing agent address, board.reply #14 with the conversation title and #14, the remote address, each accent fill, edge and tone, the lucide-mail size-3.5 icon and the plain words.
- Criterion 9: met. extensions/subagents/test/web/input-strip.test.ts 'provides the sender, brand tint, bot icon and plain body...' asserts scout #31 and @ultimate #43, bg-brand/5|border-brand/20|text-brand, the lucide-bot size-3.5 icon and the body without **.
- Criterion 10: met. extensions/workspaces/test/web/input-strip.test.ts 'provides the lander line with the outcome tone, icon and headline' asserts >lander</span>, the landed, push-failed and not-landed headlines, the success, warning and error fill, edge and tone classes, and the check, triangle-alert and x icons.
- Criterion 11: met. extensions/automations/test/web/input-strip.test.ts 'provides the fire line with the name, success tint, dot and fired text' asserts Daily checks, fired: Run the test suite., >fired</span> with no colon for a fire without text, the success classes and the size-1.5 rounded-full bg-success dot.
- Criterion 12: met. test/web/input-strip.test.ts 'shows the neutral system row for another typed input and for an input with its owner off' renders a watchdog.quiet input with Markdown and a lander report with no workspaces provider; it asserts >system</span>, the first line without marks, the neutral row and no mail, bot, check or text-brand class.
- Criterion 13: met. test/web/input-strip.test.ts 'renders each source through the four installed providers without an extension error' installs the real messages, subagents, workspaces and automations providers, renders board.message, subagents.report, a lander report and automations.fired, and asserts each line and no data-extension-error.
- Criterion 14: met. lib/plain.ts exports plainText and test/plain.test.ts holds 9 fast tests in the top-level test folder. The grep -nE "function plainText|export .*plainText" over extensions/messages/ui.tsx and extensions/messages/plain.ts prints nothing (exit 1). The callers in messages, questions and automations import plainText from @ultimate/lib/plain.ts, and extensions/messages/plain.ts keeps questionLine and replyOf.
- Criterion 15: met. extensions/last-user/ does not exist in the worktree. grep -rn "last-user" extensions web lib shared docs test prints no match.
- Criterion 16: met. In the worktree, docs/extensions/contracts.md matches InputSummary, reading line and system, and names InputLine, its optional tint, the four providers and the neutral system fallback. docs/extensions/slots.md holds a section 'The input strip' with the place below the prompt card and before the offscreen marks, the look, the line cuts, the title and the click rule. grep -l "input strip" lists the four provider READMEs. extensions/messages/README.md names the question and reply forms in plain.ts and plainText in lib/plain.ts. docs/extensions/core-tier.md has no last-user match.
- Criterion 17: met. The task notes record the preview screenshots of branch conversation #61 in dark and light themes at desktop and 390 px, the desktop box y122..154 (32 px), the phone box x0, width 390, height 34, edge to edge, and the comparison with the ULT-147 mock and the base screenshot. The files ULT-158-dark-phone-bottom.png and ULT-158-light-desktop-bottom.png in backlog/assets/ULT-158/ show the strip below the prompt card, on one line with an ellipsis.
- Criterion 18: met. The notes record the offscreen waiting question mark at rect top 170, bottom 198, 12 px below the pinned stack bottom 158 and 16 px below the strip button bottom 154, and name ULT-158-light-desktop-bottom.png. That screenshot shows the mark below the strip at the column edge. test/web/input-strip.test.ts 'pins the prompt card above the strip and the contributions from order 1 below it' also proves the marks render after the strip.
- Criterion 19: met. The notes record the measured preview values: at the bottom the strip shows Seventh turn; at the older reply it shows Fourth turn; at the top it is absent. For the three clicks they record row top 158.25 against pinned bottom 158 (diff 0.25), row top 120 against 120 (diff 0), and row top 158.5 against 158 (diff 0.5), each with the strip keeping that input. The named screenshots exist in backlog/assets/ULT-158/, and ULT-158-dark-desktop-click-middle.png shows the Fourth turn row directly below the strip.
- Criterion 20: met. The Review sections of #297425 in the task notes cover bb27c7705..36c3b1dd6 and the follow-up 36c3b1dd6..b44574e9, so the reviewed ranges end at the tip. No P0 to P2 finding exists. Each P3 finding has a result, and the fixed-in commit b44574e is in the range from the target to the tip.
- tsconfig.web.json: extra file. The areas of the Files list do not cover it. The change adds lib/plain.ts to the include list of the web type-check, and the task notes state no scope change for it.

---

author: landing-audit
created: 2026-12-18T02:15:04Z

---

Landing audit #297763 checked 377dce9: passed.
- Criterion 1: met. Audit #297763 checked commit b44574e. I compared git diff b44574e...377dce9f on test/web/input-strip.test.ts and web/src/app/input-strip.tsx: the commit only rewraps lines and changes no assertion for the row positions at 40, 100, 90 and line+0.5 or line+1.
- Criterion 2: met. Audit #297763 checked commit b44574e. The commit since it only reformats test/web/input-strip.test.ts; the test that places the rows below the line and asserts no strip is unchanged.
- Criterion 3: met. Audit #297763 checked commit b44574e. The commit since it only reformats test/web/input-strip.test.ts; the test that removes the newest row and sets its height to 0 is unchanged.
- Criterion 4: met. Audit #297763 checked commit b44574e. I compared the diff on test/web/input-strip.test.ts and web/src/app/input-strip.tsx: the click event payload, the aria-label and the shown input are unchanged. The event object is only rewrapped.
- Criterion 5: met. Audit #297763 checked commit b44574e. The commit since it only reformats test/web/input-strip.test.ts; the title and text assertions for the long Markdown input are unchanged.
- Criterion 6: met. Audit #297763 checked commit b44574e. The commit since it only reformats test/web/input-strip.test.ts; the assertions for You, the words, the skill form, 1 image, 2 files and the neutral row are unchanged.
- Criterion 7: met. Audit #297763 checked commit b44574e. I compared git diff b44574e...377dce9f on extensions/messages/test/web/input-strip.test.ts: the change is line wrapping only; You, the plain words and data-tint="none" are still asserted.
- Criterion 8: met. Audit #297763 checked commit b44574e. The commit since it only reformats extensions/messages/test/web/input-strip.test.ts and extensions/messages/web.tsx did not change; the assertions for the three senders, the accents, the mail icon and the words are unchanged.
- Criterion 9: met. Audit #297763 checked commit b44574e. The commit since it only reformats the provision lookup in extensions/subagents/test/web/input-strip.test.ts; the assertions for the sender, brand tint, bot icon and body are unchanged.
- Criterion 10: met. Audit #297763 checked commit b44574e. The commit since it only reformats the provision lookup in extensions/workspaces/test/web/input-strip.test.ts; the assertions for the label, the three tones and their icons are unchanged.
- Criterion 11: met. Audit #297763 checked commit b44574e. The commit since it only reformats the provision lookup in extensions/automations/test/web/input-strip.test.ts; the assertions for the name, fired, the text, the success classes and the dot are unchanged.
- Criterion 12: met. Audit #297763 checked commit b44574e. The commit since it only reformats test/web/input-strip.test.ts; the system row test for watchdog.quiet and the lander report is unchanged.
- Criterion 13: met. Audit #297763 checked commit b44574e. The commit since it only reformats test/web/input-strip.test.ts; the combined test of the four installed providers and the no data-extension-error assertion are unchanged.
- Criterion 14: met. Audit #297763 checked commit b44574e. The commit since it only reformats test/plain.test.ts and keeps all nine tests. I ran the grep again at this tip: it prints nothing on extensions/messages/ui.tsx and extensions/messages/plain.ts (exit 1).
- Criterion 15: met. Audit #297763 checked commit b44574e. No file that this criterion rests on changed. I ran the checks again at this tip: extensions/last-user/ does not exist and grep -rn "last-user" over extensions web lib shared docs test prints no match.
- Criterion 16: met. Audit #297763 checked commit b44574e. No documentation file changed since it, so the matches and the absences recorded there still hold.
- Criterion 17: met. Audit #297763 checked commit b44574e. No preview screenshot and no task note that this criterion rests on changed since it.
- Criterion 18: met. Audit #297763 checked commit b44574e. The notes and screenshots are unchanged, and the commit since it only reformats the ordering test in test/web/input-strip.test.ts.
- Criterion 19: met. Audit #297763 checked commit b44574e. The measured preview values and screenshots are unchanged, and the commit since it only reformats web/src/app/reveal.ts and test/web/reveal.test.ts with no change to the 0.5 px landing.
- Criterion 20: met. The task notes hold a new Review follow-up of #297425 with the range b44574e..377dce9f6, which covers the new tip, so the reviewed ranges end at 377dce9f6. It reports APPROVED with no P0 to P2 finding; the P3 findings are fixed, closed by the notes or accepted.

---

author: landing-audit
created: 2026-12-18T02:32:16Z

---

Landing audit #297763 checked 12e711d: passed.
- Criterion 1: met. Audit #297763 checked commit b44574e and I kept the verdict at commit 377dce9. I compared git diff 377dce9...12e711d: no test and no source file this criterion rests on changed.
- Criterion 2: met. Audit #297763 checked commit b44574e and I kept the verdict at commit 377dce9. The commit since then changes only two fixtures in other suites; the core strip test is unchanged.
- Criterion 3: met. Audit #297763 checked commit b44574e and I kept the verdict at commit 377dce9. The commit since then changes only two fixtures in other suites; the core strip test is unchanged.
- Criterion 4: met. Audit #297763 checked commit b44574e and I kept the verdict at commit 377dce9. The commit since then changes only two fixtures in other suites; the click test and web/src/app/input-strip.tsx are unchanged.
- Criterion 5: met. Audit #297763 checked commit b44574e and I kept the verdict at commit 377dce9. The commit since then changes only two fixtures in other suites; the title test is unchanged.
- Criterion 6: met. Audit #297763 checked commit b44574e and I kept the verdict at commit 377dce9. The commit since then changes only two fixtures in other suites; the typed user input test and web/src/app/input-strip.tsx are unchanged.
- Criterion 7: met. Audit #297763 checked commit b44574e and I kept the verdict at commit 377dce9. The commit since then changes only two fixtures in other suites; the messages provider test is unchanged.
- Criterion 8: met. Audit #297763 checked commit b44574e and I kept the verdict at commit 377dce9. The commit since then changes only two fixtures in other suites; the messages provider test and extensions/messages/web.tsx are unchanged.
- Criterion 9: met. Audit #297763 checked commit b44574e and I kept the verdict at commit 377dce9. The commit since then changes only two fixtures in other suites; the subagents provider test is unchanged.
- Criterion 10: met. Audit #297763 checked commit b44574e and I kept the verdict at commit 377dce9. The commit since then changes only two fixtures in other suites; the workspaces provider test is unchanged.
- Criterion 11: met. Audit #297763 checked commit b44574e and I kept the verdict at commit 377dce9. The commit since then changes only two fixtures in other suites; the automations provider test is unchanged.
- Criterion 12: met. Audit #297763 checked commit b44574e and I kept the verdict at commit 377dce9. The commit since then changes only two fixtures in other suites; the system row test is unchanged.
- Criterion 13: met. Audit #297763 checked commit b44574e and I kept the verdict at commit 377dce9. The commit since then changes only two fixtures in other suites; the four-provider test is unchanged.
- Criterion 14: met. Audit #297763 checked commit b44574e and I kept the verdict at commit 377dce9. The commit since then only adds lib/plain.ts to the copy list of test/agent-core-fixture.ts, which keeps the agent-core suite aligned with the moved helper. I ran the grep again at this tip and it prints nothing (exit 1).
- Criterion 15: met. Audit #297763 checked commit b44574e and I kept the verdict at commit 377dce9. I ran the grep again at this tip: grep -rn "last-user" extensions web lib shared docs test prints no match (exit 1), and extensions/last-user/ does not exist.
- Criterion 16: met. Audit #297763 checked commit b44574e and I kept the verdict at commit 377dce9. No documentation file changed since then; at this tip contracts.md matches InputSummary twice, slots.md holds the section 'The input strip', and core-tier.md has no last-user match (exit 1).
- Criterion 17: met. Audit #297763 checked commit b44574e and I kept the verdict at commit 377dce9. No preview screenshot and no task note that this criterion rests on changed since then.
- Criterion 18: met. Audit #297763 checked commit b44574e and I kept the verdict at commit 377dce9. The notes, screenshots and the ordering test are unchanged by the commit since then.
- Criterion 19: met. Audit #297763 checked commit b44574e and I kept the verdict at commit 377dce9. The measured preview values, the screenshots and web/src/app/reveal.ts are unchanged by the commit since then.
- Criterion 20: met. The task notes hold a new Review follow-up of #297425 with the range 377dce9f6..12e711d68, which covers the new tip, so the reviewed ranges end at 12e711d68. It reports APPROVED with no new finding and no open P0 to P2 finding.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as ce13bdf58c53282635b0d31eec01cba94c83dd1e on ulti-agent-main (#24069), 7 commits.

The branch moves the input strip into the core transcript, shows the last input whose row top reached the reading line, reads provider lines through the core InputSummary point, deletes extensions/last-user and moves plainText to lib/plain.ts. Fast web tests, doc greps and the preview screenshots with measured values prove criteria 1 to 19. The last commit updates two test fixtures for the new point and the moved helper. The recorded review of #297425 now covers the tip 12e711d68, and tsconfig.web.json rests on the scope change the user approved. The work is not landed or pushed yet.
<!-- SECTION:FINAL_SUMMARY:END -->
