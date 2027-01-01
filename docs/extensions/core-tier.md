# Core tier

Part of the [extension guide](../../extensions/README.md).

The core tier is the fixed heart of Ultimate that every other extension may rely on. An extension joins it with one
line in its `api.ts`, `export const tier = 'core'`; the line may end with a semicolon (`export const tier = 'core';`),
which Stryker's printer adds when it reprints a mutated `api.ts`. `coreTier` in `shared/extension-api.ts` reads it;
nothing in `server/` names the extensions. A user or project folder is core only when it replaces a core built-in of
the same name. Discovery reads the line: a core-tier extension stays enabled whatever `extensions.disable` says (the
ignored entry becomes an extension diagnostic), and `ExtensionInfo.core` marks it, so the Extensions section of
Settings shows it as
`core` with a locked switch. Being always on, a core-tier service is there for every extension: consumers `need` it.
`want` is for optional extensions' services and for extension points, which another extension fills. An optional
extension can still be a required provider for another optional extension. If the provider is disabled and its
dependent stays enabled, the host reports the missing provider. It does not enable the
provider automatically. `test/e2e/disable-each.test.ts` checks both cases.

Today's core tier: agent, prompt, coding-tools, cli-permissions, documents, files, conversations, models, notices,
secrets, settings, extensions, theme, subagents, messages, sidebar and status-line.

`settings` is the page: one full-screen surface that collects configuration, and nothing else. It is core because a
person reaches every setting there, and because it imports no extension: each section arrives through its
`settings.section` web point. `extensions` is the extension list, the switches, the project's setup decision and the
status line's reminder about it. It is core because it is the only way to turn an extension back on, and because the trust
decision is the user's alone: the host refuses those actions to an agent. It also owns the
`extensions.extension-details` point that `mcp` fills, so an extension's open row can show more of it.

Dependencies point one way. A core-tier extension imports (runtime or type), needs and wants only core-tier
extensions; lint's `core-tier-deps` enforces the imports, and the catalogue has no cycles. `pnpm deps`
(`scripts/deps.ts`, part of `pnpm check`) prints the graph between built-in extensions, from every import (runtime,
type, re-export, dynamic) and every `need`/`want` of another extension's token, and fails on a cycle or a core-tier
extension depending on an optional one. The core layers, lowest first, each depending only on layers below it:

1. prompt, coding-tools, documents, files, notices, settings, theme: stand alone. `files` is the durable
   registry of file handles and the access rules that every registration and every open follows.
2. models and secrets. `secrets` imports `settings` for the `settings.section` point and `openSettings`, and needs
   `coding-tools` for the guard registry.
3. conversations: titles, summaries, overview, concluding; `ConversationRef`, `FeatureTag`, `AgentMark`.
4. subagents and status-line: child conversations and standing agents; the status-line body, its sections and the
   `status-line.layout` and `status-line.cwd` points.
5. messages: delivery, replies, the shared park helper, and optional points.
6. `cli-permissions`: command rules, allowances, the CLI permissions Settings section and the `request_permission`
   tool. It imports `settings` for the `settings.section` point and `conversations` for `ConversationRef`, and needs
   `coding-tools` for the guard registry and `messages` for the shared park helper.
7. extensions and agent. Extensions is the extension list and the project decision, and registers no tool: it is UI over
   settings and project trust. It imports `settings` (the section point) and `secrets` (the secret list).
8. sidebar: the sidebar column and its three sections (`sidebar.header`, `sidebar.main`, `sidebar.footer`), the title
   row, the pinned chats, the ordinary conversation list and the `sidebar.layout` point. `lineage` adds In flight and
   the Earlier and Concluded lists, and `supercoordinator` adds the title-bar shortcut.

Where a lower extension needs something a higher one knows, it declares the contract and the higher one fills it:
server extension points (`conversations.release`, `conversations.previews` and `conversations.compaction-brief` from
conversations, `lineage.branch-work` from lineage, `messages.workflow` and `messages.posted` from messages,
`subagents.workflow` and `subagents.child-operations` from subagents), web points (`conversations.phase`,
`conversations.under-row`, `conversations.row-menu`, `conversations.listed`, `messages.answers`, `memory.header`, `lineage.branch-row`,
`workspaces.review`, `subagents.child-badge`, `subagents.child-result`, `subagents.child-isolated`,
`messages.agent-name`, `extensions.extension-details`, `coding-tools.file-preview`, `sidebar.layout`,
`status-line.layout`, `status-line.cwd`), or durable
events
(`workspaces.landed`, `models.login-changed`). Optional extensions plug into the
core the same way: questions, `lineage`, `workspaces` and `supercoordinator` provide points and react to events; the core never imports them. A
web point is `definePoint` in the owner's `ui.tsx`, rendered with `<Provided>` and filled by `provides` in another
facet (see [Web points](contracts.md#web-points)). The Settings page combines every provider of `settings.section` with
`<AllProvided>`, so `models`, `subagents`, `extensions`, `secrets` and `cli-permissions` each add their section without
the page importing them.

`workspaces`, `lineage`, `memory` and `supercoordinator` are optional and stay enabled by default in the full checkout.
`memory` needs only `conversations` and wants `subagents`; `memory` fills `conversations.compaction-brief`
with its brief for @ultimate's compaction summary and wraps `messages`' `agent_message` description with its advice.
`lineage` and `workspaces` want `memory`, so disabling `memory` leaves them working with no missing provider.
`messages` owns notes through `agent_message {wake: false}` (a `lineage.note` entry outside the message log; a
subagent's `reply: false` message stays a `board.message` note), and `conversations` owns the summary hook and the
`lineage.woken` wake-up; the stored `lineage.note`, `lineage.finished`, `lineage.woken`,
`lineage.woken-receipt` and `lineage.summary` names stay so old transcripts and pending tasks keep working.
`coding-workflow` has no extension dependency; `lineage` names no coding extension and asks the shared
`ultimate.persona-application` point for a checkout. Branching is an agent strategy and isolation a development
strategy, so neither loads only for a worktree: without `workspaces`, a branch runs in the shared folder. Core requires
none of them. `workspaces` fills `lineage.branch-work` and `lineage.branch-row`; `supercoordinator` contributes
`supercoordinator.ultimate-row` to the sidebar and fills `messages.workflow`; `watchdog` reads `lineage` only.

`workspaces` implements the shared `ultimate.persona-application` point for ordinary chats, children and branch starts
(`branch-start`, applied by `lineage` in its forking transaction). It also implements
`subagents.child-operations` for the legacy child tool routes. Neither caller imports `workspaces`. The points are direct
calls through the extension API table, not durable events.

`onboarding` is optional and on by default: it supplies the first-run UI (Get ready) and no extension relies on it, so
a machine can run without it. The extension controls stay in core-tier `extensions`, which turns it back on from the
Extensions section or with `extensions.enable`.
