# Ultimate

Ultimate is a local coding agent with a web UI, built on Pi Durable (`@earendil-works/pi-durable`). It runs this
repository while it edits it: you are probably reading this as Ultimate, about to change yourself. Everything below
tells you which change reloads how, so the conversation you are in keeps running.

## How work is organised: one project, many branches

A project is its keeper conversation (conversation 1), its standing agents, and the branches they start.

- **Conversation 1 keeps the project.** It holds the project memory (decisions, facts, lessons by slug), the note of
  every landing, and the sidebar's index. The `memory` extension owns the project memory and recall. The sidebar shows
  no row for conversation 1: the title row stands for it, and while the `memory` extension is enabled, its
  `memory.button` contribution to `sidebar.title.actions` opens the Memory surface with the memory count.
  Start a project at Get ready: connect a model provider, choose a model, then Continue. Continue saves the default
  model and thinking, writes the first-run marker, and opens this conversation empty, with focus in its composer;
  nothing is sent here. The user's first input is what makes @ultimate read the project: its `README.md`, its
  `AGENTS.md` when it has one, and the repository layout. While the `memory` extension is enabled, it then writes one
  `project-overview` memory with `remember`, and keeps the user's instructions verbatim. Project trust and the
  extension switches live in the Settings page's **Extensions** section (`⌘K` → Extensions…), not here, and
  @ultimate offers `.ultimate/settings.json` only when the user wants it. While the `memory` extension is enabled,
  @ultimate maintains memory with `remember` and the memory review (`extensions/memory/README.md`).
- **A branch** is a feature, a fix, an experiment. @ultimate starts a coordinator branch, which forks the conversation
  it is started from. A plain reset follows the fork, so the branch starts from its own prompt and its instructions
  only: while the `memory` extension is enabled, it reads the project memory in conversation 1 with the `memory` tool.
  A branch is never a subagent.
- **Talk to @ultimate in its conversation.** The user's standing agent starts and steers branches there.
  Its row in the sidebar header, contributed by `supercoordinator` (on phones, the top-bar **@ultimate**
  button), opens it; its messages and questions to you appear in that transcript. Branches are not created by
  hand. **New conversation** creates an ordinary chat, which shares the workspace files but not the history.
- **Branches ask you in their own conversation.** Only you decide. A branch asks you each decision on a card with
  `ask_user`; @ultimate has no authority to decide for you. @ultimate sees a pointer and gets a passive note when you
  answer or type in the branch. A final answer stays in its conversation.
- **Coordinators carry the work.** The branch is the conversation; the coordinator is the agent that runs it. The
  coordinator plans and verifies, and asks you the decisions. It uses subagents for bounded tasks and calls
  `workspace submit`; the landing card carries its report. The lander is the final gate on main.
- **Zoom out when you need to.** Read any conversation or sibling with codemode `ultimate.entries(id)` and
  `ultimate.search()`; commits name the conversation that made them (`Ultimate-Conversation` trailer).
- **Talk across conversations without waking anyone.** `agent_message {to, text, wake: false}` leaves a note in another
  conversation for its next turn. `messages` owns notes and `conversations` owns compaction (the summary hook and the
  `lineage.woken` wake-up); there is no `note` or `notify` tool.
- **State divergence.** Reports and `workspace submit` say how the result differs from the task as given: new
  agreements, a different approach or changed scope. Say "None" when it matches.
- **Conclude.** A branch that finishes without a landing calls `conclude {text, wake: true}` to wake its starter with
  the result. `workspace submit` waits up to 30 minutes. A landing concludes the branch and wakes the starter with a
  card. A failure returns to the waiting call or, if it ended, arrives as input. Conclusion stops other work. The
  conversation stays readable, and a later input resumes it. The watchdog asks you before concluding a stale branch.
- **UI polish lands when the user says so.** For small look-and-feel work (an animation, a loading state, spacing,
  a card), run preview rounds (the `ui-preview-round` skill) and do not `workspace submit` until the user has clicked
  around and approved it. Larger UI features and anything with behaviour behind it land as usual.

`extensions/lineage/README.md` has the mechanics.

