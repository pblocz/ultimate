A one-line strip at the top of a transcript shows the newest input of the shown conversation: the input the agent is
replying to.

## What the strip shows

The strip sits in the `transcript.top` slot with `order: 1`, below the pinned prompt card of a top-level conversation
(the `context` extension, order 0). It shows the newest input entry of the shown conversation with its source label,
color, icon and one line of its text. The newest input is the last entry of the conversation that the system counts as
an input: a typed user message, or any typed input a source delivered. Notes and writes are not inputs.

The label sits before the text, with the source's icon when it has one. The label and the text each stay on one line
and cut with an ellipsis: the label cuts at 150 px on desktop and 120 px on a phone, and the text takes the rest of the
row. The button's `title` holds the full one-line text that the strip shows, before the ellipsis, and the text stays
in the foreground color. The arrow stays muted.

| Newest input                                                           | Label                                            | Color and style                                                                                                                | Text                                                                                                |
| ---------------------------------------------------------------------- | ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------- |
| a typed user message                                                   | `You`                                            | neutral row, muted label                                                                                                       | its words, `/skill:name request` for a skill input, or a short count such as `1 image` or `2 files` |
| a message from the user through the inbox or an ended answer card      | `You`                                            | neutral row, muted label                                                                                                       | the message words, without Markdown marks                                                           |
| a message or a reply from another conversation                         | the sender address, as its message card names it | the message card accent: fill, hairline edge, 14 px mail icon and colored label                                                | the message words, without Markdown marks                                                           |
| a subagent instruction or report                                       | the sender, as its card names it                 | the brand fill and edge, 14 px bot icon and brand label                                                                        | the instruction or report body, without Markdown marks                                              |
| a lander report, with `workspaces` on                                  | `lander`                                         | the outcome tone in the fill, edge, 14 px icon and label: green check landed, amber triangle push failed, red cross not landed | the landing headline of the report card                                                             |
| an automation fire, with `automations` on                              | the automation's name                            | the success fill and edge, green dot and success label                                                                         | `fired`, then `: text` when the fire has text                                                       |
| any other typed input                                                  | `system`                                         | neutral row, muted label                                                                                                       | the first line of its input text, without Markdown marks                                            |
| a lander report or an automation fire when its owning extension is off | `system`                                         | neutral row, muted label                                                                                                       | the first line of its input text, without Markdown marks                                            |

The strip uses the same reading column as the transcript, with the page background behind the top area. It is a
32 px button row on desktop and 34 px on a phone. On a phone it runs edge to edge, like the other pinned rows. Dark
and light themes use the app's theme tokens.

## Sources and web points

The strip finds the newest input entry itself and reads the source's label, color, icon and text from its owner:

- `messages` gives a message's sender address, accent and plain text through its `ui.tsx` contract; `subagents` gives
  an agent input's sender label through `AgentSender` in its `ui.tsx` contract.
- `workspaces` fills the `last-user.input-summary` point that `extensions/last-user/ui.tsx` declares with the lander
  report's outcome tone, icon, label and headline.
- `automations` fills the same point with a fire's name, success color, dot and `fired` text.

Both providers answer only for their own entries, so a lander report and an automation fire each get their row while both
extensions are on. Without the owning extension, a lander report or an automation fire shows the neutral `system`
row. `last-user` imports no coding extension.

## Show and hide

The strip shows only while the real row of the newest input is wholly above the top of the transcript view. It hides
while the row is in the view and while the view is above the row. It listens to scroll and resize to keep that rule
current. In a compact transcript a folded background input has no row of its own in the view, so the strip stays
hidden for it.

A click on the strip hides it, then emits `ultimate:reveal-entry` with the shown conversation id and that input entry
id. The transcript scrolls the row below its top pins and stops following. Hiding the strip first lets the row land
directly below the pinned prompt card, without a gap for the strip. The strip returns when the row is above the view
again. The button's accessible name is `Jump to the last input`. The extension has no setting and stores no state.
