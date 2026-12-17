---
id: ULT-147
title: Show the last input the agent is replying to in the top strip
status: To refine
assignee: []
created_date: '2026-12-17T11:37:12Z'
updated_date: '2026-12-17T12:51:04Z'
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

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #274275. Decision (user, message 2683): the strip's labels take the colors and labels of the source cards. The user said the first mock is more or less what they want and asked to align the colors and labels. Updated mock: labels colored from their source card (message sender accent from accentOf/useAccentOf, including purple for @ultimate, palette for other conversations and violet for a remote Ultimate; subagent sender in brand like its bot icon; lander in the report outcome tone green/amber/red with label `lander`; automation name in success green like its dot and fired word; `You` keeps today's muted grey; `system` stays muted). The mock is at /home/node/refine/ULT-147/mock.html with mock.png and mock-light.png. Draft proposal: the strip finds the newest input entry of the shown conversation with the shared isInput rule (pi.user or a typed input entry), shows the source label and one line of text, and keeps its place, sizes, show/hide rule, click jump and no stored state.

Refinement in progress, #274275. Decision (user, message 2687 and his screenshot of the agent message card): the strip takes the source card's color and style, not only a colored label. For a message or reply from another conversation: the message card accent fill and hairline edge, a 14 px mail icon and the sender address in the accent color (purple for @ultimate, the conversation palette for other conversations, violet for a remote Ultimate). For a subagent instruction or report: brand fill and edge, the 14 px bot icon and label. For a lander report: outcome tone fill, edge, icon and label (green check landed, amber triangle push failed, red cross not landed). For an automation fire: success fill, edge, green dot and label, with the automation name and fired. The You and system labels keep the neutral row. Row height stays 32/34 px, text foreground, arrow muted. Updated mock at /home/node/refine/ULT-147/mock.html with mock.png (dark) and mock-light.png (light).

Refinement in progress, #274275. Decision (user, messages 2694 and 2698): the strip gets each source's label, color, icon and text by reusing the owner's UI contract where the owner is core (messages, conversations, subagents), and through a small web point declared in `extensions/last-user/ui.tsx` for the lander report and the automation fire, filled by `workspaces/web.tsx` and `automations/web.tsx`. This follows the flow rule of docs/architecture/core-and-extensions.md and the web point pattern of docs/architecture/patterns.md. My earlier option A suggested direct imports of workspaces' and automations' helpers; I corrected it before approval because `last-user` may not import the coding flow. No design document changes.

Refinement in progress, #274275. Refinement review findings and draft fixes: (1) Criterion 2: removed the base-revision clause; the test is a regression guard because the test file changes with the module. (2) Criterion 12: rewritten to the preview states that can exist (typed user message and a message from another agent), with 'matches the mock' as the pass state; other sources are proved by fast tests 4 to 8. (3) Criterion 4: added the remote-Ultimate case and asserts the accent classes from the message card's accent helper. (4) Criteria 10, 11 and 13: click and aria-label, title, and layout split; the preview click result is dropped because the fast event test covers the click and the reveal path is unchanged. (5) Text source for `system` and inputs without body text: recorded in Choices I made. (6) Branch start: clarified that a user-started branch is a typed message (`You`) and an agent-started branch is a message from its starter. (7) Compact transcript: kept as a non-goal and listed on the approval card. (8) Review criterion: kept as required by the refine-task skill for a task that changes source. (9) Excess detail: removed repeated row heights and helper names from the Approach; the Files list names areas without tests; criterion 8 names one kind.

Refinement in progress, #274275. Documentation check fix: `docs/extensions/core-tier.md` lists the current web points, so it is in the Files list, and criterion 15 checks that it names the new input-summary point from `extensions/last-user/ui.tsx`. `extensions/last-user/README.md` is in Files with criterion 14. No other document mentions the strip; the flow rule and the web point pattern in `docs/architecture/core-and-extensions.md` and `docs/architecture/patterns.md` cover the chosen approach without a change.
<!-- SECTION:NOTES:END -->
