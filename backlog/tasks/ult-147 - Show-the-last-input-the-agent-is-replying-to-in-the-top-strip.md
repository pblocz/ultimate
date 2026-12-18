---
id: ULT-147
title: Show the last input the agent is replying to in the top strip
status: Done
assignee: []
created_date: '2026-12-17T11:37:12Z'
updated_date: '2026-12-17T14:58:27Z'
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

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The strip shows the newest input entry of the shown conversation, not only the newest typed user message. Check: a fast web test renders a typed user message, an agent message input, an assistant reply and a row from another conversation; the strip shows the agent message's label and text, not the user's earlier words.
- [x] #2 A typed user message keeps today's text: label `You`, its words, `/skill:name request` for a skill input, and a count such as `1 image` or `2 files` for attachments. Check: a fast web test renders each case and asserts the label and text.
- [x] #3 A message from the user through the inbox or an ended answer card shows label `You` and the message words in the neutral row. Check: a fast web test renders a `board.message` from the user as the newest input over an older typed user turn; the strip shows `You` and the new words, with no accent class.
- [x] #4 A message or reply from another conversation shows the sender as its message card names it, the sender's accent fill, hairline edge and 14 px mail icon, and the message words. Check: a fast web test renders a `board.message` from the default standing agent, a `board.reply` from another conversation and a `board.message` from a remote Ultimate; it asserts each address, the accent classes from the message card's accent helper, the mail icon and the words.
- [x] #5 A subagent instruction or report shows the sender as its card names it, the brand fill and edge, the 14 px bot icon and the body. Check: a fast web test renders a `subagents.report` as the newest input; it asserts the sender (agent and number), the brand classes, the bot icon and the body.
- [x] #6 A lander report shows label `lander`, its outcome tone in the fill, edge, icon and label, and the report card's landing headline. Check: a fast web test with the workspaces provider installed renders a landed, a push-failed and a failed `workspaces.lander-report`; it asserts the label, the headline and each tone's color and icon.
- [x] #7 An automation fire shows the automation's name in success, the success fill and edge, a green dot, and `fired` with `: text` when the fire has text. Check: a fast web test with the automations provider installed renders an `automations.fired` entry with text and one without; it asserts the name, `fired`, the text when present, the success classes and the dot.
- [x] #8 Any other typed input, and a lander report when its provider is not installed, shows label `system` in the neutral row and the first line of its text without Markdown marks. Check: a fast web test renders a `watchdog.quiet` input whose text has Markdown and a `workspaces.lander-report` without the provider; it asserts `system`, the first line without marks and no accent class or icon.
- [x] #9 The strip shows for any newest input while its own row is above the view, and hides while the row is in the view or the view is above it. Check: a fast web test places an agent message input's row above, inside and below the view and asserts the strip on the first case only; a separate case with no matching row asserts no strip.
- [x] #10 A click on the strip hides it and asks the transcript to reveal the newest input's row; its accessible name is `Jump to the last input`. Check: a fast web test fires the click handler for an agent message input and asserts `ultimate:reveal-entry` with the shown conversation id and that entry id; it asserts the button's `aria-label`.
- [x] #11 The button's `title` holds the full one-line text that the strip shows, before the ellipsis. Check: a fast web test renders a long agent message and asserts the title equals its full one-line text.
- [x] #12 In the branch preview in dark and light themes at desktop and 390 px width, the strip for a typed user message and for a message from another agent matches the approved mock: the user row stays the neutral `You` row; the agent row shows its 14 px mail icon, accent fill, hairline edge and colored label; the label and text stay on one line with an ellipsis; the text is readable on the fill; a row passes when it matches the mock. Check: screenshots of the branch preview at desktop and 390 px in dark and light themes, compared with `mock.png` and `mock-light.png`.
- [x] #13 In the branch preview the strip sits below the pinned prompt card, has a height of 32 px on desktop and 34 px at 390 px width, and runs edge to edge at 390 px width. Check: a screenshot shows the prompt card directly above the strip, the height at each width, and the strip at full viewport width.
- [x] #14 The extension README explains the newest input rule, each source's label, color, icon and text, the one-line label and text cuts, the unchanged show and hide rule, the click jump, the folded background case in a compact transcript, and what a source shows when its owning extension is off. Check: read `extensions/last-user/README.md`; it states each behavior.
- [x] #15 The web point list in `docs/extensions/core-tier.md` names the new input-summary point that `extensions/last-user/ui.tsx` declares. Check: read `docs/extensions/core-tier.md`; the list names that point.
- [x] #16 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