## Layers and how they reload

| Path                          | What lives there                                                                                                                                                                                      | How a change goes live                                                                                                                                                                                 |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `extensions/<name>/web.tsx`   | UI of an extension: slots, panels, surfaces, tool and entry renderers, commands                                                                                                                       | Rebuilt into the page about 2 s after a save; open pages switch to the new bundle (drafts and view kept). A broken facet shows an error card; the rest keeps running.                                  |
| `extensions/<name>/server.ts` | Agent behaviour: system prompt, tools, hooks (Pi Durable extensions)                                                                                                                                  | Reinstalled on save. Running tool calls finish on the old code; the next call uses the new code.                                                                                                       |
| `extensions/<name>/api.ts`    | Its contract for other extensions; `export const tier = 'core'` puts it in the always-on core tier, which depends only on the core tier, one way ([the core tier docs](docs/extensions/core-tier.md)) | With the facets that import it.                                                                                                                                                                        |
| `lib/`                        | General utilities and stateless core helpers; no extension imports. See [where helpers belong](docs/architecture/core-and-extensions.md#where-helpers-belong).                                        | Like the extensions that import it: rebuilt or reinstalled on save.                                                                                                                                    |
| `web/`                        | The web core: surface host with primitives, SDK (`web/src/sdk`), transcript, composer, palette                                                                                                        | Rebuilt and switched to like a `web.tsx`. Nothing else to do.                                                                                                                                          |
| `agents/`                     | Subagent definitions (Markdown with frontmatter)                                                                                                                                                      | Read at each use.                                                                                                                                                                                      |
| `server/`, `shared/`          | Core plumbing: harness, storage, Vite hookup                                                                                                                                                          | Call the `restart` tool. A new process boots and type-checks next to the old one; if it fails you get the error and the old process keeps running. If it succeeds, the run resumes in the new process. |
| `bin/`                        | The supervisor                                                                                                                                                                                        | Only a human restart (`pnpm start`) applies it. Keep it tiny and change it rarely.                                                                                                                     |

Put behaviour in `extensions/` rather than `server/` whenever you can: it reloads without a restart. The browser runs a
production bundle (`extensions/web/bundle.ts`): a change to `web/` or a `web.tsx` rebuilds it in a short-lived child process, and
every open page reloads onto the new bundle, resuming the view and drafts it left; with no page open the next page load
builds it.
A surface is a full-screen app the user switches to (header, ⌘K, `mod+1…9`); the conversation itself is the built-in
`agent` surface, and a project's apps go in `<project>/.ultimate/extensions/` (see [surfaces](docs/extensions/surfaces.md)).

The first run is `extensions/onboarding/`, which reloads like any other extension. Get ready has two steps, connect a
model provider and choose a model, and Continue writes the first-run marker. A standing @ultimate then opens empty, with
focus in its composer, and nothing is sent to it.

The Settings page (`⌘K` → Open settings) collects the configuration in one full-screen surface, each section written by
the extension that owns it: **Models & logins**, **Agents & model families**, **Extensions**, **Environment variables** and **Secrets**. The **Extensions**
section (`extensions/extensions/`, `⌘K` → Extensions…) holds the project decision, one switch per extension and a button
that copies the project's extension choices into the user's settings. A switch saves to `~/.ultimate/settings.json` or,
once the project is chosen, to its `.ultimate/settings.json`. **About this setup** expands in place to the project's chips
and its `.ultimate/README.md`, and nothing there asks @ultimate. A project with its own `.ultimate/` and no decision shows
the **project setup** reminder in the status line, which opens that section. `"onboarding": false` in
`~/.ultimate/settings.json` skips the first run; ⌘K **Get ready…** and that reminder stay.

New UI is a new extension folder, not a change to `web/`: follow the `write-extension` skill, which points into
[extensions/README.md](extensions/README.md), and copy the closest existing one (`status-line`, `coding-tools`).

## Developer reference — read when needed

- [Design patterns and decisions](docs/architecture/patterns.md): before you refine or implement a change. It names each pattern, the decision guides, and the rules by area. These are this project's design documents, with the other pages in [docs/architecture/](docs/architecture/); a refinement checks its draft against them.
- [Running the server](docs/running.md): before starting, debugging or testing a server or core swap.
- [Worktrees and integration](docs/worktrees.md): before previewing an isolate, landing or recovering a rejected push.
- [Discovery and settings](docs/settings.md): before adding a settings key, or changing configuration, trust, resources or `summaryModel` (titles, summaries, reply summaries and feature labels).
- [Extension manager](docs/extensions/server.md#extension-manager): before changing how extensions are found, installed, watched, enabled or disabled. `server/extensions.ts` is the one runtime owner of the extension list, settings and watchers; every other part reads its list, and the extension folder scan rule is shared from `lib/extension-folders.ts`.
- [Durability](docs/durability.md): before changing persistence, replay or durable UI state.
- [Extension topics](extensions/README.md#topics): before wiring facets, contracts, documents, events or runtime inspection.
- [Subagents](docs/subagents.md): before delegating, changing definitions or configuring the review team.
- [Borrowed from Pi](docs/pi-upstream.md): on Pi upgrades or changes to upstream couplings; includes upstream references.
- [Searching Pi's code](docs/pi-upstream.md#searching-pis-code): before reading Pi internals; where each package's types live and the `rg` command that finds them.

## Push permission

The top-level agent may commit verified work, land it and normally push the destination branch to `origin`
(`HazAT/ultimate`), public or private, without asking. `workspace submit` runs checks and pushes. Subagents commit
and report, never push. Never force-push, rewrite history or push secrets. This permission does not cover other
repositories, releases, publishing, deployments or GitHub issue/PR changes. A rejected push or remote advancement:
see [integration details](docs/worktrees.md#standing-permission-to-push-this-repository).

## Conventions

- Commits made through Ultimate's bash tool and the lander's merge commits carry `Ultimate-Conversation: <id>` unless `commitTrailers` is `false`; find the conversation behind a commit with `git log --format=%(trailers:key=Ultimate-Conversation)`.
- Pi is the role model: minimal, readable, malleable. Prefer platform features and existing dependencies; justify every
  new dependency in its commit message.
- Public docs, READMEs, prompts, agent definitions, skills and code comments use generic names and examples ("the
  user", `my-app`, example addresses), never a real person's name, machine names, private repos or real IPs. LICENSE,
  upstream attributions and real repo URLs are exempt.
- `pnpm check` enforces import boundaries; see `lint/ultimate.ts` and `vite.config.ts`. It also runs `pnpm deps`,
  which prints the dependency graph between extensions (imports plus `need`/`want`) and fails on a cycle or on a
  core-tier extension that depends on an optional one.
- Plain TypeScript, ESM, Node 26 runs `.ts` directly: erasable syntax only (no enums, namespaces, or parameter
  properties), imports end in `.ts`. An extension imports the core and other extensions by name
  (`@ultimate/ext/<name>/<file>`, `@ultimate/lib/<file>`, …; [import by name](docs/extensions/contracts.md#import-by-name)); a relative
  import stays inside its folder (`ultimate/no-relative-escape`).
- Skills, agent definitions and prompt sections state a rule in generic terms and point to the project instructions, the
  project's `AGENTS.md` or a user overlay. This repository's commands stay in this file.
- Core server/web contracts live in `shared/protocol.ts`; extension-local types live with their extension.
- Pin `@earendil-works/*` packages to exact versions; Pi Durable is experimental.
- Tests live with what they test: one extension's in `extensions/<name>/test/` (browser-side ones in `test/web/`, spawned-process ones in `test/e2e/` there), and the core's (`server/`, `shared/`, `lib/`, `web/`, scripts, lint) plus those that exercise several extensions together in the top-level `test/`, which also keeps the shared helpers and fixtures (`test/helpers.ts`). `pnpm test extensions/<name>/` runs one extension's fast tests, `pnpm test:e2e extensions/<name>/` its e2e tests; without a path each runs everything. An extension's `test/` folder is not part of the extension: saving a file there reloads nothing, and its imports are free of the extension import rules (except that they use names, not relative paths, outside the folder) and stay out of `pnpm deps`.
- Checks: the tests covering your change must pass before a commit. While you work, run only the check and the tests that cover the files you changed, as the [targeted checks](docs/testing.md#targeted-checks) in the fast test policy give them. The whole repository runs in the lander at `workspace submit`, not in the branch. Keep `pnpm test` fast: no real-time waits, no spawned processes (those go to a `test/e2e` folder), and fix or delete a flaky test rather than skipping it or raising its timeout. Lint enforces this with `ultimate/no-test-timeout` and `ultimate/no-real-wait-in-fast-tests` (`test/e2e` folders are exempt); justified exceptions need a `fast-test-reason:` comment. Use the real-deadline `until` from `test/helpers.ts` (`ultimate/no-local-test-polling`). `ultimate/no-retired-ui` keeps retired UI labels and surfaces out of extensions and web code.
- Mutation check: a branch that changes source runs it on the lines its own diff changes, as the [fast test policy](docs/testing.md) says. `pnpm test:mutation:ranges <base> <tip>` prints the changed line ranges (`.ts` and `.tsx` source files outside `test/`; the tip defaults to `HEAD`). `pnpm test:mutation --mutate <ranges> --testFiles <their test files>` runs the check. `stryker.config.mjs` ignores static mutants (`ignoreStatic: true`) and sets `vitest.related: false`, so a test that reaches the code through a fixture or the harness still counts; name every covering test in `--testFiles`: a narrow test list limits the candidates, but it does not replace `related: false`. Add `--force` after a changed dependency, environment variable or snapshot. Keep `reports/` and `reports/stryker-incremental.json`: deleting them tests every mutant again. The statuses and their dispositions are in [Read a mutation report](docs/testing.md#read-a-mutation-report).
- Specifics that the shipped coding skills and agents leave to this file: a test asserts a throw with `toThrow` or `.rejects`; the task ledger is the folder `backlog/`, so a change under `backlog/` (task files, `backlog/assets/<task id>/`, ledger documentation) is not an extra file for the landing audit, and `extensions/backlog/` is source, not the ledger.
- Size check in refinement: a module is an extension and the files in it. Each core code folder (`server/`, `web/`, `lib/`, `shared/`, `agents/`, `bin/`, `lint/`) is one module. Documentation and tests that serve the change do not count. The split signal starts at three modules. A parent that groups work has type `epic`.
- Follow the [fast test policy](docs/testing.md) when you refine or implement a change. Avoid full server starts.
  Use at most one per extension's fast suite. Share source copies only when tests do not modify them. Target less
  than 10 seconds per extension, not as a landing requirement.
- Every user-visible result is designed, not dumped: status and outcomes (a subagent report, a landing, a failure) get a
  renderer that matches the existing cards (see `extensions/subagents/messages.tsx`, `extensions/workspaces/log.tsx`),
  never plain Markdown in a message. Look at the running app and recent screenshots first, write the expected look into
  task descriptions, and check a worker's screenshots against it before accepting.

## Review quality

Rules about how agents behave live in prompts and agent definitions, not in code. Code checks protect only safety and
invalid states: data loss, security, impossible states. Lint enforces only what the user explicitly asked for.

A swallowed error needs a reason comment explaining why ignoring it is correct; `ultimate/no-silent-catch` enforces this for empty catch blocks and empty or `undefined`-returning `.catch` handlers.
Likewise, code that exists only because of something outside it (an upstream bug, a provider quirk, a helper that
papers over a library, an edge case found in the wild) carries a short comment at the code naming its origin (the
issue or PR URL, our PR number or the `#conversation`), what breaks without it and, if known, when it can go, so a
later agent can rethink it.

Reject slop and jargon: keep code and explanations direct, minimal, and grounded in evidence. No backward-compatibility
shims or speculative fallbacks; move forward and update callers. Commit tests for a feature's core path and one
regression test per bug that actually happened; they exercise behaviour and failure cases, never restate the
implementation. Prove edge cases once instead (a throwaway test or script you run and delete, an action call, a
preview check) and show the command and its output in the report; one-off migrations and retired shapes get no test.
