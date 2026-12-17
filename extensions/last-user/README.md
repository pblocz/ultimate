A one-line strip at the top of a transcript shows the newest user message of the shown conversation.

## What the strip shows

The strip sits in the `transcript.top` slot with `order: 1`, below the pinned prompt card of a top-level conversation
(the `context` extension, order 0). It shows the label `You` and the newest visible user message of the shown
conversation on one line, cut with an ellipsis; the button's `title` holds the full text. A message that ran a skill
shows the skill name and its request, not the expanded skill body. A message with only images or files shows a short
count, such as `1 image` or `2 files`.

The strip uses the same reading column as the transcript, with the page background behind the top area. It is a
32 px button row on desktop and 34 px on a phone. On a phone it runs edge to edge, like the other pinned rows. Dark
and light themes use the app's theme tokens.

## Show and hide

The strip shows only while the real row of the newest user message is wholly above the top of the transcript view. It
hides while the row is in the view and while the view is above the row. It listens to scroll and resize to keep that
rule current.

A click on the strip hides it, then emits `ultimate:reveal-entry` with the shown conversation id and that user entry
id. The transcript scrolls the row below its top pins and stops following. Hiding the strip first lets the row land
directly below the pinned prompt card, without a gap for the strip. The strip returns when the row is above the view
again. The extension has no setting and stores no state.
