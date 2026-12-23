# Surfaces

Part of the [extension guide](../../extensions/README.md).

The window shows one surface at a time. **Agent** is the built-in home surface (`extensions/agent`): the conversation
with the sidebar and the right panel. An app surface puts its own UI first and keeps the agent one keystroke away,
usually docked beside it. The `documents` extension provides the Documents tab.

- **Switching**: the desktop title bar and the phone **Views** menu show the same surfaces: Agent first, then by `order`, then title.
  The phone menu is a two-column menu: the surfaces as a two-column grid of tiles on the left, and the `views.menu` column
  on the right. It shows the workspace and marks the current view. Tap **Views** in the bottom row to open it.
  On a surface without a left drawer, a rightward swipe on the content also opens **Views**.
  If a surface has a left drawer, the swipe opens the drawer instead to keep its usual gesture.
  An upward swipe from the phone bottom row opens **Views** on every phone surface, including one with a left drawer.
  ⌘K has "Switch to …". `mod+1…9` select the first nine (Ctrl+1…9 off macOS).
  In code, use `useUltimate().showSurface(id)` or `context.showSurface(id)` in a command.
  A view change does not stop the agent or change the conversation or its draft.
- **Durable**: the choice is UI state `shell.surface`; it survives reloads and restarts and follows every tab. Until the
  user picks one, a project's `.ultimate/settings.json` (`{ "defaultSurface": "commits" }`) chooses, if that surface
  is installed.
- **Failure**: if the chosen surface is not installed, or its component throws, Agent shows instead, with a notice; a
  fixed version comes back on its own. If even Agent fails, a bare header, conversation, and status line remain. The
  window title and `surface` below name what is on screen, so Agent while it stands in.
- `useUltimate().surface` and `context.surface` give the id of the surface on screen.

The contribution:

| Field         | Meaning                                                                                                 |
| ------------- | ------------------------------------------------------------------------------------------------------- |
| `id`          | Global and stored in `shell.surface`: use the extension name (`commits`) or prefix it (`commits.graph`) |
| `title`       | Shown in the switcher, the title bar, ⌘K, and the window title                                          |
| `icon`        | A `lucide-react` icon                                                                                   |
| `description` | One line under the title in the switcher                                                                |
| `order`       | Position after Agent; lower first (default 0), then by title. It decides which `mod+<n>` selects it     |
| `component`   | The surface itself                                                                                      |

## Layout

The host renders the surface in a column that fills the window. Beyond a phone, the host puts the title bar above the surface, except in an iframe.
On a phone, the host puts **Views** and the `status-line` owner body in one bottom row. The surface header has the command palette button.
If a phone surface uses a custom header, add `<PhonePaletteButton />` to it.
Make the middle row `flex min-h-0 flex-1` so the content scrolls inside it, not the page:

```tsx
function MyApp() {
  return (
    <>
      <Header />
      <div className="flex min-h-0 flex-1">
        {/* your columns; a scrolling one gets min-h-0 (or min-w-0) and overflow-y-auto */}
        <Dock>
          <Conversation variant="dock" />
        </Dock>
      </div>
      <StatusLine />
    </>
  )
}
```

## Primitives

Import them from `@/sdk`. Each is a thin wrapper over the shell's own parts; the Agent surface is nothing but these.

| Primitive                                 | What it renders                                                                                                                                                                                                                                                                                                                                  |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `<Header>`                                | The surface's top bar: its children (by default the shown conversation's trail) and the `header.right` slot. It adds the sidebar and panel toggles when the surface renders them.                                                                                                                                                                |
| `<StatusLine />`                          | The bottom footer frame with the `statusline` slot beyond a phone. On a phone the host supplies the bottom row with the Views button and the owner body. The core keeps only the frame; the `status-line` extension owns the body, its `statusline.left` and `statusline.right` sections, the `status-line.layout` point and the phone grouping. |
| `<Conversation variant="main" \| "dock">` | The shown conversation: transcript and composer, filling their box. `main` centres a reading column; `dock` fits a narrow region.                                                                                                                                                                                                                |
| `<Dock title? side?>`                     | A collapsible, resizable side region, `right` by default; `title` (default `conversation`) labels it. Drag the inner edge to resize, double-click it to reset. Collapsed, it is a rail that pulses while the agent works. Open state and width persist per surface (`shell.dock.<surface>.<side>`).                                              |
| `<Sidebar />`                             | The `sidebar` slot as a left column, toggled with `mod+b`; nothing while the slot is empty. On a phone it is a drawer over the surface: a swipe right on the surface's `<main>` opens it, a swipe left closes it                                                                                                                                 |
| `<Panels />`                              | The right panel with every extension's panel tabs, toggled with `mod+alt+b`. Below desktop width it is a drawer: a swipe left on the surface's `<main>` opens it, a swipe right closes it                                                                                                                                                        |
| `<Slot name variant? />`                  | Any slot by name, each item in its own error boundary; `variant="inline"` for one-line places                                                                                                                                                                                                                                                    |

`<StatusLine />` and the host's phone frame keep only the footer frame, its safe-area classes and the phone Views button;
`status-line` (core tier) owns the line body with the owner column with section slots pattern, its two sections, the
default order, `status-line.layout` and the phone row and More popover. The composer's `Cwd` item reads `status-line.cwd`, which `workspaces` provides. `<StatusTarget />`
from `@/sdk` is the phone status-target element the composer's status folds into.

Everything else on a surface is your own components, styled like the rest of Ultimate (see [styling](styling.md)).
A transcript card (a subagent report, a message) is a `<Card>`: a bordered section with the brand accent on
its left edge; `className` adds layout, such as padding or `overflow-hidden`.
Pass the header your own title or controls as children: `<Header><span className="text-[13px]">12 open</span></Header>`.
