The first-run prerequisites, the project setup reminder, and the Extensions panel that turns extensions on and off live
here.

These are generic settings. They depend only on `models` and `secrets`, and they work in an ordinary chat and on the
empty new-chat screen without `@ultimate` or a model turn. The extension is in the core tier and implements no service:
nothing here starts an agent, and no card asks the user to choose during a model run. Opening settings does not
initialize Git and does not change project trust.

## First run

The first run has only **Get ready**: two steps, connect a model provider and choose a model, and Continue. The model
step recommends a 1M+ context window for @ultimate, and names the chosen model's window when it is smaller. While no
default model is configured it pre-selects the first of `RECOMMENDED_MODELS` (`lib/families.ts`: Opus 5.5 through Claude
Code, then `openai-codex/gpt-6-astra`) with a login, else the first model with one, and links to Claude Code's setup
while that is logged out.

Continue saves the pre-selection, or a model picked in the dialog, as the default family's model with thinking high (the
models extension's `setDefault`), so new conversations start on it; a configured default is only replaced by a pick made
in the dialog. Continue stays disabled until a provider is connected and a model is available.

Continue then writes `~/.ultimate/onboarding.json` as `{firstRunDone:true}`. With a standing @ultimate it opens
@ultimate's conversation and puts the focus in its composer, creating that conversation when the machine has none yet.
It stays empty: nothing is sent to @ultimate, so what @ultimate reads first is the user's own first input. Creating the
conversation and moving to it write no message; the keeper records the event entries. Without a standing @ultimate, as
with the supercoordinator off, the view stays where it is and the run is recorded anyway.

⌘K **Get ready…** opens the dialog again whatever the recorded state, for example on a preview, which has its own copy of
`onboarding.json`. Escape or the close button records completion without changing settings, and closing returns the focus
to the composer. An automated browser (`navigator.webdriver`) does not get this dialog.

## Turning it off

The extension is core tier, so `extensions.disable` ignores it. A machine whose user knows Ultimate sets
`"onboarding": false` in `~/.ultimate/settings.json` (user settings only; a project cannot turn it off for its users).
`status` then reports `off: true` and `firstRun: false`, so no Get ready appears. The **project setup** reminder of an
undecided project stays, because nothing else asks. The Extensions panel and ⌘K **Get ready…** still work on demand.

## Status line

The status line shows **project setup** while a project has a setup of its own (its `.ultimate/` holds extensions,
agents, skills or `settings.json`) and nobody decided on it. A project without such a setup shows nothing.

An old dismissal record of the removed Start here card does not hide the reminder, and `"onboarding": false` does not
hide it either. Clicking it opens the Extensions panel at the project decision, and it sends nothing to @ultimate.

## Extensions panel

The right-panel tab (id `extensions`, palette **Extensions…**) shows the project decision, with the choices **This
project's setup** and **Global setup**, the Use this project's setup everywhere button, and every extension with its
source, deciding layer, README line and switch. The **Changes apply** control names the scope of those switches:
**this project** (available once the project's setup is chosen) or **everywhere**. Switches save everywhere
(`~/.ultimate/settings.json`) unless you pick this project: a project's settings file is usually committed, so a
personal toggle never lands there by default. A core-tier extension's switch stays on and disabled, its deciding layer
reads `core`: the server keeps the core tier enabled whatever the settings say. Failures show on the row; the list
follows system info.

**About this setup**, shown when the project has a setup of its own, expands in place inside the panel. It shows the
project's chips (`What it brings`: the extensions it adds, the built-ins it turns on or off, and its agents and skills)
and its `.ultimate/README.md` text behind "What's in it". It asks nothing of @ultimate.

Clicking a row opens it in place (open rows are kept in UI state): its tools with their description's first line,
contract summary, what it provides, needs and wants, actions, documents, events, web contributions, secrets, prompt
sections and hooks, and its folder. Empty groups share one dim line. Another extension adds more to an open row through
the `onboarding.extension-details` point (`points.tsx`, exported by `ui.tsx`; `mcp` lists its servers there).

## Actions

This default-on built-in exports browser actions. Settings choices and completion actions are user-only: agents
cannot apply them through codemode `ultimate.action`.

- `status`: `{ firstRun, off, project, adds }`: the first-run flag, the off switch, the project's setup with its
  decision and README, and `adds`, the project's agents, skills, extension folders, replacements and declared settings,
  inspected even while undecided.
- `firstRunDone`: records completion in the injected user home's `.ultimate/onboarding.json`.
- `decide { local }`: saves the project choice through Pi's `ProjectTrustStore` and reloads extensions/web facets.
  Linked worktrees share their main checkout's choice.
- `setExtension { name, enabled, scope }`: updates user or project settings, preserving other keys. Project writes
  require a local decision.
- `adoptProjectSetup`: merges project enable/disable lists into user settings.
- `extensions`: discovered names, sources, effective enablement, deciding layers and README first sentences.
- `details { name }`: the extension's contract summary (first api.ts or refs.ts doc sentence), the catalogue APIs it
  provides, declares, needs and wants, and the events its contract files define.

Undecided projects use global configuration. Only a local decision enables project extension folders, settings,
agents and skills. Settings and completion-marker writes use same-directory temporary files and atomic renames,
with two-space JSON and a trailing newline; `settings.ts` holds the writer.

## Stored history

Stored history is not migrated. Old `onboarding.start`, `walkthrough.start` and `onboarding.choice` entries stay as
records of their conversations. An `onboarding.choice` entry still renders its recorded summary, and it offers no
control.
