# Styling and `data-ui` theming hooks

Part of the [extension guide](../../extensions/README.md).

- Use the components first: `@/components/ui/*` (shadcn: button, checkbox, collapsible, command, dialog,
  dropdown-menu, kbd, popover, switch, tooltip) and `@/components/ai/*` (code block, conversation, message, reasoning,
  shimmer, tool, prompt input). Need another shadcn component? `pnpm dlx shadcn@latest add <component>` writes it to
  `web/src/components/ui`. `components.json` points generated components at `@/lib/utils`, so keep
  `web/src/lib/utils.ts`: it re-exports `cn` from the `cn` package. Existing components import `cn` from `cn` directly.
- Style with Tailwind utilities and the theme tokens: `bg-background`, `bg-card`, `bg-muted`, `bg-terminal`,
  `text-foreground`, `text-muted-foreground`, `border-border`, `text-brand` (the one accent), `text-success`,
  `text-warning`, `text-error`, `text-diff-add`, `text-diff-del`. Opacity modifiers work: `bg-error/10`. They follow
  the light and dark themes; never hard-code colours.
- No new CSS files, no inline style objects for colours.
- A theme extension (a CSS file imported from its `web.tsx`) targets the app through stable `data-ui` hooks, never
  Tailwind classes: `titlebar`, `surface-tabs`, `wordmark`, `ultimate-button`, `sidebar-row`, `sidebar-section-header`,
  `conversation-header`, `turn-header`, `empty-state`, `transcript` (the entries' column), `transcript-steps` (an
  opened step list), `tool`, `card`, `message-card` (with `data-sender`) and its `message-card-body`, `composer`,
  `composer-modes` (the mode switch's row, with `data-composer-mode`) and its `composer-mode-hint`, `palette`, `status-line` and `transcript-meta` (the transcript's small
  dividers, folds and summary lines); selected rows and tabs carry `data-selected`, the sidebar's status dots `data-status` (`working`,
  `waiting`, `paused`, `done`, `failed` or `idle`) and the final answer `data-final`. Keep these when changing that
  markup.
- Dense and quiet: 12–14 px, monospace (`font-mono`) for meta such as paths, counts, ids, and durations; proportional
  for prose. Subtle borders (`border-border/70`), little motion.

## Design rules for UI

- **Design each result.** A result that a person waits for, such as a subagent report, a landing or a failure, gets a
  renderer that matches the existing cards (`extensions/subagents/messages.tsx`, `extensions/workspaces/log.tsx`).
  Never show it as plain Markdown in a message.
- **Use an existing place first.** Put a new list or control into an existing slot, panel or the status line before
  you add a surface, a chip or a panel.
- **Check every state.** Use one focal point, a clear hierarchy, consistent spacing and short copy. Check the default,
  loading, empty, error and success states. Check keyboard access, contrast, both themes and narrow widths. Prevent
  layout shifts.
- **Keep a control out of the row's button.** A toggle or a menu in a row is a sibling of the row's button, so a click
  on it does not open the row (ULT-54). The same applies to a button beside a tool header
  ([renderers](renderers.md#tool-renderers)).
- **Show icon-only controls on hover and focus, and always on touch.** A corner control shows while its item is
  hovered or focused, and always at phone width and on a touch screen.
- **Cut the least important value first.** Order the values of a meta line so that a narrow row truncates the least
  important one. Example: a commit row reads the hash, the date, then the author, so a phone cuts the email and never
  the date (ULT-63).
- **Keep a choice, clear a filter.** A choice that the user makes on purpose, such as the open tab or a folded column,
  is durable UI state (`useUiState`). A filter clears when the surface closes, because an old filter hides work
  (ULT-86).
- **Add a surface after the built-in surfaces.** A new surface takes an order after the built-in ones, so the
  `mod+1…9` shortcuts of the existing surfaces do not move (ULT-95.10).
- **A refactor keeps the look.** A change that moves UI code keeps the same order, labels, wording, states and spacing.
  Prove it with a screenshot of the change next to one of the base revision (ULT-80).
