A project switcher at the window's left edge and in ⌘K: each Ultimate that runs on this machine, with its live state, one click away. Each project stays a separate process with its own history; the rail only opens it.

## How it works

- **Rail** (`shell.rail`): one row for each running project, in the order of `host.projects()`. It shows only while two or more projects run, and never on a phone.
  - Collapsed, the rail is a column of colour swatches, one for each project. The colour is the sidebar header's rule (`projectSwatch` in `extensions/lineage/sidebar.tsx`), so a project has one colour in the sidebar and in the rail. The current project's swatch is wider and full colour, with a ring and a brand bar on the edge. The other swatches are slightly faded until hover.
  - Hover opens the rail over the app at 272 px, with the header "Projects N" and a pin button. The pin keeps the rail open beside the app. The pin is one value for every instance on this machine, in `~/.ultimate/projects-rail.json`, so a jump to another project keeps the rail as it was.
  - An open row shows the project's folder name and its `:port`.
  - Live state shows on the swatch. A project with questions that wait for the user's answer has an amber ring with a faint halo, and its open row shows the amber count. A project with a working agent and nothing waiting has a soft glow of its own colour that rises and falls. A project whose `status` did not answer shows a plain swatch. The footer sums it up (`1 for you · 2 working`), and the collapsed rail shows an amber dot while a project waits.
  - The rail reads `list` every 4 s while the tab is visible, and stops while the tab is hidden.
- **Links.** A row is a plain link to the project's `/`, which opens its @ultimate. A click opens it in this tab, and a mod-click or a middle-click opens a new tab. The row of the current project has no link.
  - On a loopback page (`127.0.0.1`, `localhost`, `[::1]` or `*.localhost`), a row links to the project's loopback URL.
  - On any other page, a row links to the page's own protocol and host, on the project's port, for example `http://192.0.2.10:4748/` from a page on `http://192.0.2.10:4747`. The reason: such a page is opened from another machine, through `remoteAccess.origins` ([Discovery and settings](../../docs/settings.md)), where a loopback address names the wrong machine. A project whose origin `remoteAccess.origins` does not list answers 403.
  - The old page stays until the new one paints, which takes seconds while the target builds its web bundle. So a click pulses the swatch, the row says "opening…", and a thin brand bar runs along the top of the window. Back clears it, and it clears after 15 s if the new page never paints.
- **Picker:** ⌘K → "Go to project…" lists the same projects, and typing filters them by name. Enter opens one in this tab, and ⌘/Ctrl+Enter opens it in a new tab.
- **Phone column** (`views.menu`): inside the phone's Views menu, a Projects column shows one row for each running project
  while two or more run. Each row shows the project's colour swatch, name, port and live state: the current project in
  brand with "this tab", a waiting project with the amber ring and its count, and a working project with the glow.
  A row for another project is a link with the same rule as the rail; the current row has no link. The "Go to
  project…" row below the rows opens the picker. The rows scroll inside a region four rows high (176 px). The column
  reads `list` every 4 s while the menu is open and the page is visible, and stops while the page is hidden. Until the
  first answer it renders nothing; a failed first read reads "Could not read the projects.".

## Files

- `server.ts`
  - `list` → `RunningProject[]` (`refs.ts`): each project that `host.projects()` reports as running, with its URL, and `current: true` for this instance. `busy` and `waiting` come from each instance's `status` action (`busy` and `questions.count`). This instance answers in process. Every other instance answers over loopback: `list` posts to its `/api/extensions/status/actions/status` with that instance's own origin as the `Origin` header, as [Actions](../../docs/extensions/actions.md) permits, and waits at most 1.5 s. An instance that does not answer in time is listed without `busy` and `waiting`.
  - `pin`, `{ pinned? }` → `{ pinned }`: the shared pin in `~/.ultimate/projects-rail.json`, written first when `pinned` is given. A `pinned` that is not a boolean fails with `pinned must be a boolean`.
- `links.ts`: the link rule above.
- `rail.tsx`: the rail and the opening bar.
- `menu.tsx`: the Projects column of the phone's Views menu.
- `picker.tsx`: the ⌘K picker.
- `web.tsx`: registers the rail, the Projects column, the opening bar, the picker and the command.
