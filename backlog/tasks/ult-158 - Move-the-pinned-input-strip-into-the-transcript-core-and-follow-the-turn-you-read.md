---
id: ULT-158
title: >-
  Move the pinned input strip into the transcript core and follow the turn you
  read
status: To refine
assignee: []
created_date: '2026-12-17T23:44:03Z'
updated_date: '2026-12-18T00:25:26Z'
labels: []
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

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #290405. Decision (user, message 2859): the scope is right. Move the strip into `web/src/app/` below the pinned prompt card, delete `extensions/last-user`, declare the input summary contract in the core web SDK with `messages`, `subagents`, `workspaces` and `automations` providing lines for their entries, and let the core render `pi.user` entries and the neutral `system` fallback. The user also confirmed moving `plainText` to `lib/plain.ts` and updating its callers in `messages`, `questions` and `automations`.

Refinement in progress, #290405. Decision (user, message 2872; replaces the earlier rule detail that a row is selected only when it is wholly above the top of the view): the strip uses the standard scroll-spy rule with a reading line at the bottom of the pinned top stack. It shows the last input whose row top is at or above that line. It hides when no input has reached the line. A click jumps to the input the strip shows; its row lands at the reading line, directly below the strip, and the strip keeps showing that input. This resolves the refinement review finding that, with the earlier rule, the strip would show the previous input after a click and the jumped row would land below the strip. The old click behavior (hide the strip first, row directly below the prompt card) is replaced by this standard behavior.

Refinement in progress, #290405. Decision (user, message 2874; resolves the review finding that moving `plainText` conflicts with the helper-ownership rule): move `plainText` to `lib/plain.ts` as a core helper and update its callers; this is core behavior, not an extension change. Do not change `docs/architecture/core-and-extensions.md`.

Refinement in progress, #290405. Decision (user, message 2877; resolves the review finding that deleting `extensions/last-user/README.md` removes the only record of the strip): document the strip in four places. `docs/extensions/contracts.md` holds the `InputSummary` point, the `InputLine` shape, its providers, the reading-line rule and the neutral `system` fallback. `docs/extensions/slots.md` holds the strip's place, look, line cuts, title and click rule. The README of each provider (`messages`, `subagents`, `workspaces`, `automations`) names the strip line it provides. `docs/extensions/core-tier.md` drops `last-user.input-summary`.

Refinement in progress, #290405. Second refinement review (after the scope change) findings and draft fixes: (1) Selection boundary: a row counts as reached when its top is at or above the reading line, with a 1 px tolerance below it; a zero-height row counts as no row; criteria 1 to 3 and Choices. (2) Criterion 4: the fast test proves the click emits the event, uses the accessible name and keeps the strip shown; the row landing at the line is proved by criterion 19. (3) Criterion 19 names three clicks (a middle input, the first input with the start card on screen, the newest input), each with the strip present and the row top 0 to 1 px below the strip bottom. (4) Criterion 14 uses `grep -nE "function plainText|export .*plainText" extensions/messages/ui.tsx extensions/messages/plain.ts` (no output) and drops the route suite check. (5) Criterion 16 checks fixed phrases: `InputSummary`, `reading line` and `system` in contracts.md; `input strip` in slots.md and the four provider READMEs; `last-user` absent from core-tier.md. (6) Criterion 13 asserts no `data-extension-error`. (7) Criterion 17 drops the class claim and compares preview screenshots with the mock and the base revision. (8) Criteria 7 to 11 test each provider in its own extension's provider test; criterion 13 is the combined strip test. (9) Documentation gap fixed: `extensions/messages/README.md` no longer says `plain.ts` holds the one-line text; the Files list and criterion 16 record the correction. (10) Too much removed: the `data-ui` rename choice, the route suite check and the repeated look non-goal. Gap 4 (where the core strip sits between the order-0 prompt card and the order-1 marks) is left to the implementer's mechanism; criteria 17 and 18 check the result.
<!-- SECTION:NOTES:END -->
