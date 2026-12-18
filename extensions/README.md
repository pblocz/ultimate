# Writing extensions

Almost everything in Ultimate is an extension: tools, prompt sections, tool renderers, the status line, panels, and
whole apps, called surfaces. Even the Agent surface, the conversation you probably talk to Ultimate in, is one
(`agent`). The web core only provides the frame: a surface host, the primitives surfaces are built from, the live data
layer, the transcript, the composer, and the command palette. New UI is a new extension folder. Copy the closest
existing extension and change it, then open only the [topic](#topics) you need:

- A full-screen app with the agent docked beside it, or server data in the UI (actions):
  [the Commits example](../docs/extensions/example-app.md).
- A surface made of the shell's own parts: `agent`. A status-line item: `status-line`.
- Tool renderers (diffs, terminals, images): `coding-tools`, `instance`, `processes`.
- A right-panel tab: `info` (key/value sections), `tasks`, `subagents`.
- Toolbar buttons, dialogs, commands, a popover: `models`.
- A status-line action, an entry renderer over core: `self`.
- An extension document in the UI (`useDoc`): `codemode` (renderers), `models` (`useDoc`); a renderer for
  your document (Documents tab): `codemode`.
- Toasts or other global overlays: `notices`.

## An extension's files

An extension is a folder `<name>/` in `extensions/` (built-in), `~/.ultimate/extensions/` (user),
`<project>/.ultimate/extensions/` (project), or a package that settings list (see
[places](../docs/extensions/places.md)):

- `server.ts`: agent and server, a Pi Durable extension (tools, prompt sections, hooks, documents) and its `actions`.
  Reinstalled on save; running tool calls finish on old code.
- `web.tsx`: UI, `export default defineWebExtension({ … })`. Rebuilt on save; open pages switch to the new bundle.
- `api.ts`, `refs.ts`, `ui.tsx`: its [contracts](../docs/extensions/contracts.md) for other extensions; live with the
  facets that import them.
- `agents/`: optional agent definitions; disabled extensions supply no definitions.
- `skills/<name>/SKILL.md`: optional skills and supporting files. Disabled extensions supply no skills.
  User and trusted project skills override extension skills by name. See [precedence](../docs/settings.md).
- `README.md`: what it does; the first paragraph is shown in the UI, so open with a sentence, not a heading.
  Required; read on change.
- `test/`: its tests, which are not part of the extension: saving one reloads nothing, its classes stay out of the
  stylesheet, and its imports are free of the contract rules (they still use names outside the folder) and stay out of
  the dependency graph. See [Tests](#tests).

An extension can hold only `README.md` and `skills/`: it then has no server or web facet, and Ultimate still lists
it and enables it by default.

Files ending in `.ts` belong to the server facet, files ending in `.tsx` to the web facet: split a large `web.tsx` into
more `.tsx` files in the same folder (see `coding-tools/diff.tsx`). The folder name is the extension name; a
`server.ts` extension must use it as its `name`.

Each web facet loads on its own. If it fails to compile, throws, or exports a contribution of the wrong shape (such as
`surfaces: {}` instead of an array, or a command without `run`), an error card names it and the rest of the UI keeps
running; its previous version stays installed until the fix lands. Every contribution renders inside its own error
boundary, so a crashing component shows a compact card where it was.

## A first extension

```tsx
// extensions/hello/web.tsx
import { defineWebExtension, useConversation } from '@/sdk'

function Entries() {
  const { entries } = useConversation()
  return <span>{entries.length} entries</span>
}

export default defineWebExtension({
  slots: { 'statusline.left': [Entries] },
})
```

Add a `README.md`, and the item appears in the status line.
For a project extension, use `<project>/.ultimate/extensions/hello/` instead; it is enabled automatically too.
No restart, no reload.

## Conventions

- One feature per folder; the folder name is the extension name; a README is required. Keep it small.
- Prefer documents, commands, events, or the SDK. Another extension's runtime code is reached only through its
  `api.ts` on the server and its `ui.tsx` in the browser; type imports are free. Lint enforces both.
- Import the core and other extensions by name, such as `@ultimate/ext/messages/api.ts` or `@ultimate/lib/exec.ts`,
  never by a relative path that leaves the folder; see [import by name](../docs/extensions/contracts.md#import-by-name).
- Use `lib/` for general utilities and stateless helpers for core behavior. Keep feature helpers with the extension
  that owns the behavior. See [where helpers belong](../docs/architecture/core-and-extensions.md#where-helpers-belong).
  Examples in `lib/` are `exec.ts` (run a program), `json-file.ts` (read, atomic write, serialised update), and
  `entries.ts` (`isInput`). The helpers reload with the extensions that import them. `lib/` holds no state and imports
  no extension or `web/` code. Only `agents.ts` reads the core project trust decision at runtime. `lib/` runs no Git.
- Git helpers for user repositories are the local package `ultimate-project-git-support`
  (`extensions/project-git/support/`): `run` (the `git` wrapper), `checkout` (isolation checks), `github`,
  `backup-identity` (a project's GitHub key), `token-weight` and `reset-report`. An extension that uses them declares
  `"ultimate-project-git-support": "workspace:*"` in its own `package.json` and is listed in `pnpm-workspace.yaml`. The
  package is installed, not enabled: it works whether the `project-git` facet is on or off.

## Tests

A built-in extension keeps its own tests in `extensions/<name>/test/`:

- `test/*.test.ts`: fast tests, in-process on scripted model responses; no real waits, no spawned processes.
- `test/web/*.test.ts`: fast tests of its browser code (type-checked with the web project).
- `test/e2e/*.test.ts`: tests that need real restarts, multiple servers, spawned processes, or a browser.

Follow the [fast test policy](../docs/testing.md). Avoid full server starts and use at most one per extension's
fast suite. Share source copies only when tests do not modify them. Target less than 10 seconds per extension.

`pnpm test extensions/<name>/` runs one extension's fast tests and `pnpm test:e2e extensions/<name>/` its e2e tests;
`pnpm test` and `pnpm test:e2e` run every extension's with the core's. Tests import the shared helpers and fixtures
from the top-level `test/` (`@ultimate/test/helpers.ts` with `fauxServer`, `temp` and `until`), and may import the
core and other extensions directly, by name, to set them up. A test that exercises several extensions as one flow, with none of them its
subject, stays in the top-level `test/` with the core's tests.

In a user or project extension the `test/` folder is ignored the same way (no reload, no stylesheet classes), but
Ultimate's `pnpm test` does not run it: run those tests with the runner of the repository that holds them.

## Topics

One file each in `docs/extensions/`:

- [places](../docs/extensions/places.md): built-in, user and project folders; enabling, disabling; tool-name
  layering; declaring secrets; agents and skills.
- [server](../docs/extensions/server.md): server facets, the `ExtensionHost` fields, lifecycle and resources,
  `onReady`, `reloadOnSettings`, `order`, prompt sections.
- [channel host](../docs/extensions/channel-host.md): `host.channelHost()` for chat adapters: operations, readiness
  and admission, input, history cursors, watches and recovery, safe output, cleanup.
- [design patterns](../docs/architecture/patterns.md): the named patterns, when to use each one, and the decision
  guides. Read it before you choose how two extensions connect.
- [registries](../docs/extensions/registries.md): kind registries, where several extensions register named
  contributions that one engine runs.
- [contracts](../docs/extensions/contracts.md): `api.ts` services and extension points, `refs.ts`, `ui.tsx`, web
  points, the `api-*` lint rules.
- [core-tier](../docs/extensions/core-tier.md): the always-on core tier, its layers, one-way dependencies,
  `pnpm deps`.
- [coding workflow](coding-workflow/README.md): the optional coding agents, skills, and prompt rules.
- [lineage](lineage/README.md): branches, notes, In flight, the Earlier and Concluded lists and Branch mode.
- [memory](memory/README.md): the project memory, the memory tools and the Memory surface.
- [workspaces](workspaces/README.md): Git checkouts, the lander, the lander row and the landing mark.
- [supercoordinator](supercoordinator/README.md): the standing coordinator, its row and `messages.workflow`.
- [events](../docs/extensions/events.md): durable events and reactors, today's events, the browser `events` bus,
  `useReady`.
- [actions](../docs/extensions/actions.md): server `actions`, `ActionContext`, `useAction` and `api.action`,
  `userActions`, `pollActions`.
- [documents](../docs/extensions/documents.md): exporting documents, Documents tab renderers, the `/api/events`
  stream.
- [slots](../docs/extensions/slots.md): the `defineWebExtension` keys, the slot table, panels, the surface
  contribution.
- [renderers](../docs/extensions/renderers.md): tool, link, code-block, entry, inbox and composer renderers; message
  actions, details and labels; compact mode.
- [commands](../docs/extensions/commands.md): palette commands, shortcuts, `when`, dialogs.
- [surfaces](../docs/extensions/surfaces.md): full-screen apps, switching, layout, primitives.
- [example-app](../docs/extensions/example-app.md): a complete Commits app; building an app step by step.
- [sdk](../docs/extensions/sdk.md): `@/sdk` hooks, `api`, helpers, UI state, `ConversationScope`.
- [styling](../docs/extensions/styling.md): components, theme tokens, `data-ui` theming hooks.
- [introspection](../docs/extensions/introspection.md): the call trace; inspecting yourself with codemode.
