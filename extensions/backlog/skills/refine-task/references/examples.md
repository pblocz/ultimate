# Examples of a good ready task

Contents: the rule for each line; a UI change (pinned items); an extension point (optional settings on an order); a small change (a crash on a lone value).

Read this file before you write the draft (Step 5). It holds three approved tasks, rewritten to the level of detail that a draft needs. The tasks come from an example project, `my-app`, a web shop. Copy the level of detail, not the words or the subject. Each example ends with notes on what is in the task and what is left out.

The test for each line: would the user notice if the implementer chose otherwise? If yes, the line belongs in the task. If no, the implementer decides it.

- **In the task:** the outcome, the behavior that the user sees, the look of UI work (the mock and the values that show, such as size, color, spacing and states), the scope boundary (the Files list and the non-goals), the contract that other code or agents depend on (names, error texts, event names), and the decisions that the user made.
- **Out of the task:** line numbers, internal function and hook names, the internal data structure, the order of calls, retry and ID mechanics, CSS selectors, and lists of helpers to reuse. The implementer reads the code and decides these.
- **Rarely, one line:** a trap that the investigation found and that would cost the implementer much time, written as a fact, without the fix. Most tasks have none, and none of these examples needs one.

<example name="UI change: pin a product in the sidebar of my-app">

### Problem

The products in the sidebar are sorted by their latest view. A product that the user returns to sinks as other products get views, so a product that the user compares over several days gets lost.

**Why:** "if I'm comparing a product over a few days, I might want to pin it to the top ... so I can then decide and unpin it." Success: a pinned product holds a fixed place until the user unpins it.

### Outcome

A pinned product shows above the recent products, in the shape of a recent-product row with a pin glyph, until the user unpins it from its row menu.

### Approach

The sidebar adds a group of pinned products to the slot below the cart section. A pinned row reuses the two lines of the recent-product row and adds the pin glyph. The row menu gets `Pin to top` and `Unpin`. The pin list is durable UI state of the sidebar, like its other UI state. The approved look is in the task's attached image `pinned-products.png`.

### Scope

**Size:** one branch, `src/sidebar`.

**Non-goals:**
- Do not pin categories or search results.
- Do not reorder the other sidebar sections.
- Do not store the pins on the server.
- Do not show a product twice in the sidebar.

**Files:** `src/sidebar/` (source, README and tests). No other folder.

### Decisions

1. The group sits below the cart section and above the recent products, with no heading and no fold. [user]
2. A pinned row has the recent-product row's two lines: the pin glyph, the stock dot and the name; then the brand tag, the price and the age of the last view. [user]
3. Pin and unpin only from the row's `…` menu. [user]
4. A pinned product leaves the recent list. Several pins show the newest pin first. [user]
5. With the shop feature disabled, the pins are hidden. [user]

### Choices I made

- A pinned product that is gone from the catalog is skipped: the group cannot show it.

### Acceptance criteria

1. A product pinned from its menu appears below the cart section and above the recent products. Check: pin a product from its menu; the row sits below the cart section and above the recent products.
2. A pinned row matches the approved image: the pin glyph, the stock dot, the name, then the brand tag, the price and the age. Check: a screenshot next to `pinned-products.png`.
3. The menu offers `Pin to top` on an unpinned product and `Unpin` on a pinned one. Check: open `…` on an unpinned product and on a pinned one; the menu reads `Pin to top`, then `Unpin`.
4. A pinned product is not in the recent list, and an unpin returns it to its sorted place. Check: one test in `src/sidebar/`: a pinned product is absent from the recent list, and an unpin puts it back.
5. Several pins show the newest pin first. Check: one test in `src/sidebar/`: with two pins, the newer one is listed first.
6. The pins stay after a page reload. Check: pin a product, reload the page; the row is still pinned.
7. The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.

</example>

Notes on this example:
- The look is fully in the task: the place, the row's two lines, the glyph, the menu labels and the approved image. The user decided each of them on a mock, and the image link puts that mock next to the Approach.
- Left out: the hook names, the shared row context, the state key, the slot order number and the line numbers. The original task had all of them. The implementer finds them in one read of the code.
- The Files list is one folder. It keeps the work in the sidebar, and it does not list each file. A folder covers its tests and new files.

<example name="Extension point: optional settings on an order in my-app">

### Problem

The `placeOrder` function has a fixed set of parameters, so a module cannot record its own value on a new order. The loyalty module needs to link an order to its voucher.

**Why:** "can the order be extended with optional parameters that other modules can implement? This would allow the loyalty module to extend orders with an optional voucher, that gets recorded properly." Success: `placeOrder` takes `settings: {voucher: 'SPRING-10'}`, and the loyalty module records the voucher on the order when it starts.

### Outcome

Modules register order settings with the orders module, and `placeOrder` records them on the new order in its start.

### Approach

