# Design patterns and decisions

This page names the design patterns that Ultimate uses and the rules for the choice between them. Each entry says what
the pattern is, when to use it, when not to use it, and where its mechanism is documented. The reasons for the rules
are in [Core and extensions](core-and-extensions.md) and [Conversations and branches](conversations-and-branches.md).

Read this page before you refine or implement a change that adds an extension, connects two extensions, stores data,
or adds a tool, an action or a piece of UI. Name the pattern that the change uses in the task. A change that needs a
pattern that this page does not name, or that uses a pattern against its rule, changes the design: ask the user, and
update this page in the same change.

## Dependencies and ownership

These rules decide where code goes. [Core and extensions](core-and-extensions.md) explains each one.

| Rule                                              | In short                                                                                                                                                                                   |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| One concern per extension                         | An extension with two concerns gives one of them to its own owner. Two extensions with one concern become one.                                                                             |
| The owner of the data owns the feature            | A new feature goes into the extension that already owns its data. A new extension needs its own contract for the same data.                                                                |
| Dependencies point toward the core                | A core-tier extension depends only on the core tier. `pnpm deps` fails on a cycle and on a core-tier extension that depends on an optional one.                                            |
| The agentic flow never depends on the coding flow | An agentic extension that needs a coding contribution declares an extension point, and the coding extension fills it.                                                                      |
| The core keeps its decisions                      | A core service applies its own rule. It does not ask an optional extension to allow or refuse an action.                                                                                   |
| The core holds no Git                             | `server/`, `shared/`, `lib/` and `web/` run no Git and hold no coding control.                                                                                                             |
| Helpers and text belong to their owner            | `lib/` holds general helpers, and a helper keeps process state in the host resource. A feature helper and a sentence about a tool stay in the extension that owns the feature or the tool. |
| One record of work                                | Backlog is the only record of work. A feature adds a view or a policy over it, never a second store.                                                                                       |
| One path for every conversation                   | A rule or an action applies to every kind of conversation. An exception needs the user's approval ([details](conversations-and-branches.md#one-path-for-every-conversation)).              |

## Patterns that connect extensions

### Service (the provider pattern)

An extension publishes a typed token in its `api.ts` with `defineApi<Service>()('<folder>')` and fills it with
`host.implement`. Another extension gets a handle with `host.need` or `host.want`.

- **Use it** when an extension calls code of another extension and needs the result now.
- **Do not use it** for "this happened" (use a durable event), for state that the browser reads (use a document), or
  for a call from the browser (use an action).
