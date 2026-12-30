# Show a visual

Show a visual without a request when it helps the user check the result or understand the change.

## When to show one

Show a visual when one of these applies:

- The user will see the result, such as a new row or a change to a dialog.
- The options look different from each other.
- A picture answers a question about the change faster than text.

Most changes that need a visual need one picture. It gives the user one place to look for the answer. Add a second diagram only if it answers a question that the first diagram raised. Each extra diagram takes time to read. If the change has no structure or order to show, use text instead of a diagram. For example, a sentence can explain a fix to an internal check that restores the existing result.

## Pick a diagram by its question

Before you draw, name the question the user needs to answer. For a discussion about where new behavior belongs, show the module boundaries, even if only one module changes. For a discussion about how a result reaches the user after a later request, show the order of the messages. A mock shows the look of the result. The ownership or timing of the work can be a different question.

| Question about the change | Mermaid diagram | Why it fits | Example |
|---|---|---|---|
| What does the change touch, and what sits next to it? | Component view: `flowchart` with one box per module | It shows who owns each part and which other modules the change can affect. | The orders module changes its settings registry. The loyalty module still uses it. |
| What happens in which order, and what waits for what? | `sequenceDiagram` | Time runs down the page, so the reader can see what happens before the result and where a failure stops the work. | The orders module checks the key before it starts the order. An unknown key stops the call. |
| Which states can one thing have, and what changes its state? | `stateDiagram` | Each state and each transition appear once, even if several paths reach the same state. | An order moves from pending to paid when payment succeeds, or to cancelled when the user cancels it. |
| Which way does a decision or a process go? | `flowchart` | The branches of one decision or process show which condition selects each path. | If the order qualifies for free delivery, apply the offer. Otherwise, use the normal delivery fee. |
| What is the shape of the stored data? | `classDiagram` or `erDiagram` | The fields and relations show what each record holds and how the records fit together. | An order has an ID and a total. Each order line refers to one order. |

## Which level each diagram uses

Each diagram keeps one kind of part from top to bottom. The question sets that level:

| The question | The parts in the diagram | What a part looks like |
|---|---|---|
| Where does the change live, and which modules does it affect? | Modules | `orders`, `loyalty`, `ui order card` |
| What order do the calls follow across module boundaries? | Modules, one lifeline each | `checkout` calls `orders`, and `orders` sends `orders.order-started` to `loyalty` |
| What order do the calls follow inside one module? | The functions, objects or internal parts of that module | `orders: check setting` runs before `orders: write order`; both sit inside the `orders` module |
| Which states does one thing have? | The states of that one thing | `pending`, `paid`, `cancelled` |
| Which way does one decision or process go? | Its steps and decision points | `accepts the offer?` then `apply the offer` or `charge delivery` |
| What shape does the stored data have? | The records or tables | `order`, `order line` |

A sequence diagram inside one module names each participant after its part, with the module beside it. That shows where the part lives while the diagram stays at the internal level. When the user needs both the module boundary and the internal order, draw them as two diagrams: first a component view of the modules, then a sequence diagram scoped to the one module that changes. Each title states its scope, so the reader knows when the diagram moves to a finer level.

A registry, helper or single function is a valid participant when it is the part whose messages answer the question inside its module. At the module level, the owning module is the participant, and the registry or function appears in the arrow label as the contract.

## Draw the diagram

Write a fenced `mermaid` block in the message. Use these rules:

1. Put the title inside the Mermaid block with `title:` between `---` lines at the top. Give its type and scope, for example, `Component view, order settings`. The title tells the reader what to look for.
2. Keep one level of detail in each diagram, chosen by the question as the table above shows. In a component view, use the project's module names, one box per module with its responsibility. If the same module has browser and server parts, put both responsibilities in that one box. In a sequence diagram across modules, each participant is a module. In a sequence diagram inside one module, each participant is a named part of that module, all at the same internal level. Put file names and unrelated details in the text or the arrow labels. One level keeps every part comparable, so the reader can see the module boundaries and which contracts cross them.
3. Label each arrow with the contract it uses, such as the API, action, event or extension point. In a component view, point from the module that uses the contract to the module that provides it. In other diagrams, name the message, transition or condition that gives the arrow its meaning. The label explains why the parts connect.
4. In a component view of a change, show all modules that the proposed scope adds, changes or removes. Keep the relevant unchanged neighbours. Mark each box as added, changed, removed or unchanged, and explain the marks in a legend. The reader can see both what changes and what can break.

For a component view and a sequence diagram of the same change, see the order settings example in `examples.md`.

## Other visual forms

| Form | Use for | How |
|---|---|---|
| A mock with the app's own CSS | A UI change: the look of a row, a card, a dialog, two options side by side | Build a standalone HTML file that loads the app's compiled stylesheet and uses its classes. The running app at `http://127.0.0.1:4747` links the stylesheet from its page as `/assets/index-<hash>.css`. Read the classes from the component that the change touches. Render it in a browser (read the `verify-ui` skill, and `drive-browser` when it is listed), at desktop width and at phone width (390 px). Use this form only when the project has a UI that you can load. Read the PNG, then forward it with `images: 'latest'` on the next `ask_user`. |
| An HTML explainer page | A complex subject: how a system works today, with several parts | Write one page with diagrams and short text. Render it to a PNG as above, and forward the image. |
| Any other visual | A case that none of the forms above covers | Make a visual of your own, as a picture or a diagram. Say in one line what it shows. |

Label a mock as a mock, not the built feature. Show the states that matter, for example idle and busy, and not only the empty state.

## Where it goes

A visual that backs the explanation of the task goes into the draft, next to the part that it explains: a mermaid block as it is, an image as a link. The user then reviews the diagrams and the images in the same note, and the implementer sees what the user approved.

Attach each image with the draft that shows it, as `references/ledger-write.md` says: the `backlog` `attach` action puts the file in the ledger's `assets/<task id>/` folder, and the draft labels it a mock that is not approved. The approval note names the approved visuals, and the other images are detached.