The strip at the top of a transcript shows only the newest typed user message, with the label `You` (`extensions/last-user/`). Other inputs start a turn too: a branch start, a message or reply from another agent, a subagent instruction or report, a lander report, an automation fire, a message from the user through the inbox or an ended answer card, and system inputs such as a watchdog notice or a process end. While the agent answers one of them, the strip still names the user's earlier message under `You`. The reader can think the agent is answering them. A branch the user starts from the composer is a typed user message and already shows `You`; a branch an agent starts begins with a message from that agent, which the strip misses.

**Why:** In the user's words: "I think it is only showing my own messages rather than showing the last input the agent is replying to. As an example, like branch starts or other agent messages, so it's a bit confusing when the agent might be replying to something else." Success: the strip shows the newest input the agent is answering, in the color and style of its own card, and a click goes to it.

### Outcome

The strip shows the newest input entry of the shown conversation with its source label, icon and card color, and one line of its text, while the input's own row is above the view.

### Approach

The strip finds the newest input entry of the shown conversation with the existing `isInput` rule (`lib/entries.ts`). That rule covers a typed user message and every entry that the harness placed as an input. The strip keeps its place in `transcript.top`, its show and hide rule, its click jump and no stored state.

Each source's label, icon, color and text come from its owning extension:

- a typed user message, a message from the user or an ended answer card: label `You`, the neutral row and muted label, and today's text rules; a message from the user shows its words on one line.
- a message or reply from another conversation: the message card's sender address, accent, mail icon and plain text, from the core UI contract of `messages`.
- a subagent instruction or report: the sender label and bot icon from the core UI contract of `subagents`, with a small export in `subagents`.
- a lander report and an automation fire: a small web point that `last-user` declares in its own `ui.tsx`; `workspaces` and `automations` fill it in their `web.tsx` with their own label, tone or status color, icon and text. This keeps the coding flow out of `last-user`, as `docs/architecture/core-and-extensions.md` requires.
- any other typed input, and an input whose owning extension is off: label `system`, the neutral row and the first line of its input text without Markdown marks.

The approved mock is in the attached images `mock.png` (dark) and `mock-light.png` (light), with source `mock.html`. The label is one line and cuts with an ellipsis. The input text stays foreground; the arrow stays muted. The 14 px icon sits before the label.

![Approved mock](../assets/ULT-147/mock.png)
![Approved mock in light theme](../assets/ULT-147/mock-light.png)

Mock source: [mock.html](../assets/ULT-147/mock.html)

| Newest input | Label | Color and style | Text |
|---|---|---|---|
| typed by the user | `You` | neutral row, muted label (today) | words, skill name and request, or attachment count (today) |
| user message from the inbox or an ended answer card | `You` | neutral row, muted label | the message words |
| message or reply from another conversation | the sender address, as its message card names it | message card accent: fill, hairline edge, 14 px mail icon, accent label (purple for @ultimate, conversation palette for others, violet for a remote Ultimate) | the message words |
| subagent instruction or report | the sender, as its card names it | brand fill and edge, 14 px bot icon, brand label | the body |
| lander report | `lander` | outcome tone in fill, edge, 14 px icon and label (green check landed, amber triangle push failed, red cross not landed) | the landing headline from the report card |
| automation fire | the automation's name | success fill and edge, green dot, success label | `fired`, then `: text` when present |
| any other typed input | `system` | neutral row, muted label | the first line of the input text without Markdown marks |

