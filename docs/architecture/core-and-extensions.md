# Core and extensions

Ultimate can run an ordinary conversation without Git, a coding workflow, or a browser. The host supplies shared services. Extensions add features and choose how to use those services.

## What each layer owns

| Layer                | Responsibility                                                                                                                           |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Pi Durable           | Runs the agent and its tools. Keeps the state that lets a run resume after an interruption.                                              |
| Ultimate host        | Starts the runtime, finds and loads extensions, and supplies their shared interfaces. The host does not start a network listener.        |
| Core-tier extensions | Supply services that other extensions can rely on, such as prompts, conversations, models, and messages. They stay enabled.              |
| Optional extensions  | Add features such as the browser channel, coding workflows, Git worktrees, and the Backlog task workflow. A feature owns its own policy. |

The host reuses Pi Durable instead of adding a second agent loop or conversation store. See [Pi integration](../pi-upstream.md) and [durability](../durability.md).

## Why the dependency points toward core

A core-tier extension depends only on other core-tier extensions. That rule keeps an ordinary conversation available when an optional feature is absent. For example, the message service does not need a coding coordinator to deliver a message. An optional extension can provide a coding-specific action without making that action part of the common service.

If a shared service needs an optional contribution, it defines an **extension point**, an interface that another extension can fill. The shared service calls the interface, not the optional extension. This lets an installation add or replace the provider without a change to core.

The same separation applies to channels. A channel owns how it receives and delivers messages. It calls `ChannelHost` to use the shared conversation runtime instead of starting its own agent runner.

## The agentic flow and the coding flow

The optional extensions sit in two flows. The agentic flow is how agents work together: conversations, delegation, branches, messages, questions, memory, the standing agent, automations and the watchdog. The coding flow is how agents change code: Git checkouts and landings (`workspaces`), the user's repositories (`project-git`), the ledger (`backlog`) and coding practice (`coding-workflow`).

The coding flow depends on the agentic flow. The agentic flow never depends on the coding flow. This rule keeps branches, messages and memory available in a project without Git. If an agentic extension needs a coding contribution, it declares an extension point, and the coding extension fills it. For example, `lineage` owns the branch start and asks for isolation through `ultimate.persona-application`, and `workspaces` fills that point. `supercoordinator` imports `lineage`'s contract for the branch starter and for the branch question events, inside the agentic flow.

Each extension has one concern. If an extension holds two concerns, move one of them to its own owner. If two extensions hold the same concern, fuse them. There is no current exception; ULT-116 removed the last one.

`sidebar` owns the sidebar column and its three sections, the title row, the pinned chats, the ordinary conversation list and the `sidebar.layout` point. `status-line` uses the same owner column with section slots for the status line body: it is core tier, keeps the `statusline.left` and `statusline.right` sections, holds the default layout table and the `status-line.layout` point, and draws the phone grouping and More popover. Core keeps only the footer frame and the phone Views button. `status-line.cwd` is the web point through which the optional `workspaces` extension gives the composer's `Cwd` item the shown conversation's workspace, so `status-line` imports only core-tier `conversations`. `lineage` owns the branch rows, In flight, the Earlier and Concluded lists and Branch mode. It declares `lineage.branch-work` (the server point) and `lineage.branch-row` (the web point), which `workspaces` fills with the submission state, the isolate badge, the commits and edits line, the row menu items and the pending check. `supercoordinator` owns the @ultimate row (`supercoordinator.ultimate-row`) and `messages.workflow`. `inbox` owns its row (`inbox.row`). `subagents` owns the standing agents group (`subagents.standing`), the subagent fold and the `subagents.child-isolated` point; `workspaces` owns the lander row (`workspaces.lander`), the Landed fold, the phone landing mark and fills `subagents.child-isolated`. `conversations` owns the summary line (`conversations.summary`), the rows under a conversation row (`conversations.under-row`) and the claimed conversations (`conversations.listed`). `conversations` also owns the record of the answers the user has seen in each top-level conversation and the rule that marks an unseen answer; the ordinary and pinned rows in `sidebar` and the standing rows in `subagents` read it. It lives there because the answer time belongs to the conversation, and `sidebar` imports `subagents`, so `subagents` cannot import `sidebar`. `automations` owns its section (`automations.section`); `threads` owns the thread rows through `conversations.under-row`. `memory` owns the project memory, the memory button (`memory.button`) in the title actions and declares `memory.header`. `coding-workflow` keeps only its coding agents, skills and prompt rules, and has no extension dependency. `watchdog` reads branch work from `lineage` only.

