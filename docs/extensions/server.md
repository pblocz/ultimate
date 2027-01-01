# Server facets: host, lifecycle, tools and prompt

Part of the [extension guide](../../extensions/README.md).

`server.ts` exports a Pi Durable extension, `defineExtension({ name })` with the folder's name, or a factory
receiving the `ExtensionHost` below. See `prompt/` for prompt sections and `coding-tools/server.ts` for tools; the
root `AGENTS.md` explains reloads and durability. Local imported modules reload with the facet; a failed load leaves
the previous version installed. Besides the extension it may export `docs` ([documents](documents.md)), `actions`,
`userActions` and `pollActions` ([actions](actions.md)), `secrets` ([secrets](places.md#secrets)),
`reloadOnSettings` (below) and `order`.

## Deferred tools

A tool registered with `deferred: true` is not offered to the model by default. An agent gets it only when its
[definition](../../extensions/subagents/README.md) names it: in `deferredTools`, in `tools` when it has that list, or in
an overlay's `addTools` or `deferredTools`. Other tools can still call a deferred tool. Use `deferred: true` for a tool
that only some agents need, such as `branch` or `remember`.

## Order and prompt sections

Server facets may `export const order = -100`: lower values come first, with the default 0 keeping discovery order
(built-in → user → project, then folder name); changing it reorders the server prompt and tools once.

Prompt sections stay stable between turns: the same conversation renders the same text every time, so the prompt
stays cached. Anything that changes while a conversation runs (a count, a list, a time) goes in a per-input note
from a `beforeInput` hook instead. For example, `todos/server.ts` does not list open to-dos in a section; its
`beforeInput` returns a note only when the list changed since the conversation last saw it.

## Extension host

Server factories receive exactly these `ExtensionHost` fields (import its type only from `server/extensions.ts`):

- `ultimateRoot`, `projectRoot`, `userHome`, `home`: source, work, user and instance-state roots.
- `modelRuntime`, `settings`: Pi model/auth runtime and settings.
- `models()`: model descriptors, including availability.
- `skills(cwd)`: the skills that folder loads, as `{ skills, diagnostics }` with Pi's warnings and the overlay warnings: enabled extensions' skills, then `cwd`'s `.pi/skills`, user and trusted project skills. Each has `scope`, `overrides`, `basePath` (the base `SKILL.md`) and `overlays` (the merged marker file paths); with overlays, `filePath` and `baseDir` point to the merged copy under the runtime home's `skills/` folder. An extension skill also names its owner in `extension`. See [skill precedence](../settings.md).
- `restart(approved)`: request a verified core swap; the async callback records the approved generation before activation.
- `scanSubmissions(query, limit, cursor, caller)`: a page of committed submission records; it exists until Pi Durable exposes submission scans publicly.
- `database`: this home's `state.sqlite`.
- `build()`, `system()`, `extensions()`: current build, system and extension inspection.
- `conversations()`: every conversation's summary, as `useConversations()` gives the web; empty until the harness is open.
- `channelHost()`: the channel-facing conversation service for chat adapters, scoped to this facet; see [channel host](channel-host.md). Its operations fail with `unavailable` before the harness opens, and its mutations wait for readiness.
- `projects()`: the user's central project homes read from their JSON manifests, never another project's SQLite; includes this home and live supervisor URLs.
- `projectSetup()`: whether the project has `.ultimate/` setup, the decision of its root (a linked worktree's main checkout) and its capped README.
- `projectSettings()`: the project's parsed settings, only after a local decision; otherwise empty.
- `projectExtensions()`: a read-only inventory of the project's extension folders, including replacements of active extensions.
- `setProjectDecision(local)`: remember the local/global choice and apply it through the live settings reload.
- `reloadExtensions()`: apply settings writes to the registry, browser facets and styles before returning.
- `setEnabled(changes, scope)`: write `extensions.enable` and `extensions.disable` for the names in `changes` to user or project settings; `reloadExtensions()` applies them. Rejects a project write before the project is local.
- `agentFolders()`: the `agents/` folders of the enabled extensions in the manager's list, in precedence order; some may not exist.
- `invoke(name, action, args, signal, conversationId?)`: call an installed extension action on behalf of a conversation; rejects user-only actions.
- `harness()`, `uiState(context)`, `doc(kind)`: durable harness, root UI snapshot and exported conversation document token.
- `implement(api, value)`, `need(api)`, `want(api)`, `catalogue()`: publish and use typed process-local services; see [contracts](contracts.md). Registrations are staged until installation succeeds, replaced on reload, and removed when the facet is disabled, removed or closed; a failed replacement keeps the old provider.
- `metadata`: the core's `ultimate.metadata` conversation document, `{ title?, label? }`; the shell names a conversation
  by them, so set them on conversations you create (`subagents` labels each child with its definition).
- `emit(tx, event, data)`, `react(name, events, handler)`, `eventLog`: durable events; see [events](events.md).
- `trace`: the recorded calls (services, actions, reactor runs, tools); see [tracing](introspection.md#tracing).
- `access.allow({ origin, verify })`: register an HTTP origin with an identity verifier; returns a disposer and is automatically removed when the facet unloads or reloads. HTTP, API, and websocket upgrades use the same admission rules.
- `notice(message, { untilSecretSet }?)`: publish a warning notice and retain it in this facet's system diagnostics until unload or reload. If `untilSecretSet` names a saved secret that is not disabled, hide the notice from current diagnostics. Its event history stays unchanged.
- `resource(key, create)`, `onOpen(callback)`, `onRelease(callback)`, `onClose(cleanup)`: shared reload-stable resources, async work each
  time the harness opens (at once if it is open; the server serves once it settles; reads work, conversation mutations wait for `onReady`), async work each time before it closes while the process stays (a core swap; drop commit subscriptions there), and async cleanup. Facet-level callbacks are removed on unload/reload, with cleanup run before the replacement opens. Callbacks registered inside a shared resource's creation belong to that reload-stable resource and survive until server shutdown.
  Keep process state in a resource (running children, in-flight promises, flags) and never capture document or task
  tokens in it. A shared registry may hold a facet function from a loaded facet when the owner removes it in `onClose`
  and each install registers it again, as the landing gates do. A facet function with no cleanup goes stale on reload:
  the old install's function stays, and a new registration under the same key throws.
- `onReady(callback)`: finite async work each time the harness accepts public work, after this facet's `onOpen`
  callbacks succeed; start channel listeners here. See [lifecycle](#lifecycle).
- `onLoadError(callback)`: run `callback(name, error)` each time an extension's server facet fails to load; facet-scoped.
- `onBeforeLoad(callback)`: run and await `callback()` before each extension reload, web build and restart, so none reads a checkout or packages still being written. When it throws, a reload or build goes on with a notice and a restart is refused with the message; facet-scoped.

## Extension manager

`server/extensions.ts` is the one extension manager. It finds the extension folders, installs the packages, keeps the
list, watches for changes, enables and disables, and loads the server facets. It stays the one runtime owner of the
extension list, the extension settings and the watches; other runtime parts read its list. It also watches each local
package root and runs discovery again when a folder is added or removed or `package.json` changes, without another
dependency install. No other module runs discovery or reads the extension settings; `server/discovery.ts`,
`server/extension-settings.ts` and `server/extension-packages.ts` serve only the manager. The rule for the extension
folders in an `extensions/` folder and their core tier is shared from `lib/extension-folders.ts` with the tools that
read extension folders without a server: Vite name resolution, lint, `pnpm deps` and `scripts/check-extension.ts`.
Sources, packages and precedence: [where extensions live](places.md).

| Operation                                  | Accepts                                                                                                                          | Returns                                                                                                                                       | On failure                                                                                                |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Install, at start and on a settings change | The `packages` of user and trusted project settings                                                                              | The installed package folders                                                                                                                 | The package is skipped with a notice; the load goes on. Tried again at the next start or settings change. |
| `list()`                                   | Nothing                                                                                                                          | The extensions of the trusted scopes as last discovered, each with `name`, `path`, `target`, `source`, `files`, `core`, `enabled` and `error` | A folder that cannot be read is in the list with `error`.                                                 |
| `watch(listener)`                          | `({ file, structure }) => void`, called for a changed file in a listed folder, and with `structure: true` after the list changed | A function that stops the listener                                                                                                            | A listener that throws is logged; the others still run.                                                   |
| `agentFolders()`                           | Nothing                                                                                                                          | See the host field above                                                                                                                      | None.                                                                                                     |
| `setEnabled(changes, scope)`               | See the host field above                                                                                                         | After the write                                                                                                                               | Rejects for an undecided project; an unreadable settings file is not overwritten.                         |

The server's Vite plugin, the web build child (`WebBuildRequest.extensions`), the web bundle, agent discovery and the
`extensions` extension read the manager's list. The web bundle watches only `web/`, `vite.config.ts` and
`pnpm-lock.yaml` itself.

## Lifecycle

Facet-registered `onOpen` and `onClose` callbacks are facet-scoped: they end on reload, disable, or unload. An `onOpen` registered after installation while the harness is already open runs immediately. Cleanup failures produce notices and do not stop the remaining facet cleanups. Callbacks registered synchronously inside a `resource()` factory are process-scoped and survive reloads until server shutdown. Process-scoped cleanups settle independently; failures produce notices without preventing core shutdown.

Each activation has this order: the harness opens, `onOpen` callbacks run (reads and watches work, conversation mutations fail with `unavailable`), the web adapter is prepared, the harness resumes, public admission opens, then `onReady` callbacks run. `StartedEvent` commits before `onOpen` and does not mean ready. A facet's `onReady` callbacks run once in each activation and only when its `onOpen` callbacks succeeded; a hot enable or reload runs the facet's `onOpen` callbacks, then its `onReady` callbacks, and a registration on a ready facet runs at once. A failed `onReady` callback produces a notice for its facet and does not stop the runtime or other facets. Callbacks for a facet or activation that is no longer current do not run.

A core release and the final shutdown both close public admission before any cleanup. Operations that entered before then settle before storage closes; model runs and queued follow-ups are left to durable recovery. A release runs `onRelease`; final shutdown runs `onClose` without `onRelease`, so cleanup that both need must be safe to repeat. See [channel host](channel-host.md#lifecycle-and-cleanup) for channel watches.

A server facet can export `reloadOnSettings = true` to reinstall on live settings changes even when its enablement is unchanged. Its scoped lifecycle callbacks and access registrations are cleaned up before its replacement opens.

## Remove an extension

A search for imports does not find every reference to a removed extension. Do these steps too:

1. Run the type check. A global type declaration can reach a file through an import chain that went through the removed extension. If a type is no longer found, declare it in the file that needs it. Do not restore the deleted module only for its type.
2. Search the documents, the configuration, the agent definitions, the skills and the prompt text for the extension's names and features, not only for its paths. Remove or correct each claim that is no longer true. In ULT-95.1, the first landing audit found claims that the first search did not find.
3. Merge the target branch again before you finish, then run the import search and the type check again. A file that arrived after the task was written can import the removed extension, as in ULT-95.6.

Type imports from `server/` are fine. Runtime imports need a host capability or a visible lint exception.