### Scope

**Size:** small change: one extension module, one small export in `subagents`, and two small providers.

**Non-goals:**

- Do not change the strip's place below the pinned prompt card, its show and hide rule, or its click jump.
- Do not change the 32 px desktop height or the 34 px phone height.
- Do not change the source cards, the pinned prompt card or the offscreen question marks.
- Do not add a setting, server facet, document, event or stored state.
- Do not show a strip for a folded background input in a compact transcript: its row is not in the view, so the existing show rule hides it.
- Do not relabel inputs submitted without an entry kind (`pi.user` from a watchdog retry, an update, an audit prompt or an automation's own new conversation): they keep `You` as today.
- Do not show the full text of an input inside the strip; the button's `title` holds the full one-line text that the strip shows, before the ellipsis.
- Do not add a provider for watchdog, process, pause or wake inputs: they keep the `system` row.

**Files:**

- `extensions/last-user/`: the newest-input rule, source labels, colors, icons, text, the input-summary point in its `ui.tsx`, and README.
- `extensions/subagents/ui.tsx` and `extensions/subagents/messages.tsx`: export the agent input card's sender label.
- `extensions/workspaces/web.tsx`: fill the point with the lander report's tone, icon, label and headline.
- `extensions/automations/web.tsx`: fill the point with the automation fire's label, dot, color and text.
- `docs/extensions/core-tier.md`: add the new input-summary point to the web point list.

### Decisions

1. The strip shows the newest input entry of the shown conversation, not only typed user messages. [user]
2. The source label names where the input came from, with the same words as the source card: `You`, the sender address, the sender, `lander`, the automation's name, or `system`. [user]
3. The strip takes the source card's color and style: fill, hairline edge, 14 px icon and colored label; `You` and `system` keep the neutral row. [user]
4. The approved mock shows the ten cases and the label and color table in dark and light themes. [user]
5. Core sources reuse the core UI contracts of `messages`, `conversations` and `subagents`; the lander report and the automation fire come through a small web point that `last-user` declares and `workspaces` and `automations` fill. [user]

### Choices I made

- Read the newest input with the existing `isInput` rule: it is the system's single definition of an entry that starts a turn, so the strip cannot miss a kind or count a note or write.
- Use the web point pattern of `docs/architecture/patterns.md` for the lander and automation sources, and share the core helpers through their owners' UI contracts: each owner keeps its words, colors and icons, and `last-user` does not import the coding flow. No design document changes.
- Show a message or answer-card text through the messages extension's plain text form: a Markdown message reads on one line without its marks, as the Inbox rows do.
- Use the entry's model input as the text of a `system` row, and show only the kind's status word when an input has no body (for example `fired` for an automation without text).
- Hide the strip when no row of the newest input is in the page, as today: a folded background input in a compact transcript stays out of the strip.
- Keep the neutral `You` row as today: the user's typed message has no colored sender label, and the approved strip already shows `You` in muted grey.
- Cut the label to one line with an ellipsis: a long conversation title or automation name must not squeeze the input text.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #274275. Decision (user, message 2683): the strip's labels take the colors and labels of the source cards. The user said the first mock is more or less what they want and asked to align the colors and labels. Updated mock: labels colored from their source card (message sender accent from accentOf/useAccentOf, including purple for @ultimate, palette for other conversations and violet for a remote Ultimate; subagent sender in brand like its bot icon; lander in the report outcome tone green/amber/red with label `lander`; automation name in success green like its dot and fired word; `You` keeps today's muted grey; `system` stays muted). The mock is at /home/node/refine/ULT-147/mock.html with mock.png and mock-light.png. Draft proposal: the strip finds the newest input entry of the shown conversation with the shared isInput rule (pi.user or a typed input entry), shows the source label and one line of text, and keeps its place, sizes, show/hide rule, click jump and no stored state.

Refinement in progress, #274275. Decision (user, message 2687 and his screenshot of the agent message card): the strip takes the source card's color and style, not only a colored label. For a message or reply from another conversation: the message card accent fill and hairline edge, a 14 px mail icon and the sender address in the accent color (purple for @ultimate, the conversation palette for other conversations, violet for a remote Ultimate). For a subagent instruction or report: brand fill and edge, the 14 px bot icon and label. For a lander report: outcome tone fill, edge, icon and label (green check landed, amber triangle push failed, red cross not landed). For an automation fire: success fill, edge, green dot and label, with the automation name and fired. The You and system labels keep the neutral row. Row height stays 32/34 px, text foreground, arrow muted. Updated mock at /home/node/refine/ULT-147/mock.html with mock.png (dark) and mock-light.png (light).

Refinement in progress, #274275. Decision (user, messages 2694 and 2698): the strip gets each source's label, color, icon and text by reusing the owner's UI contract where the owner is core (messages, conversations, subagents), and through a small web point declared in `extensions/last-user/ui.tsx` for the lander report and the automation fire, filled by `workspaces/web.tsx` and `automations/web.tsx`. This follows the flow rule of docs/architecture/core-and-extensions.md and the web point pattern of docs/architecture/patterns.md. My earlier option A suggested direct imports of workspaces' and automations' helpers; I corrected it before approval because `last-user` may not import the coding flow. No design document changes.

Refinement in progress, #274275. Refinement review findings and draft fixes: (1) Criterion 2: removed the base-revision clause; the test is a regression guard because the test file changes with the module. (2) Criterion 12: rewritten to the preview states that can exist (typed user message and a message from another agent), with 'matches the mock' as the pass state; other sources are proved by fast tests 4 to 8. (3) Criterion 4: added the remote-Ultimate case and asserts the accent classes from the message card's accent helper. (4) Criteria 10, 11 and 13: click and aria-label, title, and layout split; the preview click result is dropped because the fast event test covers the click and the reveal path is unchanged. (5) Text source for `system` and inputs without body text: recorded in Choices I made. (6) Branch start: clarified that a user-started branch is a typed message (`You`) and an agent-started branch is a message from its starter. (7) Compact transcript: kept as a non-goal and listed on the approval card. (8) Review criterion: kept as required by the refine-task skill for a task that changes source. (9) Excess detail: removed repeated row heights and helper names from the Approach; the Files list names areas without tests; criterion 8 names one kind.

Refinement in progress, #274275. Documentation check fix: `docs/extensions/core-tier.md` lists the current web points, so it is in the Files list, and criterion 15 checks that it names the new input-summary point from `extensions/last-user/ui.tsx`. `extensions/last-user/README.md` is in Files with criterion 14. No other document mentions the strip; the flow rule and the web point pattern in `docs/architecture/core-and-extensions.md` and `docs/architecture/patterns.md` cover the chosen approach without a change.

Approved by the user on 2026-12-17 in #274275.

Rejected: a web point in a core extension filled by every source, because it touches five or six extensions, adds a core contract and a doc entry for one strip; the user chose to reuse the core UI contracts and a small point declared by `last-user` for the lander and automation sources.
Rejected: direct import of the workspaces and automations helpers, because `last-user` may not import the coding flow (`docs/architecture/core-and-extensions.md`); the lander report and automation fire come through the small web point.

Refinement review shown with the approved draft (independent review, `refinement-review` in #274275):
- Criterion 2 base-revision clause: Fixed. The clause is removed; criterion 2 is a fast web test of the label and text for each typed user case, as a regression guard.
- Criterion 11 preview matrix and contrast: Fixed. Moved to criterion 12; it names the states the preview can show (a typed user message, a message from another agent), with `matches the mock` as the pass state; the other sources are proved by criteria 4 to 8.
- Criterion 4 remote case and literal classes: Fixed. Criterion 4 adds a `board.message` from a remote Ultimate and asserts the accent classes from the message card's accent helper.
- Criteria 10 and 12 mixed checks: Fixed. Criterion 10 is the click and accessible name; criterion 11 is the title; criterion 13 is the layout; the preview click result is dropped because the fast event test proves the click and the reveal path is unchanged.
- Recorded code review criterion: No change. Required by the refine-task skill for a task that changes source.
- Design mechanism: User decision (messages 2694 and 2698): the adjusted option A, recorded in Decision 5 and the Files list; no design document changes.
- Branch start label: No change; clarified. `extensions/lineage/server.ts` submits a user-started branch prompt as `pi.user` (label `You`); `extensions/lineage/branch.ts` sends an agent-started branch a message from its starter (sender label).
- Compact transcript folded input: Kept as a non-goal; the approved mock and the approval card state it.
- Accessible name: Fixed. Criterion 10 asserts `aria-label="Jump to the last input"`.
- Text source for `system` and inputs without body text: Fixed in Choices I made (the entry's model input; the kind's status word, such as `fired`).
- Excess detail (Approach and Choices repeats, repeated row heights, `tests` word in Files, Criterion 8 alternative): Fixed. Helper names and repeated heights are removed; heights remain in Non-goals and criterion 13; Files names areas without tests; criterion 8 names `watchdog.quiet` and adds the no-provider lander case.
- Documentation check: Fixed. `extensions/last-user/README.md` is in Files with criterion 14; `docs/extensions/core-tier.md` is in Files with criterion 15; the flow rule and the web point pattern already hold the approach.

Implementation, commit c41fe6894d1c6f6188eaec9f8a151bb18deb7bff:

Summary: extensions/last-user now finds the newest input entry with the shared isInput rule and renders each source's label, tone, icon and one-line text: typed user (You, neutral, today's pinText), user board message (You, neutral, plain words), board message/reply from another conversation (Address, useAccentOf fill/edge/label, 14 px mail icon, plainText), subagent instruction/report (AgentSender, brand fill/edge, 14 px bot icon, plainText), lander report and automation fire through the new last-user.input-summary web point filled by workspaces/web.tsx and automations/web.tsx, and every other typed input or a source whose owning extension is off through the neutral system row with the first line of its model input without Markdown marks. The click now uses aria-label Jump to the last input; the label truncates at 150 px (120 px phone), the text keeps one line with an ellipsis, and the title holds the full one-line text.

Drift from the approved Files list: extensions/workspaces/log.tsx now exports headline and toneOf so workspaces/web.tsx reuses the report card's exact headline and tone; no behaviour change there. Test files in extensions/workspaces/test/web/facet.test.ts, extensions/automations/test/web/facet.test.ts, extensions/sidebar/test/web/composed.test.ts and test/web/standing-names.test.ts were updated for the new exports/provider and the AgentSender/inbox card title. Everything else is in the approved files.

Acceptance evidence (fast web tests in extensions/last-user/test/web/last-user.test.ts at c41fe6894 unless noted):
1. "shows the newest input of the shown conversation, not the older typed user turn": renders a typed user turn, an assistant reply, a board.message from @ultimate and a row of another conversation; asserts the strip shows @ultimate and the message words, not the earlier user words or the other conversation.
2. "keeps the label You and today text for a typed user message" and "reads the words, skill, and attachment counts of a user message": asserts You, plain words, /skill:review check this change without the body, 1 image, 2 files and title for each.
3. "shows a message from the user through the inbox as You in the neutral row": board.message from user over an older typed turn; asserts You, new words, not the old words, neutral row classes and no palette/brand/mail accent.
4. "shows an agent message with its sender address, accent fill and edge, mail icon and words": board.message from the default standing agent (accentOf('ultimate') classes, @ultimate, lucide-mail, plain text without **), board.reply from conversation #14 (Fix the flaky test #14 and accentOf(14) classes) and board.message from remote (@ultimate@other on box and accentOf('remote') classes).
5. "shows a subagent report with its sender, brand fill and edge, bot icon and body" and "shows a subagent instruction with the sender its card names and the brand row"; test/web/standing-names.test.ts also checks AgentInput, inbox row sender and title (worker #50, @ultimate #43, Fold cards in the chat #60, agent #70, worker #99).
6. "shows a lander report with its outcome tone, icon and headline when workspaces is installed": installs the real workspaces InputSummary provider; asserts label lander, headline Landed 1a2b3c4 on main · not pushed / · Push failed: denied / Not landed: gates blocked, each tone's fill/edge/text class and lucide-check / lucide-triangle-alert / lucide-x with the 14 px class.
7. "shows an automation fire with its name, success row, dot and fired text when automations is installed": installs the real automations provider; asserts Daily checks, fired: Run the test suite., success classes, the green Dot, and fired without : for an empty text.
8. "shows system for another typed input and for a lander report without its provider" and "keeps the system row when an installed provider declines another input": watchdog.quiet first line without marks, lander report without provider first line Landed abc1234 on main, neutral row, no accent class or source icon; installed workspaces and automations providers decline a watchdog input without an error card.
9. "shows the strip while the newest input row is above the view", "hides the strip while the newest input row is in the view, below it or missing", plus rowAbove boundary test.
10. "asks the transcript to reveal the newest input on a click and hides first": asserts the Jump to the last input click sets hiding, emits ultimate:reveal-entry with conversationId 7 and entryId 2, and returns after the reveal effect; title test asserts aria-label.
11. "keeps the full one-line text in the title, before the ellipsis": a long Markdown board message asserts title equals the full plain-text one-liner and the text node holds it without **.
12. Preview screenshots attached and compared with mock.png/mock-light.png: ![agent dark desktop](../assets/ULT-147/preview-agent-dark-desktop.png) ![agent light desktop](../assets/ULT-147/preview-agent-light-desktop.png) ![agent dark phone](../assets/ULT-147/preview-agent-dark-phone.png) ![agent light phone](../assets/ULT-147/preview-agent-light-phone.png) ![user dark desktop](../assets/ULT-147/preview-user-dark-desktop.png) ![user light desktop](../assets/ULT-147/preview-user-light-desktop.png) ![user dark phone](../assets/ULT-147/preview-user-dark-phone.png) ![user light phone](../assets/ULT-147/preview-user-light-phone.png). Observed live: the user row keeps neutral You; the agent row shows @ultimate with the 14 px mail icon (lucide class includes text-purple-700 dark:text-purple-300), purple fill bg-purple-500/[0.07] and edge border-purple-500/25; label max-width 150 px desktop / 120 px phone with white-space nowrap and text-overflow ellipsis; text scrollWidth 942 > clientWidth 616 with text-overflow ellipsis; text foreground readable on both themes. Agent phone capture uses 390x700 like the mock phone; user phone capture uses 390x844.
13. Preview measurements: at 1280x720 the strip is 32 px high (top 122, bottom 154) directly below the pinned prompt card (prompt bottom 118, 4 px pin wrap gap); at 390 px width it is 34 px high (top 85, bottom 119), left 0 / right 390 / width 390 edge to edge, prompt bottom 81 with the pinned prompt card directly above.
14. extensions/last-user/README.md states the newest input rule, each source's label, color, icon and text in the table, the 150/120 px one-line label and text ellipsis and full title, the unchanged show/hide rule, the click jump and Jump to the last input accessible name, the folded background input in a compact transcript, and the system row when the owning extension is off.
15. docs/extensions/core-tier.md web points list includes last-user.input-summary.
16. Pending recorded review below.

Checks: pnpm exec vp check --no-fmt <changed paths>: pass; pnpm exec vp fmt --check <changed paths>: pass; node scripts/deps.ts: clean (last-user -> messages, subagents; workspaces/automations -> last-user; no cycles; no core-tier optional dependency). Tests at c41fe6894: 6 targeted files 43 passed; broader 26 files 134 passed. Mutation at c41fe6894 on the changed source ranges with those covering tests: 123 killed, 0 survived, 0 no coverage, 0 timed out, 0 errors (100%).

Review, #278625, range ece8fcb70b5a3d60c407628bdf99eac8c861c4f5..c41fe6894d1c6f6188eaec9f8a151bb18deb7bff: NEEDS CHANGES
- [P1] Only one provider of last-user.input-summary rendered (extensions/last-user/web.tsx:125, extensions/workspaces/web.tsx:231, extensions/automations/web.tsx:165): fixed in 664aeb679 by rendering AllProvided and taking the first defined InputLine; combined-provider test added; README updated.
- [P3] NeutralPin pass-through (extensions/last-user/web.tsx:57): fixed in 664aeb679 (removed).
- [P3] oneLine alias (extensions/last-user/message.tsx:41): fixed in 664aeb679 (removed; plainText called directly).
Decisions: none.

Review follow-up, #278625, range c41fe6894d1c6f6188eaec9f8a151bb18deb7bff..664aeb6791982508eedcf1a34740b85d0d2ec6fa: APPROVED
- P1 fixed; both P3 fixed.
- [P2] No failing run for the new combined-provider test (extensions/last-user/test/web/last-user.test.ts:501): fixed with evidence recorded after the follow-up review. On extensions/last-user/web.tsx restored to c41fe6894, pnpm test --run extensions/last-user/test/web/last-user.test.ts -t "shows each optional source when both providers are installed" failed with AssertionError: expected the strip to contain '>lander</span>' but it showed the system row (Input text); the same test passes on 664aeb679 (1 passed).
Reviews now cover ece8fcb70b5a3d60c407628bdf99eac8c861c4f5..664aeb6791982508eedcf1a34740b85d0d2ec6fa. Criterion 16 is met. Criteria 12 and 13 preview screenshots are attached in assets/ULT-147/preview-*.png and recorded above.

Audit reply (task audit #278995) and scope change: the audit blocked the submit because extensions/workspaces/log.tsx was not in the Files list and no note recorded an approved scope change. I asked the user on card message 2710 whether to add log.tsx to the Files list or duplicate the headline and tone in web.tsx. The user chose option a: add extensions/workspaces/log.tsx to the task's Files list, keeping the two small exports headline and toneOf (no behaviour change in log.tsx). Recorded here as the user's approved scope change. No source file changed after the reviewed tip 664aeb679; the same tip is submitted again.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-17T14:44:39Z

---

Landing audit #278995 checked 664aeb6: blocked.
- Criterion 1: met. The fast web test 'shows the newest input of the shown conversation, not the older typed user turn' renders a typed user turn, an assistant reply, a board.message and a row of another conversation; it asserts @ultimate and the message words and excludes the earlier words and other chat. The commit message at 664aeb679 records the passing run.
- Criterion 2: met. The tests 'keeps the label You and today text for a typed user message' and 'reads the words, skill, and attachment counts of a user message' assert You, plain words, /skill:review check this change without the skill body, 1 image, 2 files and the title. The commit message records the passing run.
- Criterion 3: met. The test 'shows a message from the user through the inbox as You in the neutral row' puts a board.message from the user over an older typed turn; it asserts You, the new words, the neutral row classes and no palette, brand or mail accent. The commit message records the passing run.
- Criterion 4: met. The test 'shows an agent message with its sender address, accent fill and edge, mail icon and words' renders a board.message from the standing agent, a board.reply from conversation 14 and a board.message from a remote Ultimate; it asserts each address, the accent classes from accentOf, the mail icon and the plain words. The commit message records the passing run.
- Criterion 5: met. The test 'shows a subagent report with its sender, brand fill and edge, bot icon and body' renders a subagents.report as the newest input; it asserts scout #31, the brand classes, the lucide-bot icon and the body. A second test covers a subagents.instruction. The commit message records the passing run.
- Criterion 6: met. The test 'shows a lander report with its outcome tone, icon and headline when workspaces is installed' installs the real workspaces provider and renders landed, push-failed and failed reports; it asserts lander, the headline, and each tone's fill, edge, text class and icon (lucide-check, lucide-triangle-alert, lucide-x with size-3.5). The commit message records the passing run.
- Criterion 7: met. The test 'shows an automation fire with its name, success row, dot and fired text when automations is installed' installs the real automations provider and renders fired entries with and without text; it asserts the name, fired: text, >fired</span> without a colon, the success classes and the green dot. The commit message records the passing run.
- Criterion 8: met. The test 'shows system for another typed input and for a lander report without its provider' asserts system, the first line without Markdown marks, the neutral row and no accent class or source icon for watchdog.quiet and for a lander report without its provider. The commit message records the passing run.
- Criterion 9: met. The tests 'shows the strip while the newest input row is above the view' and 'hides the strip while the newest input row is in the view, below it or missing' place a board.message input above, inside and below the view; the strip shows only in the first case, and the missing-row case shows no strip. The commit message records the passing run.
- Criterion 10: met. The test 'asks the transcript to reveal the newest input on a click and hides first' fires the Jump to the last input click for a board.message input and asserts ultimate:reveal-entry with conversationId 7 and entryId 2; the first test asserts aria-label="Jump to the last input". The commit message records the passing run.
- Criterion 11: met. The test 'keeps the full one-line text in the title, before the ellipsis' renders a long Markdown agent message and asserts the title equals its full one-line text and the text node holds it without **. The commit message records the passing run.
- Criterion 12: met. The task notes attach eight branch preview screenshots for the user and agent rows in dark and light themes at desktop and 390 px width, compared with mock.png and mock-light.png. The attached previews show the neutral You row and the purple mail-icon agent row with one-line elided text.
- Criterion 13: met. The task notes record the preview measurements: 32 px height on desktop (top 122, prompt bottom 118) and 34 px at 390 px width (top 85, bottom 119), left 0 and right 390 edge to edge, with the prompt card directly above. The agent light phone screenshot shows the strip edge to edge below the prompt card.
- Criterion 14: met. extensions/last-user/README.md states the newest input rule, each source's label, color, icon and text in the table, the 150/120 px one-line label and text cuts and the full title, the show and hide rule, the click jump and Jump to the last input name, the folded background input in a compact transcript, and the system row when the owning extension is off.
- Criterion 15: met. docs/extensions/core-tier.md adds last-user.input-summary to the web points list that extensions/last-user/ui.tsx declares.
- Criterion 16: met. The Review sections #278625 cover ece8fcb..c41fe68 (NEEDS CHANGES) and c41fe68..664aeb679 (APPROVED), ending at the submitted tip. The P1 finding names fixed in 664aeb679, the P2 finding records the failing run on c41fe68 and the passing run on 664aeb679, and the two P3 findings are fixed in 664aeb679.
- extensions/workspaces/log.tsx: extra file. The Files list names only extensions/workspaces/web.tsx for workspaces. This source file exports headline and toneOf for that file, and no task note records an approved scope change that adds it.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as ba8d06f842d65c8e406fee465e4aa93530f22679 on ulti-agent-main (#24069), 3 commits.

The strip in extensions/last-user now shows the newest input entry with its source label, tone, icon and one-line text. The new last-user.input-summary point is declared by last-user and filled by workspaces and automations. Fast web tests cover criteria 1 to 11, the preview screenshots cover 12 and 13, the README and core-tier document cover 14 and 15, and the recorded review covers the submitted tip. The task notes record the user's approved scope change that adds extensions/workspaces/log.tsx to the Files list, so no extra file remains.
<!-- SECTION:FINAL_SUMMARY:END -->