`memory` exists because the project memory and its brief for @ultimate's compaction summary belong together; keeping
them beside the branch code in `lineage` gave them two owners. `memory` needs `conversations` and wants `subagents`.
`lineage` and `workspaces` want `memory` and neither needs it, so disabling `memory` leaves the project running with
no missing provider: the memory tools, surface, landing distillation and compaction brief are absent, while branches
and landings still work. The stored names keep their `lineage` prefixes so existing projects and transcripts need no
migration.
`conversations` declares the optional `conversations.compaction-brief` point, which `memory` fills for @ultimate's
compaction summary; `memory` also wraps `messages`' `agent_message` description while enabled, because core `messages`
cannot import optional `memory`.

`messages` owns notes and `conversations` owns compaction. An agent's note is `agent_message {wake: false}`, which
writes a `lineage.note` entry outside the message log; a subagent's `reply: false` message stays a `board.message`
delivery note inside the log, because it is a message delivery. The stored names `lineage.note`, `lineage.finished`,
`lineage.woken`, `lineage.woken-receipt` and `lineage.summary` stay, so old transcripts, the landing card, the memory
brief and pending work keep working without a migration. `messages` renders the old note and finished cards and
`conversations` renders the wake-up divider, both with `lineage` disabled; `messages` ends stored pending
`lineage.notify` tasks on open because `notify` is retired. `notes` and `compaction` are no branch concern: `lineage`
holds only the branch tools and its `conversations` and `messages` services.

One optional extension may still call another's contract without depending on the extension. `workspaces` owns the landing
history: it writes the landing note in conversation 1, emits the event that says the note arrived, and serves the
`landings` action. It imports `MessagesApi`'s and `MemoryApi`'s contracts: `messages` is core, so `MessagesApi` leaves
the note, and the optional `MemoryApi` asks for the project memory update of one landing. Without `memory`, a landing
still writes its note and writes no memory update; `lineage` does not affect the note. `lineage` itself imports no
coding code (ULT-116.2).

### Inside one flow

The same rule applies between a generic extension and a feature that uses it, also inside one flow. The generic extension declares an extension point and does not know the feature. For example, the `workspaces` lander runs the landing gates that other extensions register, and `backlog` registers its audit as one gate. The lander and its landing card do not know Backlog, so another feature can add a gate in the same way ([ULT-34.6](../../backlog/tasks/ult-34.6%20-%20Add-landing-gates-and-a-submit-override-to-the-lander.md)).

Couple two optional extensions only when a contract needs it. Put a new feature in the extension that already owns its data. The Git history view went into `project-git`, which owns the tracked repositories, because a new extension would need a second contract for the same repositories ([ULT-63](../../backlog/tasks/ult-63%20-%20Add-a-git-history-view-to-the-side-panel.md)).

### The core holds no Git and asks for no permission

The host (`server/`, `shared/`, `lib/` and `web/`) holds no Git and no coding control. Its one Git call clones an extension package. Git support lives in extensions, such as `project-git`. An ordinary conversation therefore works in a folder without Git, and the coding flow stays a choice ([ULT-28](../../backlog/tasks/ult-28%20-%20Show-the-Git-state-of-a-checkout-in-a-status-line-chip.md)).

A core service applies its own rules. It does not ask an optional extension to allow or refuse an action. Before ULT-64.1, `messages` asked `coding-workflow` (`canMessageUser`) whether a conversation could message the user, so the rule changed when `coding-workflow` was off. Now `messages` holds one rule: every conversation except a subagent can message the user ([ULT-64.1](../../backlog/tasks/ult-64.1%20-%20Let-every-conversation-except-a-subagent-message-the-user.md)). An optional extension can add to a core service through an extension point, but the decision stays in the core.

## One record of work

Backlog is the only record of work. A task in the Backlog ledger holds the approved scope, the plan of the work and its evidence. A branch links to its task with the `task` setting, and the landing gate compares the branch against that task. The fork keeps no second ledger: work recorded in two places goes out of step, and no reader can tell which copy is current. A feature that tracks work therefore adds a view or a policy over the Backlog service, and never a second store of the same work.

## A feature contributes a kind, the engine fires it

Automations shows the rule the other sections describe, at the scale of one feature. The engine owns what must be durable: the record, the timer that survives a restart, the fire, the run, the tool and the panel. Everything specific to one way of firing or one way of acting is a registered kind: a trigger, a condition or an action, each with its own arguments, its words, its dialog fields and its server code. The six kinds that ship are the first providers of those contracts, so another extension uses the same path they do. A new trigger therefore needs no change in the engine, and no policy for a feature lives there.