- **Example:** `messages` publishes `MessagesApi`, and `workspaces` calls `leaveNote` for the landing note.
- **Mechanism:** [Services in `api.ts`](../extensions/contracts.md#services-in-apits).

### Late binding of a provider

The handle from `need` or `want` finds the current provider at each member access. A handle that an extension takes at
setup therefore still works after the provider loads later or reloads. This is how Ultimate keeps an import of another
extension light: the consumer imports only the token and the types, never the provider's code.

- **Use it** always: take the handle once at setup and call through it.
- **Do not use** a dynamic `import()` to reach another extension. No extension does it, and `pnpm deps` counts a
  dynamic import as an edge, so it does not hide a dependency.
- **Mechanism:** [Services in `api.ts`](../extensions/contracts.md#services-in-apits).

### Server extension point

A lower extension declares a token named `<folder>.<point>` in its own `api.ts` and `want`s it. A higher extension
imports the token and `implement`s it. The lower extension imports nothing of the higher one, so the dependency keeps
its direction.

- **Use it** when a lower extension needs one contribution that a higher extension knows: a decision, a value, or an
  action during a call.
- **Do not use it** when several extensions each add a named contribution (use a kind registry), or when the lower
  extension only reports that something happened (use a durable event).
- **Example:** `lineage` declares `lineage.branch-work`, and `workspaces` fills it with the submission state of a
  branch.
- **Mechanism:** [Services in `api.ts`](../extensions/contracts.md#services-in-apits). The list of points is in
  [Core tier](../extensions/core-tier.md).

### Point owned by the core

A point that no extension owns is declared in `shared/`. The core and the extensions `want` it, and one optional
extension fills it.

- **Use it** only when the core itself and several extensions call the same contribution.
- **Example:** `ultimate.persona-application` in `shared/persona-application.ts` asks for the isolation of a
  conversation. `workspaces` fills it.
- **Mechanism:** [Channel host](../extensions/channel-host.md#stop-cancellation-and-configuration).

### Web point

A lower extension declares a point in its `ui.tsx` with `definePoint` and renders it. A higher extension fills it with
`provide` in its `web.tsx`. The render form decides how the providers combine:

| Form                               | Providers                                                | Use it for                                                         |
| ---------------------------------- | -------------------------------------------------------- | ------------------------------------------------------------------ |
| `<Provided point input>`           | One value. The last provider in discovery order wins.    | One value that one feature knows, such as a phase word on a row.   |
| `<AllProvided point input>`        | Every provider's value, in discovery order.              | A set of contributions, such as Settings sections or sidebar rows. |
| `<Rendered point input>{core}</…>` | Each provider gets the rendering so far and can wrap it. | A piece of UI that other extensions can change or replace.         |

- **Do not** put a control or a row of another feature into a lower extension's component. Let the owner provide it.
- **Mechanism:** [Web points](../extensions/contracts.md#web-points).

### Owner column with section slots

One extension owns a shell column and its default layout, while other extensions add named parts to its sections. The
core renders only the frame that holds the owner's slot; the owner column renders the body, its section slots and its
layout.

- **Use it** for a column with several contributions, such as the sidebar (`sidebar` in the `sidebar` slot) or the status
  line body (`status-line` in the `statusline` slot). The owner holds the default layout table and a `<owner>.layout` web
  point; each extension contributes `{ id, component }` to a section slot. The owner merges provider maps in discovery
  order, puts mapped contributions first by priority, and puts an unlisted contribution after them in its own `order`.
- **Do not use it** for one value (use a web point), or to hard-code another extension's parts into a slot of the core.
- **Example:** `sidebar.layout` for the sidebar sections and `status-line.layout` for the status line; `status-line.cwd`
  gives one value to the composer's `Cwd` item.
- **Mechanism:** [The sidebar](../extensions/slots.md#the-sidebar) and [the status line](../extensions/slots.md#the-status-line).

### Kind registry

An engine owns the durable part of a feature. Other extensions register named contributions, called kinds, and the
engine runs them. Each extension registers in `host.onOpen` and removes its entry in `host.onClose`.

- **Use it** when several extensions each add a named contribution that the owner runs or lists: a landing gate, a
  branch-start setting, an automation trigger.
- **Do not use it** for one contribution (use an extension point).
- **Note:** the service of a registry can have a point name. `lineage.branch-settings` is a point token whose service
  has a `register` call.
- **Mechanism:** [Kind registries](../extensions/registries.md).

### Durable event and reactor

The emitter appends an event in the commit that makes the change. A reactor in another extension handles each event
once, in its own transaction.

- **Use it** for "this happened" when other extensions act on it later or people read it in the history.
- **Do not use it** for a delivery that must happen exactly once and that feeds the result the owner reports: that
  stays a direct call, through an extension point when it calls up. Do not use it for work that must be done before the
  next step starts, such as before the first turn of a branch: call a point in the same transaction.
- **Mechanism:** [Durable events](../extensions/events.md#durable-events) and
  [Transactions](../extensions/events.md#transactions).

### Document

A conversation-scoped durable value that the server declares with `defineDoc` and the browser reads through a typed
`docRef`.

- **Use it** for durable state that the UI or another conversation reads.
- **Do not use it** for a read that must run only while a page shows it: use a polled action.
- **Mechanism:** [Documents](../extensions/documents.md).

### Action

A server function that the UI calls through a typed `actionRef`, and that an agent calls with `ultimate.action`.
`userActions` keeps an action for the UI only. `pollActions` marks a read that a surface polls.

- **Use it** for every call from the browser to the server.
- **Do not** let the browser `fetch` its own server routes.
- **One exception: file bytes.** Native elements (`<img>`, `<video>`, `<audio>`, a download link, a new tab) may `GET`
  `/api/files/<handle>` directly; browser code still calls actions and does not `fetch` that route. The core `files`
  registry is the one place that decides which file the browser may read, and the route relies on `admit`, not on a
  signed URL. Every registry rule applies to every kind of registration and open, and every reader of file bytes goes
  through `Files.open`. A reload does not wait on a file response. The route's browser check admits `Sec-Fetch-Site`
  `same-origin` or `none`, and on a plain-HTTP non-loopback origin a same-origin `Origin` or `Referer`; every other
  request answers 403. The reason: browsers send Fetch Metadata headers only to potentially trustworthy origins, which
  are HTTPS and loopback hosts; see [File route](../../extensions/web/README.md#file-route).
- **Mechanism:** [Actions](../extensions/actions.md).

### Wrapped tool

An optional extension changes the registration of a tool that another extension owns with `wrapTool`, while it is
enabled. The owner does not import it.

- **Example:** `memory` adds a sentence about the project memory to the description of `agent_message`, which
  `messages` owns. `messages` is core and cannot import `memory`.
- **Rule:** this is the only case. No rule decides yet between a wrap and an extension point. A new wrap is a design
  question for the user.
- **Mechanism:** [Core tier](../extensions/core-tier.md).

### Tool hook

An extension registers `beforeTool` or `afterTool` on `ToolTask` to apply one policy to the calls of every tool, such as a refusal with guidance or a change to the result.

- **Use it** when the policy belongs to data that the extension owns and must apply to tools that it does not own. Examples: `secrets` redacts secret values in tool results; `workspaces` blocks tool calls when the checkout is gone.
- **Do not use it** for a change to one tool. That change goes in the tool's owner.
- **Rule:** a refusal names the correct way. Codemode nested calls skip the tool hooks (`extensions/codemode/README.md`), so a check that must also apply inside a script runs there too.
- **Guard registry:** a check on `bash`, `process run` or `read` calls, which must also cover codemode, registers in the guard registry (`ToolGuards` in `coding-tools/api.ts`), not a `beforeTool` hook. A bash check gets the conversation and the call id. `cli-permissions` owns the allow, soft and hard levels in its one check, and its rules registry takes soft and hard rules only.
- **Mechanism:** Pi Durable `ToolHooks`; the guard registry in `coding-tools`.

### Layered setting

One key can be set in the user's settings file and overridden by the trusted project's settings file. `readLayeredSetting` in `lib/settings.ts` reads the project layer, then the user layer, with the key's own parse function. A value that the parse function rejects is ignored in its layer, one notice names the layer and the value, and the other layer applies.

- **Use it** for a setting that the user sets and a project overrides: the project value wins, and a rejected value counts as unset in its layer.
- **Do not use it** for keys that merge the layers by a rule, keys that only one layer reads, or settings that another file holds. Use that pattern instead; [Discovery and settings](../settings.md#settings-layers) lists them.
- **Opt-out:** `stopAtRejected` stops at the layer that sets the key, so the user value does not apply. `defaultDestination` uses it because a bad setting must not route work to another recipient. `instance.model` uses it with `quiet` and throws its own error instead of a notice. The reason is that a fallback can change the recipient or the model of work.
- **Example:** `commitTrailers`, `diagrams.mermaid`, `sidebar.recentConversations` and `summaryModel` read through `readLayeredSetting`. Each extension keeps its own parse function, and there is no central list of keys.
- **Mechanism:** `readLayeredSetting` in `lib/settings.ts` keeps its reported notices in the host resource. [Discovery and settings](../settings.md#settings-layers) states the default and lists the other settings patterns in use today.

## Decision guides

### Which channel

| The change needs                                                            | Use                                                                                   |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| A call to another extension, with the result now                            | A service                                                                             |
| A contribution from a higher extension to a lower one, with one provider    | A server extension point, or a web point in the browser                               |
| A column one extension owns with parts that other extensions add            | An owner column with section slots and its layout point (`sidebar`, `status-line`)    |
| A named contribution from several extensions, which one owner runs or lists | A kind registry                                                                       |
| A record that something happened, for reactors or for people                | A durable event                                                                       |
| Durable state that the UI or another conversation reads                     | A document                                                                            |
| A call from the browser, or from an agent to an extension                   | An action                                                                             |
| File bytes for a native element (`/api/files/<handle>`)                     | One admitted file route over the core `files` handle registry, plus the browser check |
| A delivery that must happen exactly once and feeds the owner's result       | A direct call, idempotent by request id                                               |
| An ephemeral message between browser components                             | The browser `events` bus ([Browser events](../extensions/events.md#browser-events))   |

### `need` or `want`

- `need` a core-tier service: the core tier is always on.
- `want` an extension point, including the owner's own point.
- `need` an optional service when the feature cannot work without it. The host then reports the missing provider while
  the provider is off. It does not turn the provider on.
- `want` an optional service when the feature keeps working without it. Handle the absent provider in each call, and
  state in the README what the feature does without it. Example: `lineage` and `workspaces` want `memory`.

### Server point, web point, or both

Declare a point on the side where the lower extension's code needs the contribution. Declare both when the lower
extension decides something on the server and shows it in the browser. Example: `lineage` declares `lineage.branch-work`
for the server and `lineage.branch-row` for the browser, and `workspaces` fills both.

### Keep a stored name, or rename it

Keep every stored name: document kinds, entry kinds, event names and task kinds. Rename code names: tokens, action
refs, point names and facet ids follow the new owner, with no alias. See
[Stored data and compatibility](../durability.md#stored-data-and-compatibility).

### Smaller choices

- **`defineEntry`:** use it for a typed non-model entry that the transcript stores and a renderer draws, such as the
  lander entry or the summary entries. No rule separates it further from a document yet.
- **`reloadOnSettings`:** set it when the facet reads settings at install, so that a settings change reinstalls it
  ([Lifecycle](../extensions/server.md#lifecycle)).
- **Layered settings:** read a key that the user and the project can both set through `readLayeredSetting` (see
  [Layered setting](#layered-setting)).
- **`order`:** set it only when a prompt section or a tool must come at a fixed place
  ([Order and prompt sections](../extensions/server.md#order-and-prompt-sections)).
- **Prompt section or note:** a prompt section stays the same between turns. Text that changes goes in a
  `beforeInput` note.

## Rules by area

| Area                                   | Page                                                                                    |
| -------------------------------------- | --------------------------------------------------------------------------------------- |
| Stored data, history and compatibility | [Stored data and compatibility](../durability.md#stored-data-and-compatibility)         |
| Arguments and defaults of actions      | [Design rules for actions](../extensions/actions.md#design-rules-for-actions)           |
| Work inside and after a transaction    | [Transactions](../extensions/events.md#transactions)                                    |
| UI                                     | [Design rules for UI](../extensions/styling.md#design-rules-for-ui)                     |
| Tests                                  | [Testing](../testing.md), with [Test design](../testing.md#test-design)                 |
| Text that ships to every project       | [Text that works in any project](core-and-extensions.md#text-that-works-in-any-project) |

## Text that models read

- A skill, an agent definition or a prompt section states a rule in generic terms. The project instructions give the
  commands and paths.
- A sentence about how a tool works belongs to the extension that owns the tool.
- The schema of a tool is an instruction: every model reads it on every call. List each field only at the level where
  it is valid. Give a misplaced field a targeted error from a `prepareArguments` hook, not a second field list (ULT-85).
- State the rules of a skill as what to do. To take an option away, remove the option from the skill. Do not add a
  prohibition (ULT-93).
- When every agent must know that a core feature exists, an always-on core prompt section names the feature, where
  to set or read its value, and the installed documentation for the full rules. Keep the rules in the documentation.
  A skill in an optional extension disappears when that extension is disabled, and an agent does not look for a
  skill it does not know exists.

## Where decisions are recorded

- A lasting decision, such as a principle, a boundary between modules, a dependency rule or the reason for a design,
  goes into the architecture pages or into this page.
- A choice that applies to one task stays in that task.
- Ultimate keeps no separate architecture decision records. The reason for a choice goes next to the design that it
  explains.
- A settings key goes into [Discovery and settings](../settings.md) in the same change.
- The details of one extension go into its `README.md`.
