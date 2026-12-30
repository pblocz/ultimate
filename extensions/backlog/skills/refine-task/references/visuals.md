# Show a visual

A picture of the result is often faster to check than a description. Make the visual yourself, without a request: the user must not spend effort to ask for it. A visual is a process step, so it is your call.

## When to show one

Show a visual when one of these applies:

- the user will see the result: a panel, a card, a row, a dialog, a menu;
- options look different from each other;
- a flow or a sequence has more than three steps;
- the change crosses components, and the boundary is easier to see than to read.

Requirements, scope and trade-offs that have no shape stay in text.

## Which form

| Form | Use for | How |
|---|---|---|
| Mermaid block in your message | A flow, a sequence, a boundary between components | Write a fenced `mermaid` block. The app draws it as an image. Keep it small: name each box and each arrow. |
| A mock with the app's own CSS | A UI change: the look of a row, a card, a dialog, two options side by side | Build a standalone HTML file that loads the app's compiled stylesheet and uses its classes. The running app at `http://127.0.0.1:4747` links the stylesheet from its page as `/assets/index-<hash>.css`. Read the classes from the component that the change touches. Render it in a browser (read the `verify-ui` skill, and `drive-browser` when it is listed), at desktop width and at phone width (390 px). Use this form only when the project has a UI that you can load. Read the PNG, then forward it with `images: 'latest'` on the next `ask_user`. |
| An HTML explainer page | A complex subject: how a system works today, with several parts | Write one page with diagrams and short text. Render it to a PNG as above, and forward the image. |
| Any other visual | A case that none of the forms above covers | Make a visual of your own, as a picture or a diagram. Say in one line what it shows. |

Label a mock as a mock, not the built feature. Show the states that matter, for example idle and busy, and not only the empty state.

## Where it goes

A visual that backs the explanation of the task goes into the draft, next to the part that it explains: a mermaid block as it is, an image as a link. The user then reviews the diagrams and the images in the same note, and the implementer sees what the user approved.

Attach each image with the draft that shows it, as `references/ledger-write.md` says: the `backlog` `attach` action puts the file in the ledger's `assets/<task id>/` folder, and the draft labels it a mock that is not approved. The approval note names the approved visuals, and the other images are detached.
