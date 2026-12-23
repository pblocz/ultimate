# Contributions: slots and panels

Part of the [extension guide](../../extensions/README.md).

`defineWebExtension({ slots, panels, panelBadges, surfaces, tools, toolLines, entries, link, messageActions, messageDetails, answerLabels, userBubble, compact, documents, commands })`; every key is optional. Extensions load
in parallel, installing independently; contributions follow discovery order: built-in → user → project, then folder name within each source. Give a slot item `{ id, component, order }` to move it (default order 0, lower first); `id` names a contribution in a slot ordered by a layout map (the [sidebar sections](#the-sidebar)).
Renderers (`tools`, `toolLines`, `entries`, `link`, `inlineCode`, `codeBlocks`, `messageActions`, `messageDetails`,
`answerLabels`, `userBubble`, `compact`, `inbox`, `composer`) are in [renderers](renderers.md), `documents` in
[documents](documents.md), `commands` in [commands](commands.md) and `provides` in [web points](contracts.md#web-points).

## Slots

Components mounted in named places of the shell, on every surface that renders the primitive holding them, and in the
title bar the host shows above every surface.

| Slot                    | Where                                                                                                      |
| ----------------------- | ---------------------------------------------------------------------------------------------------------- |
| `sidebar`               | Left column (`<Sidebar />`); it disappears while nothing is in it                                          |
| `sidebar.header`        | Top of the sidebar column: the title row, @ultimate, Inbox, the lander and standing agents                 |
| `sidebar.main`          | Middle of the sidebar column, taking its free height: Automations, pinned chats, In flight and the summary |
| `sidebar.footer`        | Bottom of the sidebar column: Earlier and Concluded, then the ordinary conversation list                   |
| `sidebar.title.actions` | Right of the project title row: the memory button                                                          |
| `titlebar.brand`        | Title bar, the wordmark beyond a phone; render `Wordmark` from `@/sdk` with an `onClick`                   |
| `titlebar.project`      | Title bar, in place of the project chip; render `ProjectChip` from `@/sdk` with a menu                     |
| `titlebar.left`         | Title bar above every surface, after the project chip; monospace, one line                                 |
| `titlebar.right`        | Title bar, right, before the palette button                                                                |
| `header.right`          | Right side of the header, before the panel toggle (`<Header>`)                                             |
| `statusline`            | The status line body in the footer frame; the `status-line` column registers here (`<StatusLine />`)       |
| `statusline.left`       | Left section of the status line column; monospace, one line (`status-line` owner; `<StatusLine />`)        |
| `statusline.right`      | Right section of the status line column (`status-line` owner; `<StatusLine />`)                            |
| `composer.toolbar`      | Left of the composer's footer; a size container, condense with `@max-md:` (`<Conversation />`)             |
| `composer.status`       | Line under the composer; conversation-specific, monospace, one line (`<Conversation />`)                   |
| `composer.actions`      | Composer footer, beside Send; input helpers that write into the draft with `insertIntoComposer`            |
| `conversation.overlay`  | Over the transcript and the composer (`<Conversation />`); position it `absolute inset-0`                  |
| `transcript.top`        | At the top of a transcript's view as it scrolls, over its rows; `useTranscript()`, `useTranscriptScroll()` |
| `transcript.start`      | Above a transcript's first row once its whole history is loaded; `useTranscript()` inside                  |
| `transcript.end`        | After a transcript's last row, before the working line: a turn still forming, such as live speech          |
| `overlay`               | Always mounted at the root, above every surface: dialogs, toasts, global effects                           |
| `shell.rail`            | Full-height column at the window's left edge, beside the title bar and every surface; not in a frame       |
| `views.menu`            | Inside the phone Views menu content, as a column beside the Views grid                                     |

A `views.menu` item renders inside the menu content. It mounts only while the menu is open, and its column takes no
width while the item renders nothing.

```tsx
slots: { 'header.right': [Badge], sidebar: { component: Conversations, order: -1 } }
```

## The input strip

The core transcript renders an input strip at the top of the view as it scrolls, in the pinned stack that holds
`transcript.top`: below the pinned prompt card (`context`, order 0) and before the offscreen-question marks
(`messages`, order 1). Contributions to `transcript.top` with an order below 1 render above the strip; those with an
order of 1 or more render below it. The strip is core and always on; it has no extension switch and no slot entry. It
shows the last input whose row top reached the reading line at the bottom of the pinned stack, and hides when no input
has reached it.

The strip keeps the approved look: a 32 px button row on desktop and 34 px, edge to edge, on a phone, in the
transcript's reading column, with the page background behind the top area. The source's label sits before one line of
text. The label cuts with an ellipsis at 150 px on desktop and 120 px on a phone, and the text takes the rest of the
row and cuts with an ellipsis. The button's `title` holds the full one-line text before the ellipsis, and the arrow
stays muted.

A click asks the transcript to reveal the shown input's row with `ultimate:reveal-entry`: the row lands at the reading
line directly below the strip, and the strip keeps showing that input. The button's accessible name is
`Jump to the input`.

A blocking `ask_user` question card counts as a turn boundary: the core web point `TurnAnchors`, next to
`InputSummary`, lets `messages` give a question card's strip line, and the strip shows it from the card top at the
reading line onward. An `ask_user` call with `wait: false` and a call refused before any card showed do not count. The
strip's look, its place, its show or hide rule and its click stay as described above.

## The sidebar

The `sidebar` extension owns the sidebar column and registers it in the `sidebar` slot. The column renders three
section slots in order: `sidebar.header`, then `sidebar.main`, then `sidebar.footer`. Each extension contributes its
own part to a section as `{ id, component }`, with an id that starts with the extension's name, or to
`sidebar.title.actions` inside the title row.

The `sidebar` extension holds the default layout table, by section, id and owner:

| Section                 | Id                              | Owner              |
| ----------------------- | ------------------------------- | ------------------ |
| `sidebar.header`        | `sidebar.title`                 | `sidebar`          |
| `sidebar.title.actions` | `memory.button`                 | `memory`           |
| `sidebar.header`        | `supercoordinator.ultimate-row` | `supercoordinator` |
| `sidebar.header`        | `inbox.row`                     | `inbox`            |
| `sidebar.header`        | `workspaces.lander`             | `workspaces`       |
| `sidebar.header`        | `subagents.standing`            | `subagents`        |
| `sidebar.main`          | `automations.section`           | `automations`      |
| `sidebar.main`          | `sidebar.pinned`                | `sidebar`          |
| `sidebar.main`          | `lineage.in-flight`             | `lineage`          |
| `sidebar.main`          | `conversations.summary`         | `conversations`    |
| `sidebar.footer`        | `lineage.history`               | `lineage`          |
| `sidebar.footer`        | `sidebar.chats`                 | `sidebar`          |

The `sidebar.layout` point (`SidebarLayout` in `extensions/sidebar/ui.tsx`) lets an extension add a new contribution id
or override a built-in id's priority without a change to `sidebar`. A provider returns a map of contribution id to
priority. The sidebar merges the default table with every provider's map in discovery order (built-in, user, project);
a later value wins an id. Inside a section, mapped contributions come first in priority order (lower first, then the
contribution's `order` and discovery order). A contribution whose id is in no entry comes after the mapped
contributions of its section, in its own `order`.

A part shows only while its owner extension is enabled. The sidebar sections claim the conversations they list as rows
through the `conversations.listed` point (`extensions/conversations/ui.tsx`): chats (`sidebar`), threads (`threads`),
standing agents (`subagents`), the coordinator's row (`supercoordinator`) and landers (`workspaces`). `lineage`'s
fallback lists show every other top-level conversation except conversation 1.

Rows under a conversation's row use the `conversations.under-row` point (`UnderRow` in
`extensions/conversations/ui.tsx`): branch rows, standing rows, @ultimate's row, the lander row and ordinary chat rows
render it for their conversation. `threads` fills it with the source's open threads. The child-row checkout icon of
the subagent fold comes through the `subagents.child-isolated` point, which `workspaces` fills.

## The status line

The core keeps only the footer frame: `<StatusLine />` renders the footer and the `statusline` slot beyond a phone, and
the host's phone row renders the Views button then the same slot. The `status-line` extension is core tier and owns the
line body. It registers its column in the `statusline` slot and renders the desktop left and right wrappers around the
`statusline.left` and `statusline.right` sections. On a phone it renders the status-target primitive, the `phone: true`
items of those sections, and the More (`⋯`) popover for the other items.

Each extension contributes its own part to a section as `{ id, component }`, with an id that starts with the extension's
name, and `phone: true` when the item stays on the phone row. The `status-line` column holds the default layout table:

| Section            | Id                       | Owner                                     |
| ------------------ | ------------------------ | ----------------------------------------- |
| `statusline.left`  | `status-line.usage`      | `status-line`: token rates, agents, spend |
| `statusline.right` | `pause.item`             | `pause`: pause or rate-limit item         |
| `statusline.right` | `pause.play`             | `pause`: Play while paused                |
| `statusline.right` | `automations.chip`       | `automations`                             |
| `statusline.right` | `mcp.chip`               | `mcp`                                     |
| `statusline.right` | `project-git.chip`       | `project-git`                             |
| `statusline.right` | `push.bell`              | `push`                                    |
| `statusline.right` | `sounds.control`         | `sounds`                                  |
| `statusline.right` | `cloud.status`           | `cloud`                                   |
| `statusline.right` | `extensions.undecided`   | `extensions`: project setup reminder      |
| `statusline.right` | `limits.chip`            | `limits`                                  |
| `statusline.right` | `self.restart`           | `self`: restart-needed item               |
| `statusline.right` | `setup.issues`           | `setup`                                   |
| `statusline.right` | `status-line.connection` | `status-line`: live state and generation  |
| `statusline.right` | `self.rebuild`           | `self`: web bundle rebuild state          |
| `statusline.right` | `self.build`             | `self`: build id                          |

The `status-line.layout` point (`StatusLineLayout` in `extensions/status-line/ui.tsx`) lets an extension add a new
contribution id or override a built-in id's priority without a change to `status-line`. A provider returns a map of
contribution id to priority. The column merges the default table with every provider's map in discovery order (built-in,
user, project); a later value wins an id. Inside a section, mapped contributions come first in priority order (lower
first, then the contribution's `order` and discovery order). A contribution whose id is in no entry comes after the
mapped contributions of its section, in its own `order`.

The `phone: true` contributions stay on the phone row: `pause.item`, `pause.play`, `extensions.undecided`, `self.restart`,
`self.rebuild`, `setup.issues` and `status-line.connection`. The rest go in the More popover. The `phone` flag keeps its
meaning; only the owner renders and filters the sections now.

The `status-line.cwd` point (`StatusLineCwd` in `extensions/status-line/ui.tsx`) gives the composer's `Cwd` item the
shown conversation's workspace: input is the conversation id and the value is `{ path, branch, folder? }` or undefined.
`workspaces` provides it, and without a provider or value `Cwd` shows the shortened cwd and Git branch.

## Panels

Tabs of the right panel (toggle: `mod+alt+b`).

```tsx
import { InfoIcon } from 'lucide-react'
panels: [{ id: 'info', title: 'Info', icon: InfoIcon, component: InfoPanel }]
```

`panelBadges` puts a small component after a tab's label (or its icon, when the row is too narrow for labels), by
panel id: your own panel's or another extension's, such as a count of what waits there. Badges render in discovery
order; render nothing to show none.

```tsx
panelBadges: {
  todos: OpenCount
}
```

Open one from code with `useUltimate().openPanel('info')`. A panel with `tab: false` stays out of the tab row until
something opens it (a command, a sidebar row); give it a ⌘K command. Panels show on surfaces that render `<Panels />`, such
as Agent.

## Surfaces (apps)

Full-screen apps the user switches between, with the agent one keystroke away; [Surfaces](surfaces.md) explains
them, with the primitives, and [the Commits example](example-app.md) is a complete one.

```tsx
surfaces: [{ id: 'commits', title: 'Commits', icon: GitCommitHorizontalIcon, component: Commits }]
```