The orders module adds a registration point that several modules can use. Each registration holds a key, a line of help text, a check of the value, and an optional write in the start. `placeOrder` takes one `settings` object and refuses an unknown key before it starts. The function's documentation lists the registered keys. The result and the order card show the settings.

```mermaid
---
title: Component view, order settings in my-app
---
flowchart LR
  loyalty["loyalty: records vouchers (unchanged)"]
  checkout["checkout: submits orders (unchanged)"]
  orders["orders: places orders (changed)"]
  card["ui order card: shows orders (changed)"]
  loyalty -->|Settings registry| orders
  loyalty -->|orders.order-started| orders
  checkout -->|placeOrder| orders
  card -->|Order read| orders
```

Legend: **changed** marks a module this task changes. **Unchanged** marks a module this task keeps as is. Each arrow points from the module that uses a contract to the module that provides it.

```mermaid
---
title: Sequence diagram, place an order with a setting
---
sequenceDiagram
  participant L as loyalty
  participant C as checkout
  participant O as orders
  participant U as ui order card
  L->>O: Register voucher key
  C->>O: placeOrder with voucher SPRING-10
  alt Unknown key
    O-->>C: Unknown order setting, no order starts
  else Registered key
    O->>O: Record setting on the order
    O-)L: orders.order-started with settings
    O-->>C: Order 12 placed with settings
    U->>O: Order read
    O-->>U: Order with settings
  end
```

### Scope

**Size:** one branch, `src/orders` and the order card in `src/ui`. The card change needs a preview.

**Non-goals:**
- Do not register any setting. The loyalty task owns `voucher`.
- Do not add a settings control to the checkout page.
- Do not change the result or the card of an order without settings.

**Files:** `src/orders/` (source, README, tests), `src/ui/order-card` (the card line), `docs/events.md` (the new event).

### Decisions

1. A registration point for several modules, not a single provider. [user]
2. An unknown key fails the call with `Unknown order setting: <key>`, and no order starts. [user]
3. The start emits the event `orders.order-started` with the settings. [user]
4. The result reads `Order #12 placed; settings: voucher SPRING-10.`, and the card shows `voucher SPRING-10` in one muted line under the total. [user]

### Choices I made

- A second registration of the same key throws: two owners of one key cannot both record it.

### Acceptance criteria

1. A start with a registered setting records it on the order and emits `orders.order-started`. Check: one fast test in `src/orders/` over the module's test harness: a start with a registered setting records it on the order and emits the event.
2. An unknown key fails with `Unknown order setting: <key>`, and no order exists. Check: one fast test over the harness: an unknown key fails with its message, and no order exists.
3. A value that the check refuses fails the call with its message, and no order exists. Check: one fast test over the harness: a value the check refuses fails the call with its message, and no order exists.
4. A start without settings is unchanged: no record and no event. Check: one fast test over the harness: a start without settings records nothing and emits no event.
5. The documentation lists each registered key with its help text. Check: one test in `src/orders/` that asserts the registered key and its help text appear in the generated documentation.
6. The card shows the settings line under the total. Check: a preview, approved by the user with a screenshot.
7. The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.

</example>

Notes on this example:
- For an extension point, the contract is what other code sees, so it is in the task: the parameter name, the error text, the event name and the result text.
- The component view answers which modules change and which use the orders module's contracts. The sequence diagram answers the next question: does the setting pass its check before the order starts and the event goes out?
- Left out: the registry's storage, the memo on a rerun, the release hooks, the type rename and the exact entry signature. The original task had 13 decisions and 15 criteria about them. The implementer designs these inside the contract.
- Each check is a fast test at the smallest boundary that proves it. Here, the module's test harness opens the real orders module without a server, so it proves an order start, its record and its event. The original task had e2e checks here.

<example name="Small change: the cart card crashes on a lone coupon">

### Problem

The cart card fails to render when the cart holds only a coupon line, for example `SPRING-10`. The reader sees a boundary error in place of the cart.

### Outcome

A cart card with a lone coupon renders the coupon, and a cart with items and a coupon renders as today.

### Scope

**Size:** small change.

**Files:** `src/ui/cart-card`.

### Acceptance criteria

1. A cart that holds only the coupon `SPRING-10` renders the coupon line, with no error. Check: one test in `src/ui/`: a card for a cart with only that coupon renders the coupon line and no boundary error.
2. A cart with two items and the coupon `SPRING-10` renders as today. Check: a test in the same file: the card renders the items and the coupon as today.
3. The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.

</example>

Notes on this example:
- A small change drops Approach, Decisions and Choices. The cause in the task notes is enough for the implementer.
- A sentence explains the fix inside the cart card. It changes no module boundary or order of messages, so this task needs no diagram.
- Three criteria: the fix, the behavior that must not change, and the standard review criterion that every task that changes source ends with.