The alternative, one extension that knows every trigger shape and every action, was the state before ULT-95.4: 6,172 lines, with the policy of several features inside the engine, none of which could be switched off. A feature that wants such a behaviour now supplies it as a kind, or as its own extension.

The same test applies here as everywhere else: ask which feature's requirements would make the engine change. If the answer is one feature, that feature owns the code and registers it.

## One state database per project home

A project home keeps one SQLite store, `<home>/state.sqlite`, with the call trace in `<home>/trace.sqlite` beside it. This fork does not switch between several histories in one home, so it has no selector, no second store and no coordination of record ids between stores. A conversation id names one conversation for the life of the home, and history, pending work and the cloud backup chain stay in the same files. A home that never switched histories has no extra file and nothing moves.

A second store would cost its own id coordination, its own backup chain and its own path rules, and no deployment of this fork needs one. Work that would open another history belongs in another project home. ULT-95.3 removed the layer that selected one.

## Image blocks stay in the entry; the core fits each request

A message entry keeps its Pi image blocks, so the transcript, forwarding, question cards and branch starts read every
image. A core generation policy fits a copy of each `GenerationTask` request to the selected model's `inputLimits`:
it replaces the oldest image blocks with `[Earlier image omitted]` until the request fits `maxPerRequest` and its
serialized messages fit `maxRequestBytes`, and it moves the cut in batches so one newer image does not rewrite a
cached prompt prefix. The reason is that providers enforce different per-model image limits, while the stored history
and other readers of the entry need every image. The policy stays in the core so every conversation gets the same
guard and no optional extension can remove it.

## The host owns the shared process environment

The host loads `~/.ultimate/env` and a trusted project's `.ultimate/env` into the server process environment at startup, in `server/harness.ts` through `lib/env.ts`, after the project trust decision and before extensions load. Every extension, tool, automation, workspace command, server-side Git command, MCP server, build and preview already inherits `process.env`, so this load reaches all of them without a service, contract or consumer change. A preview inherits the parent server environment and skips the load and the env watcher when `ULTIMATE_INSTANCE_OWNER` is set; it does not apply the user or project env files again in its own home.

After startup, the host reloads the env layer live when `~/.ultimate/env`, the trusted `<project>/.ultimate/env`, `~/.ultimate/secrets.json` (the secret store) or `~/.ultimate/trust.json` (project trust) changes, plus the project `.ultimate` folder when it appears. Each reload rebuilds the layer from the fixed base environment captured before startup loading and applies only a diff to `process.env`: a key removed, skipped or blocked restores its base server value or leaves `process.env`, and `PATH` is recomputed from the base `PATH` with the current `PATH_PREPEND` and `PATH_APPEND`. The startup row and file rules apply: an unresolved `${NAME}` skips its row with an error, an unreadable file contributes no entries with an error and drops its old values, and a blocked key drops with a warning while keeping the base value. There is no whole-environment rollback. A reload that changes at least one effective value reports one `info` notice, `Environment variables reloaded from the env files`; a reload whose resulting layer equals the previous applied layer reports no success notice. Previews never attach the env watcher or reload env files. Closing the server stops the env watcher and cancels pending reload work.

The controller keeps a boot snapshot of the effective values of `PATH` and every key the env layer set at boot, and the current effective values of `PATH` and every key it sets now. It compares the union of boot and current keys, so a key absent at boot that appears later counts as a change, and returning to the boot values clears the difference. New commands and reads see the updated `process.env`; the reload updates only `process.env`, so values already read and cached by running code keep the old value until a restart. The core publishes the condition as `process.envChanged` in system info; `self.restart` shows `env vars changed · restart` with the environment tooltip while it is true and `coreStale` is false, and a restart or returning to the boot values clears it. While `coreStale` is true, the existing `core changed · restart` label and core tooltip take precedence.

The core blocklist protects only names the host process or the operating system and Git interfaces own, such as `ULTIMATE_HOME`, `HOME`, `PATH` and `NODE_ENV`. Extension-owned names such as `ULTIMATE_BASH_TIMEOUT`, `ULTIMATE_CLOUD_*`, `ULTIMATE_PREVIEW_BRANCH` and `ULTIMATE_MODEL` stay outside the core blocklist. The core does not know which optional extensions are enabled, and naming their variables in a core blocklist would make core depend on optional features and stop those extensions from being configured through env files. Extensions can register their own env settings or blocklists later through an extension point; the core keeps only its own names now.

The optional `env` extension owns only the Settings page's **Environment variables** section and its user-only `set` and `delete` actions: it edits the two env files atomically and lists their parsed rows. It holds no loading or reload policy of its own: the host still owns the environment layer and its live reload, the extension reads the assignment scan and blocklist from `lib/env.ts`, and each save reaches `process.env` through the host's existing watcher. Disabling `env` removes the section and its actions and leaves the env files loading and reloading unchanged.

