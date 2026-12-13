The extension list, one switch per extension, the project's own setup decision and the status line's reminder about it.
This is the **Extensions** section of the Settings page (`⌘K` → **Extensions…** opens the page at it). The extension is in
the core tier: it is the only way to turn an extension back on, and it holds the project decision.

The first run is not here; `onboarding` keeps it.

## The section

The section's row reads how many extensions are on, such as `47 on · 8 available`. Its body holds, in this order:

1. **Project**, with the name of the project at the right, the remembered decision in a sentence, and **About this setup**
   when the project has a `.ultimate/` of its own: it expands in place and shows the project's chips (the extensions it
   adds, the built-ins it turns on or off, and its agents and skills) and its `.ultimate/README.md` text behind "What's in
   it". Below it are the choices **This project's setup** and **Global setup**, and the button that copies the project's
   extension choices into `~/.ultimate/settings.json`. It asks nothing of @ultimate.
2. A **Secrets** line, with how many declared secrets are missing. It opens the Secrets panel, which is the Agent
   surface's right panel: the Settings page has no panel region of its own, so the click shows the panel there.
3. **Changes apply**, the scope of the switches: **this project** (available once the project's setup is chosen) or
   **everywhere**, with the file they save to below in monospace. Switches save everywhere by default: a project's
   settings file is usually committed, so a personal toggle never lands there by default.
4. **On** and **Available**, each extension with its name, its source (`built-in`, `yours`, `this project`), the layer that
   decided it (`core`, `default`, `your settings`, `project settings`, `its folder`, `setup not in use`), the first sentence
   of its README, and a switch. An open row shows its tools, contract, dependencies, contributions, declared secrets, the
   path, and then whatever other extensions add through the `extensions.extension-details` point. The open rows are
   durable UI state under `ext.settings.openExtensions`: a section body is drawn in the page's extension context, so this
   section must not read the page's own `open` key, or closing one detail row would close the whole section. A core-tier
   row reads
   `core` and its switch is on and disabled: the server keeps the core tier enabled whatever the settings say. A failed
   facet shows its error on the row. The list follows system info, so a change shows when it is live.

## The status line

The status line shows **project setup** while a project has a setup of its own (its `.ultimate/` holds extensions,
agents, skills or `settings.json`) and nobody decided on it. A project without such a setup shows nothing. An old
dismissal record of the removed Start here card does not hide the reminder, and `"onboarding": false` does not hide it
either. Clicking it opens the Settings page at the Extensions section. It sends nothing to @ultimate.

## Actions

`setup` reads the project's setup and what it would add; `decide` records whether this project's own setup applies;
`setExtension` turns one extension on or off in the user's or the project's settings and reloads extensions;
`adoptProjectSetup` copies the project's `extensions.enable` and `extensions.disable` into the user's settings;
`extensions` lists every installed extension with its source, deciding layer and README sentence; `details` returns one
extension's contract summary, catalogue edges and declared events.

Only the user makes `decide`, `setExtension` and `adoptProjectSetup`: the host refuses them to an agent's call
(`userActions`). `setup`, `extensions` and `details` are reads.

## The point

`extensions.extension-details` (declared in `points.tsx`, exported by `ui.tsx`) adds to an extension's open row. Its input
is the extension's name; a provider returns null for the others. `mcp` lists its servers there.
