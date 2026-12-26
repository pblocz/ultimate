One full-screen page for the settings, after the built-in surfaces. It holds layout only: every section comes from the
extension that owns its behavior, so the page imports no extension. The extension is in the core tier and implements no
service.

## The page

`⌘K` **Open settings** shows it with no section open. The switcher lists it last, `orders: 80` after Memory (70), so the
existing `mod+1…9` keys do not move.

The page draws one row per supplied section, in the order a person sets things up: **Models & logins**, **Agents & model
families**, **Extensions**, then any other section by title (such as **Environment variables** and **Secrets**). A row shows a chevron, its title at 14 px medium and
its one-line summary in monospace 12 px at the right; a section without a summary shows only its title. A row is 14 px
above and below, 12 px at the sides, and a hairline separates it from the next. The rows sit in one centred column at most
768 px wide. An open row shows its body below it, with the row design of the panel the body came from.

The open rows are durable UI state (`ext.settings.open`), so they survive a reload, a restart and the next tab. A row
that is not open shows no body.

## A section

A section is `{ id, title, summary?, body }` (`Section` in `ui.tsx`), supplied through the `settings.section` web point:

```tsx
// extensions/models/web.tsx
import { provide, defineWebExtension } from '@/sdk'
import { openSettings, SettingsSection } from '@ultimate/ext/settings/ui.tsx'
import { useLoginsSection } from './section.tsx'

export default defineWebExtension({ provides: [provide(SettingsSection, useLoginsSection)] })
```

The page renders every provider's value with `AllProvided`, so a section appears only while its extension is installed and
enabled: there is no placeholder row for a section nobody supplies. A section is drawn inside the page, so its own
`useExtensionUiState` keys belong to `settings`; give each body a distinct key.

## Opening the page at a section

`openSettings(context, id?)` shows the page and records the section: a closed row joins the open set, and the page scrolls
to it. A request for a row that is open only scrolls. The page takes the request once it has scrolled, so the next visit
opens nothing by itself. The commands that name a section:

- `extensions` — **Extensions…**, and the status line's **project setup** reminder.
- `models` — **Model families…**, and the picker's **Model families…** row.
- `secrets` — **Secrets…**, and every missing-secret prompt and button.
- `subagents` — **Show agent definitions**.

## Look

The page draws the shell's `<Header>` with its title and `<StatusLine>`, then the rows in one scrolling column. On a phone
the shell's own bottom row stays; only the page's content is measured at 390 px.