[Environment files](../settings.md#environment-files) states the paths, syntax, precedence, PATH keys, blocklist and notices.

## Where helpers belong

Use `lib/` for general utilities and helpers that implement core behavior. A helper in `lib/` must not import an extension. A general helper keeps process state in the host resource (`host.resource`), not in a module-level variable, so the state lasts until server shutdown and survives facet reloads. `readLayeredSetting` in `lib/settings.ts` keeps its reported notices there. If a helper implements behavior that an extension owns, keep it in that extension, even when other extensions use it.

To find the owner, ask which feature's requirements would cause the helper to change. A core-tier extension still owns its feature behavior. Share a helper through the owner's [extension contract](../extensions/contracts.md) when another extension needs it. If a lower layer needs an optional contribution, use an extension point instead of an import from that extension.

The same rule applies to text. A sentence that describes how a tool behaves belongs to the extension that owns the tool, so the sentence stays true when a consumer extension is off. A consumer's instructions keep only its own rules. For example, the sentence about how `ask_user` waits moved from the instructions of `coding-workflow` to the protocol text of `messages` ([ULT-64.1](../../backlog/tasks/ult-64.1%20-%20Let-every-conversation-except-a-subagent-message-the-user.md)). When a tool gets a new mode, change the text in the owning extension, and check each consumer text that assumed the old behavior.

- [ULT-28: Show Git status in a status-line chip](../../backlog/tasks/ult-28%20-%20Show-the-Git-state-of-a-checkout-in-a-status-line-chip.md). The task rejected a Git helper in `lib/` and kept the chip in `project-git`. Other extensions can use the shared Git helpers from the [Git support package](../../extensions/project-git/README.md), which lives with `project-git`.
- [ULT-82: Render Markdown in the `ask_user` card](../../backlog/tasks/ult-82%20-%20Render-Markdown-in-the-ask_user-card-instead-of-raw-text.md). This is an example of how to apply the rule. Keep the reply parser and the one-line question format in `messages`, which owns the question and reply format. Keep card rendering in `questions`. Let `questions` supply the answered card through a point that `messages` declares, so `messages` does not import `questions`.
- [ULT-95.4: Make automations a generic trigger and action extension](../../backlog/tasks/ult-95.4%20-%20Make-automations-a-generic-trigger-and-action-extension.md). The engine keeps the durable parts and every feature behaviour arrives as a registered kind. Another extension adds a trigger, a condition or an action through the automations service, and the dialog draws it from the same registration.

## One extension folder scan

The rule for the extension folders directly in an `extensions/` folder lives in `lib/extension-folders.ts`: each direct
child folder or symlink to a folder, named by its folder name, with the core tier read from its `api.ts`. A file is not
an extension folder. The extension manager and the tools that read extension folders without a server use this scan:
Vite name resolution (`server/vite-names.ts`), lint (`lint/ultimate.ts`), the dependency graph (`scripts/deps.ts`) and
`scripts/check-extension.ts`.

The rule lives in `lib/` because those tools run without a server and must agree with the manager about what an
extension folder is and which extensions are core. A second copy of the rule would let the tools and the manager
disagree. The manager stays the one runtime owner of the extension list, the extension settings and the watches: it
runs discovery, watches the roots and packages, and other runtime parts read its list.

## Text that works in any project

A skill, an agent definition or a prompt section that ships with Ultimate gives rules to a model in every project that installs it. This text is the same in each project, but the commands, paths and tools differ. The text therefore states the rule in generic terms and points to the project instructions for the details. The project instructions are the project's `AGENTS.md`, or a user overlay that adds to them.

A built-in file that names a command of one repository gives a wrong instruction in another project. For example, the `ledger` skill tells a branch to follow the project's rules for approvals, placement and status changes, and this repository's `AGENTS.md` names the commands that these rules need.

The rule covers text that a model reads as instructions. A `README.md` or a page in `docs/` describes an extension to a person. Text that describes Ultimate's own files may name them, because they are the same in every installation.

## Related guides

- [Design patterns and decisions](patterns.md): each pattern that follows from these rules, when to use it, and the decision guides.
- [Core tier](../extensions/core-tier.md): dependency rules, the checks that enforce them, and examples of extension points.
- [Extension host](../extensions/server.md): extension discovery, interfaces, and lifecycle.
- [Channel host](../extensions/channel-host.md): the interface channels use to start, resume, and observe conversations.
- [Conversations and branches](conversations-and-branches.md): why conversation history is separate from files and Git integration.
