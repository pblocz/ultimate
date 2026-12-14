The first run: the prerequisites no conversation starts without. These are generic settings. They depend only on `models`
and `secrets`, and they work in an ordinary chat and on the empty new-chat screen without `@ultimate` or a model turn. The
extension is a built-in, on by default, and implements no service: nothing here starts an agent.

The extension list, its switches and the project's setup decision are not here: they are the **Extensions** section of the
Settings page, in `extensions/extensions/` (`⌘K` → **Extensions…**). This extension keeps the first run, and the
`"onboarding": false` setting that skips it.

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

The setup cards of the old coding onboarding are gone (ULT-95.7), but stored `onboarding.choice` entries still exist
in old transcripts. `web.tsx` still renders them by their kind, as a plain record with no control. Keep that renderer:
do not remove it, and do not bring back the setup cards to render old entries.

## Turning it off

The extension is outside the core tier, so the Extensions switch in the Settings page or
`extensions.disable: ["onboarding"]` in `~/.ultimate/settings.json` turns it off. With it off there is no Get ready
dialog, no ⌘K **Get ready…** command and no `status` or `firstRunDone` action.

A machine whose user knows Ultimate can instead keep the extension on and set `"onboarding": false` in
`~/.ultimate/settings.json`. The host reads this setting only from the user settings, so a project cannot skip the
first run for its users. The automatic dialog then does not open, while ⌘K **Get ready…** still works on demand.
`status` reports `off: true` and `firstRun: false`.
The status line's **project setup** reminder is not this extension's, and it follows the project decision alone.

## Actions

`status` reads the first-run flag from the settings and the marker file; `firstRunDone` writes the marker. Only the user
records it: the host refuses `firstRunDone` to an agent's call (`userActions`).
