---
id: ULT-167
title: Add a Genie bridge extension for Pi in Ultimate, with isolation levels
status: Done
assignee: []
created_date: '2026-12-18T00:52:31Z'
updated_date: '2026-12-18T17:26:12Z'
labels: []
dependencies: []
references:
  - https://docs.databricks.com/aws/en/genie-code/genie-code-cli
  - https://github.com/databricks/genie-code-cli
  - https://github.com/omnigent-ai/omnigent/pull/16351
  - https://github.com/databricks/unity-gateway
type: feature
ordinal: 184000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user asks for a Pi Genie bridge in Ultimate, like `pi-codex-bridge` (ULT-149, "Add a Codex bridge extension for Pi in Ultimate"), but with more flexibility. A setting controls the level of isolation: from Genie Code CLI used only as a model proxy, as the Codex bridge uses Codex today, to the whole Genie agent with all its context and tools.

The user gave one use case: a subagent family for Databricks work. Its subagents run their tasks on Genie itself.

The user compares this with the Claude bridge: `pi-claude-bridge` with `"strictMcpConfig": false` lets Claude Code run its own MCP servers next to Pi's tools. The Genie bridge needs the same kind of control, with more levels.

## Isolation levels

These are the levels of the investigation. The level names are proposals.

| Level | Instructions | Tools | Use |
|---|---|---|---|
| `proxy` | Pi's system prompt only (`baseInstructions`) | Pi's tools only | The same as `pi-codex-bridge` |
| `assisted` | Pi's system prompt only | Pi's tools, plus the Genie MCP servers (Genie One) and Genie's Databricks skills, which Genie runs itself | An Ultimate conversation with Databricks knowledge |
| `augmented` | Genie's own instructions, plus Pi's system prompt (`developerInstructions`) | Genie's own tools, plus Pi's tools | Genie with Ultimate's tools and rules added, nothing taken out |
| `agent` | Genie's own instructions only | Genie's own tools only | A subagent that gives a task to Genie and gets the result |

The user asked for the `augmented` level: Genie keeps its instructions and tools, and the bridge adds Pi's prompt and Pi's tools.

## What Genie Code CLI gives

Public sources: [Genie Code CLI docs](https://docs.databricks.com/aws/en/genie-code/genie-code-cli), [databricks/genie-code-cli](https://github.com/databricks/genie-code-cli) (README, releases, issues).

- `genie` is a terminal coding agent from Databricks, tuned for data and AI work on Databricks. It uses models that Databricks provides, billed as Genie pay-as-you-go.
- It signs in only with an OAuth user login of a Databricks CLI profile (`databricks auth login`). Personal access tokens and machine-to-machine OAuth do not work.
- `genie app-server` is available since v0.2.0 ([issue #5](https://github.com/databricks/genie-code-cli/issues/5)). It answers JSON-RPC over stdio.
- v0.6.0 (15 Dec 2026) bundles Databricks CLI 1.30.0, signs in again in the browser when a login expires, and adds a default workspace for queries and MCP servers.
- Skills: Databricks skills in `$GENIE_HOME/skills/.system/`, own skills in `$GENIE_HOME/skills/`, team skills in `.agents/skills/`. MCP servers: `genie mcp add`. Project instructions: `AGENTS.md`.
- The Databricks docs FAQ "When should I use Genie Code CLI instead of Unity Gateway with my own coding agent?" says to use another agent through Unity Gateway (`ug`) when that agent already has the Databricks skills and MCP servers.

## Prior art: the Omnigent Genie harness

[omnigent-ai/omnigent#16351](https://github.com/omnigent-ai/omnigent/pull/16351) (Apache-2.0, merged 14 Dec 2026) adds Genie Code CLI as an Omnigent harness. It takes over [#6109](https://github.com/omnigent-ai/omnigent/pull/6109).

- It drives `genie app-server` with the same client code as `codex app-server`: the two speak the same app-server protocol.
- Each session gets a private `GENIE_HOME` with a copy of `~/.genie/config.toml`. Genie rejects `-c` and every `app-server` flag, so the overrides go into that copy on each start.
- It sets no model, provider, gateway or signer, and drops a per-turn model choice. PR #6109 gives the reason: "The Genie Code team requires that a client leave genie's workspace, credential, and model alone."
- Readiness shows "needs auth" until Genie's first-start sign-in has run. Setup runs that sign-in from an empty folder.
- Genie's approval requests show as approval cards, and the answer goes back to Genie.

This is the same design as the `agent` level. The other levels also leave the workspace, the credential and the model alone. But `proxy` and `assisted` replace Genie's instructions, so they use Genie as a model channel. Refinement must decide if the bridge offers these two levels.

## Alternative for model access only

[databricks/unity-gateway](https://github.com/databricks/unity-gateway) has `ug pi`, which configures Pi with the Unity Gateway models in `~/.ucode/pi-home/.pi/agent/models.json` (Claude, GPT and Gemini providers). With these providers, Pi runs its own tools, so the 420 s MCP tool time limit of the Claude bridge does not apply. `proxy` adds little over such a provider.

## Decisions so far

1. A Pi Genie bridge like `pi-codex-bridge`, with a setting for the level of isolation. [user]
2. Four levels: `proxy`, `assisted`, `augmented`, `agent`. The user added `augmented`. The names stay open. [user]
3. Use case: a subagent family for Databricks work runs its tasks on Genie. [user]
4. This task holds only public information, because the repository is public. [user]

## Proposals, not decided

- Each level is its own model entry, for example `pi-genie/agent` and `pi-genie/proxy`. Reason: Ultimate subagent definitions select a model by `provider/modelId`, so a subagent family can pick its level. One global flag cannot give each subagent its own level.
- Follow Omnigent's design: a private `GENIE_HOME` for each bridge process, with the level's settings in its `config.toml`, and links to the user's sign-in and skills.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Each level starts `genie app-server --stdio` with no other argument, in its own private `GENIE_HOME`. Its `config.toml` keeps each key of `~/.genie/config.toml` and adds the level's keys, which the README lists. Check: a fast test with a temporary `~/.genie/config.toml`: for each level, the launch arguments, the child's `GENIE_HOME` and the written `config.toml`.
- [x] #2 `proxy` sends Pi's prompt as `baseInstructions`, Pi's tools, `read-only`, the private folder and no MCP servers, and its home has no skills link. Check: a fast test asserts these fields in `thread/start`, `turn/start` and `thread/resume`, and the absence of the link.
- [x] #3 `assisted` sends Pi's prompt as `baseInstructions`, Pi's tools, `read-only` and the private folder, with Genie's MCP servers on. Check: a fast test asserts these fields in `thread/start`, `turn/start` and `thread/resume`, and that an MCP server start does not close the app-server.
- [x] #4 `augmented` sends no `baseInstructions`, Pi's prompt as `developerInstructions`, Pi's tools, no `environments` field, `danger-full-access`, `never` and the conversation's folder. Check: a fast test asserts these fields in `thread/start`, `turn/start` and `thread/resume`.
- [x] #5 `agent` sends no `baseInstructions`, no `developerInstructions`, no Pi tools, no `environments` field, `danger-full-access`, `never` and the conversation's folder. Check: a fast test asserts these fields in `thread/start`, `turn/start` and `thread/resume`.
- [x] #6 No level sends a `model` field, and each level sends Pi's thinking level as `effort` from Genie's listed efforts. Check: a fast test asserts `turn/start` for a request with a thinking level and one with thinking off.
- [x] #7 At `proxy`, a Genie command item stops the turn. At `assisted`, an MCP tool item does not stop the turn and a command item does. Check: a fast test for each level with the fake client.
- [x] #8 At `augmented` and `agent`, Genie's command, file and MCP items, an MCP server start, and a thread that the bridge did not start do not stop the turn or close the app-server. A Pi tool call from that other thread gets an error result. The turn ends with Genie's final message. Check: a fast test with the fake client sends these items, an MCP start, a sub-agent thread's notifications and its Pi tool call; the turn ends with `stopReason` `stop` and the final text.
- [x] #9 At every level, the bridge declines an MCP elicitation, and the level's settings turn off `request_user_input`. Check: a fast test asserts the answer to an elicitation request and the setting in the written `config.toml` or the thread `config`.
- [x] #10 A request in one conversation does not stop the waiting turn of another conversation. Check: a fast test like the ULT-149 test for its criterion 2: no `turn/interrupt` for conversation A, and A's next request answers its tool call on the same thread.
- [x] #11 In Ultimate, a conversation's thread folder at `augmented` and `agent` is its own folder, and the project folder when it has none. Check: a fast test with a fake host and two conversations with different folders plus one with no folder: `thread/start` `cwd` equals each expected folder.
- [x] #12 In plain Pi, the thread folder at `augmented` and `agent` is the session folder. Check: a fast test loads the package with a fake Pi context whose `cwd` is a temporary folder: `thread/start` `cwd` equals it.
- [x] #13 The provider `pi-genie` lists the four models as available and stays registered after a reload of the extension. Check: a fast test with a fake host loads the wrapper twice and closes the first facet: `pi-genie` is still registered with four models whose auth check passes; after the second close it is unregistered.
- [x] #14 With no `genie` on `PATH`, the load shows one notice that names the cause, and Ultimate offers no `pi-genie` model. Check: a fast test with a fake host and a `PATH` with no `genie`.
- [x] #15 In plain Pi, the package lists the four models and answers a turn. Check: `pi -e data/shared/extensions/pi-genie-bridge/package --list-models pi-genie` lists four models, and `pi -e <same> --model pi-genie/augmented -p "<prompt that runs bash>"` answers with the command output.
- [x] #16 On the scratch instance, `proxy` runs Pi's tools with Pi's prompt only. Check: a conversation on `pi-genie/proxy` runs a `bash` command and shows its output in the tool card. The Genie session file has Pi's prompt as `base_instructions`, no skills message, and only Pi's tools in the tools that Genie offers.
- [x] #17 On the scratch instance, `assisted` uses a Genie One MCP tool. Check: a conversation on `pi-genie/assisted` answers a question about the test workspace with a Genie One MCP tool, and the Genie session file shows the MCP tool call with no error.
- [x] #18 On the scratch instance, `augmented` uses Pi's tools and Genie's own tools in one conversation. Check: a conversation on `pi-genie/augmented` runs Pi's `bash` (a tool card shows) and Genie's own command tool. The Genie session file has Genie's own `base_instructions`, Pi's prompt as a developer message, and the Pi tool as a top-level call, not inside `exec`.
- [x] #19 On the scratch instance, an `agent` subagent runs a Databricks task in its worktree. Check: in a scratch project that is a git repository, a subagent with `model: pi-genie/agent` and `isolate: worktree` runs a query on the test workspace and writes a file. Its answer gives the query result, the file is in its worktree, and the Genie session file's `cwd` is the worktree.
- [x] #20 On the scratch instance, the context window of each `pi-genie` model equals the window that Genie uses. Check: `GET /api/models` gives each model's `contextWindow`; a Genie session file of the live checks gives `model_context_window` in its token usage, and the two values are equal.
- [x] #21 The README explains the setup, the level table and each level's keys, the origin of the copy and its changes from 1.1.0, and the Genie version of the live checks. It states that the bridge sets no Genie model, provider, workspace or credential (Omnigent PR #6109), and that `proxy` and `assisted` use Genie only as a model channel. Its limits are: Mac only, Genie's own tool calls not shown as tool cards, a new thread after a reload or a restart when a turn waits at a tool call, and Pi's prompt not sent at `agent`. Check: read `data/shared/extensions/pi-genie-bridge/README.md`; it has each of these.
- [x] #22 `docs/skills-and-extensions.md` says that `pi-genie-bridge` works only on a local run. Check: read the "User" line of "Where to put an extension".
- [x] #23 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
### Problem

Ultimate has no way to run a conversation or a subagent on Genie Code CLI (`genie`), the Databricks coding agent. The Codex bridge (ULT-149) runs `codex app-server` with a fixed policy: Pi's prompt replaces Codex's instructions, and only Pi's tools run. Genie speaks the same app-server protocol, but it rejects the bridge's launch flags (`-c`, `--disable`) and its Codex version check, and the fixed policy cannot give Genie its own instructions and tools.

**Why:** the user asks for a Pi Genie bridge like `pi-codex-bridge`, "but with more flexibility": a choice from Genie as a model only to the whole Genie agent with all its context and tools. The first use is a model family for Databricks work, whose subagents run their tasks on Genie. Success: a subagent on `pi-genie/agent` runs a Databricks task with Genie's own tools and returns the result, and a conversation on `pi-genie/augmented` has Genie's tools and Pi's tools together.

### Outcome

On the Mac, Ultimate and plain Pi list four `pi-genie` models, one for each isolation level, and run conversations on them through `genie app-server` with the user's Genie sign-in.

### Approach

A new user extension `data/shared/extensions/pi-genie-bridge/` in `ulti-agent` has the same split as the Codex bridge:

- `package/` is a Pi extension (`export default function (pi)`), so `pi -e` loads it in plain Pi. It starts from a copy of the source of `@vanillagreen/pi-codex-bridge` 1.1.0 (MIT, license kept). Upstream retired that package on 2026-11-29 (kendex #7323), so the copy is ours. The copy keeps three behaviors of the ULT-149 patch: no login file check, only the same conversation stops a waiting turn, and the private thread folder. It replaces the fixed policy with one policy for each level. The folder can move to its own repository later.
- `server.ts` is the Ultimate wrapper for Pi Durable, as in `pi-codex-bridge/server.ts`. It also gives the bridge each conversation's folder: a hook before each model request maps the Pi session ID to its conversation, and the host lists the conversation's folder. In plain Pi, the folder is the session folder.

One provider, `pi-genie`, has one model for each level. Each level has its own private `GENIE_HOME` and its own `genie app-server`, because Genie takes its launch settings only from `config.toml`. Each start writes the level's `config.toml`: a copy of the user's `~/.genie/config.toml` (the sign-in and the user's own settings), with the level's settings added. The bridge sets no Genie model, provider, workspace or credential: Omnigent's Genie harness (PR #6109) says the Genie team asks clients to leave them alone. Pi's thinking level goes to Genie as the turn's `effort`, from the efforts that Genie lists.

| Model | Genie's instructions | Pi's prompt | Pi's tools | Genie's own tools | Folder | Sandbox, approvals |
|---|---|---|---|---|---|---|
| `pi-genie/proxy` | replaced | `baseInstructions` | yes | none; no MCP servers, no skills | private | `read-only`; requests declined |
| `pi-genie/assisted` | replaced | `baseInstructions` | yes | Genie's MCP servers (Genie One) and skills; no shell, patch or sub-agents | private | `read-only`; requests declined |
| `pi-genie/augmented` | kept | `developerInstructions` | yes, as top-level tools | all, sub-agents included | the conversation's folder | `danger-full-access`, `never` |
| `pi-genie/agent` | kept | not sent | no | all, sub-agents included | the conversation's folder | `danger-full-access`, `never` |

At `agent`, Genie gets only the conversation's messages. The instructions of a subagent definition are part of Pi's prompt, so they do not reach Genie: put what Genie must know in the task.

```mermaid
flowchart LR
  U["Ultimate: server.ts"] --> P["package/: pi-genie provider"]
  Pi["plain Pi: pi -e"] --> P
  P --> L1["proxy: GENIE_HOME 1"]
  P --> L2["assisted: GENIE_HOME 2"]
  P --> L3["augmented: GENIE_HOME 3"]
  P --> L4["agent: GENIE_HOME 4"]
  L1 & L2 & L3 & L4 --> G["genie app-server --stdio"]
```

Read the investigation of 2026-12-18 in the task notes before you start. It found Genie behaviors that break the copied settings.

### Scope

**Size:** one branch, in the parent repository `ulti-agent`, not in `src/`. Start the implementation branch in the `ulti-agent` folder.

**Non-goals:**
- Do not show Genie's approval requests as question cards. `augmented` and `agent` run with full access and no approvals. A later task can add approval cards, as Omnigent shows them.
- Do not show Genie's own tool calls as Ultimate tool cards. They stay in Genie's session file, as the Claude bridge does with the MCP tools that Claude Code runs itself.
- Do not set Genie's model, provider, workspace or credential.
- Do not install Genie. The user installs it in `~/.genie` and signs in; the bridge uses `genie` from `PATH`.
- Do not support the container. It has no Genie and no Genie sign-in.
- Do not pin a Genie version. The README names the version that the live checks used.
- Do not remove a tool at `augmented` that does the same as a Pi tool, such as Genie's `exec_command` next to Pi's `bash`.
- Do not keep a Genie turn alive across a reload of the extension or a restart of the host. A conversation that stopped at a tool call then starts a new thread with the history as text, as the Codex bridge does.
- Do not create the Databricks model family or a subagent definition. The user adds the family in Settings with the model `pi-genie/agent`.
- Do not change `pi-codex-bridge`, and do not move it to the copy.

**Files** (repository `ulti-agent`):
- `data/shared/extensions/pi-genie-bridge/`: the Pi extension in `package/`, the Ultimate wrapper, the README and the tests.
- `docs/skills-and-extensions.md`: the "User" line of "Where to put an extension" says that `pi-genie-bridge` works only on a local run.
- `local.sh`: the install step of `pi-genie-bridge`, only if the extension needs a runtime package, such as a TOML parser for the merge of `config.toml`.

**Related tasks:**
- ULT-149 "Add a Codex bridge extension for Pi in Ultimate": the source of the copied bridge, its patch changes and its wrapper. Its code is on `main` of `ulti-agent`.

### Decisions

1. Build all four levels: `proxy`, `assisted`, `augmented`, `agent`. Rejected: only `augmented` and `agent`, and the three levels without `proxy`. [user]
2. Copy the retired bridge source into the new extension in the shared folder, with the same split as the Codex bridge: a Pi extension that works in plain Pi, and an Ultimate wrapper for Pi Durable. Omnigent's Genie harness is a reference. The package may move to its own repository later. Rejected: a new repository now, a larger pnpm patch on a frozen package, a new bridge class on the protocol helpers. [user]
3. At `augmented` and `agent`, Genie works in the conversation's own folder. Rejected: always the project folder, and a private folder. [user]
4. At `augmented` and `agent`, Genie's own commands run with full access and no approvals, for now. Approval cards are a possible later task. [user]
5. Live checks on a scratch Ultimate instance are acceptance criteria, as an exception for this task to the parent `AGENTS.md` rule "Verify the result without live data or credentials", as in ULT-149. [user]
6. The user installs Genie in `~/.genie` and signs in with the profile that the user named in #15107; the bridge uses `genie` from `PATH`. [user]
7. The models offer Genie's listed efforts as thinking levels, sent as `effort`. The bridge sends no `model`. Rejected: no thinking control. [user]

### Choices I made

- One model for each level, not one setting: a subagent definition and a model family pick a model by `provider/modelId`, so each subagent can have its own level.
- Each level's private `GENIE_HOME` is under Pi's agent folder and keeps its sessions. A thread resumes after a reload only when its last turn ended, as in the Codex bridge. The skills folder links to `~/.genie/skills` at every level except `proxy`.
- The level's `config.toml` keeps every key of `~/.genie/config.toml`, and the level's keys win: "nothing taken out" at `augmented` and `agent`. A setting that Genie accepts for each thread goes in the `config` field of `thread/start` and `thread/resume`.
- The branch finds in the live run what else the private `GENIE_HOME` needs, such as the onboarding state and a `PATH` on which the Genie One helper finds `databricks`. If the fix needs Genie's token cache or a shared `~/.genie`, the branch asks the user first, because it touches the credential.
- `proxy` and `assisted` keep the Codex bridge's audit of thread items: an item of a Genie tool that the level does not allow stops the turn. The feature audit, which reads Codex's feature list for each version, goes: Genie releases often, and the item audit stops what runs.
- At `augmented` and `agent`, Genie's sub-agents run. A thread that the bridge did not start, and an MCP server start, do not stop the app-server: "nothing taken out" is the definition of these levels.
- At every level, Genie does not offer `request_user_input`, and the bridge declines MCP elicitations: no user answers Genie inside a turn. A Pi tool call from a thread that the bridge did not start gets an error result.
- The context window of each model comes from Genie's model catalog, as the Codex wrapper reads `codex debug models`, so Ultimate compacts before Genie reaches its limit. The ULT-149 setting `model_context_window` is not copied: it is a model setting, and Genie reported 828,400 tokens without it.
- One probe at the load shows that Genie is installed and signed in. Each level's `genie app-server` starts at the level's first request.
- The tests use the extension's own `vitest`, as `pi-codex-bridge` does, and run with `pnpm test` in the extension folder.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Investigation, 2026-12-18: local tests on a Mac with Genie Code CLI 0.6.0, installed with the official `install.sh` into a scratch `GENIE_HOME` and `GENIE_INSTALL_DIR` with `--no-modify-path`. Sign-in used the Databricks CLI profile of a test workspace. A Python script played the Ultimate side of `genie app-server --stdio`.

Install and sign-in
- `genie exec` failed with "Genie onboarding is not complete. Run `genie` to finish setup before running Genie non-interactively." until the first interactive start ran.
- The first start asks for a profile with Genie Code access, then for the workspace for queries, deployments and MCP servers. It writes `$GENIE_HOME/config.toml`: `databricks_profile`, `model_provider = "databricks"`, a provider with `base_url = "https://<workspace-host>/ai-gateway/clients/genie-cli/openai/v1"` and `wire_api = "responses"`, and an auth command `databricks auth token --profile <profile> ...`.
- After sign-in, `genie exec --json --skip-git-repo-check -s read-only "Reply with the single word: pong"` answered `pong` as JSON events.
- The interactive start also starts a background `genie app-server --managed-daemon` (v0.6.0 `/agents`).

app-server protocol
- `initialize` answered with `codexHome` equal to `GENIE_HOME`.
- `model/list`: before sign-in it listed several `gpt-6.2-*` models; after sign-in it listed one model, `genie-code-cli-primary`.
- `genie app-server` rejects `-c` and `--disable` ("unexpected argument"). `genie -c ... app-server` fails the same way. `pi-codex-bridge` passes about 40 `--disable` flags and several `-c` settings, so its launch fails without a change. Its version check (Codex 0.163.0 and 0.166.0 only) also refuses `genie --version` (`genie 0.6.0`).
- `proxy` test: `thread/start` with `baseInstructions`, `sandbox: "read-only"`, `approvalPolicy: "untrusted"`, `environments: []` and one dynamic tool `pi.echo`. `turn/start` gave `item/tool/call` for `pi.echo`. The script answered it, and the model gave the result in its final message. `thread/tokenUsage/updated` reported `modelContextWindow` 828400.
- `augmented` test: `thread/start` with no `baseInstructions`, `developerInstructions` with a test word, no `environments` field, `approvalPolicy: "never"`, `sandbox: "read-only"` and `pi.echo`. In one turn the model called `pi.echo`, ran `echo genie-shell-ok` with Genie's own command tool (output returned), and gave the test word.
  - The session file in `$GENIE_HOME/sessions/` has `base_instructions` of 22,024 characters, which start "You are Genie, a coding agent running in the Genie CLI". It also has the Pi text as a developer message and Genie's skills list.
  - The model listed its tools: `exec`, `wait`, `request_user_input`; inside `exec`: `apply_patch`, `exec_command`, `web_search`, `view_image`, `write_stdin`, the MCP resource tools and the goal tools; `pi__echo` also inside `exec`; sub-agent tools (`spawn_agent` and others); `multi_tool_use.parallel`.
- With `environments: []`, as `pi-codex-bridge` sends, Genie's command tool failed: "no usable execution environment is available". The `augmented` and `agent` levels must leave the field out.
- Pi's tools sat inside Genie's `exec` tool. `pi-codex-bridge` prevents this with `features.code_mode.direct_only_tool_namespaces=["pi"]`. For Genie, that setting must go into `config.toml`.
- The Genie One MCP server failed to start in the app-server tests: "MCP HTTP headers helper exited with status exit status: 127". Cause not confirmed: probably the helper did not find the bundled `databricks` on the `PATH` of the script. The `assisted`, `augmented` and `agent` levels need this to work.

Not tested: a tool call of more than 420 s, parallel tool calls, `thread/resume`, `turn/interrupt`, two conversations at the same time, a write sandbox with approval requests, Genie sub-agents, and the context window that `model/list` gives.

Points for refinement
- Two tools do the same thing in `augmented` (Pi's `bash` and Genie's `exec_command`). The bridge can say which one to use in Pi's prompt, or turn off Genie tools in `config.toml`.
- Genie's own tool calls do not show as Ultimate tool cards, and Ultimate cannot resume them after a restart. The Claude bridge has the same limit for the MCP tools that Claude Code runs itself.
- Approvals in a write sandbox: an automatic policy, or Ultimate question cards (Omnigent shows approval cards).
- Genie sub-agents: allow them or turn them off.
- Genie's instructions add about 22,000 characters before Pi's prompt.
- Open Genie issues: [#6](https://github.com/databricks/genie-code-cli/issues/6) (`apply_patch` rejects several hunks for one file), [#8](https://github.com/databricks/genie-code-cli/issues/8) (`genie exec resume` option order).

Refinement in progress, #15107: the user chose that this task builds all four levels (`proxy`, `assisted`, `augmented`, `agent`), 2026-12-18. The user saw these facts first: `proxy` gives about the same as the `ug pi` models; `proxy` and `assisted` use Genie only as a model channel, which Omnigent PR #6109 says the Genie team asks clients not to do; each level adds its own config, process and tests. Rejected: only `augmented` and `agent`; `augmented`, `agent` and `assisted`.

Refinement in progress, #15107: the user chose approach B, a copy of the `@vanillagreen/pi-codex-bridge` 1.1.0 source (MIT) in the new extension, 2026-12-18. Facts shown first: upstream retired the package on 2026-11-29 (kendex commit 5629678c, PR #7323; the retirement record in `kendex.toml` says "Use Pi's native sign-in."), so 1.1.0 is the last version; Pi's native `openai-codex` provider cannot use the Databricks Codex provider or Genie; no other Pi provider for the app-server protocol was found on GitHub (web search tools were down); Omnigent's Genie harness is Python (a reference, not a library); `genie exec --json` serves only the `agent` level. The user's words: "I might create its own repo, but for now lets start here in the shared folder. We have also the omniagent bases. Lets create the same split, a pi-genie-bridge that works in pi and pi-durable for ultimate". So: the code lives in `data/shared/extensions/` of `ulti-agent` for now; Omnigent's Genie harness is a reference; the same split as the Codex bridge: a Pi extension `pi-genie-bridge` that works in plain Pi, plus an Ultimate wrapper for Pi Durable. The Codex bridge stays on its patch. Rejected: D, a new repository with only the package (maybe later, by the user); A, a larger pnpm patch on a frozen package; C, a new bridge class on the protocol helpers.

Refinement in progress, #15107: the user chose that at `augmented` and `agent` Genie works in the conversation's own folder (a worktree subagent in its worktree, other conversations in the project folder; in plain Pi, the session folder), 2026-12-18. Source of the mechanism: a `GenerationTask.beforeRequest` hook maps the Pi session ID (ProviderDoc) to the conversation, as `server/tool-arguments.ts` `modelTrace` does, and `host.conversations()` gives the conversation folder. Rejected: always the project folder (a worktree subagent would edit the shared checkout); a private folder (Genie's own tools would see no project). Agent's choices, shown to the user and not corrected: `proxy` and `assisted` keep a private folder with no `AGENTS.md`, as the Codex bridge; layout `pi-genie-bridge/package/` (the Pi extension, loadable with `pi -e`, movable to its own repository later) plus `pi-genie-bridge/server.ts` (the Ultimate wrapper); one provider `pi-genie` with one model for each level (`pi-genie/proxy`, `pi-genie/assisted`, `pi-genie/augmented`, `pi-genie/agent`).

Refinement in progress, #15107: the user chose that at `augmented` and `agent` Genie's own commands run with full access and no approvals (`sandbox: danger-full-access`, `approvalPolicy: never`), 2026-12-18. Reason shown: the same trust as Pi's own `bash`, which Ultimate runs with no sandbox and no approval; a subagent cannot open a question card, so an approval card would wait for nobody. The user's words: "for now lets do this, and note in the task potential approvals later": the draft lists approval requests (question cards, as Omnigent shows them) as a non-goal and a possible later task. Rejected: `workspace-write` with network (a `databricks` token refresh may write outside the allowed folders, not tested); approval cards in Ultimate (not now).

Refinement in progress, #15107: the user chose live checks as acceptance criteria, as in ULT-149: an exception for this task to the parent AGENTS.md rule "Verify the result without live data or credentials", 2026-12-18. The branch runs them on a scratch Ultimate instance before the submit. Fast tests with a fake app-server client and a fake host stay for the bridge logic and the wrapper. Reason shown: only a run against Genie proves that Genie accepts each level's settings (Genie rejects `-c` and the launch flags; the Genie One MCP server failed to start with exit 127; `environments: []` broke Genie's command tool). Rejected: live checks only after the landing.

Refinement in progress, #15107: the user chose to install Genie Code CLI in `~/.genie` and sign in; the bridge uses `genie` from `PATH`, as the Codex bridge uses the `codex` that signs in. The branch asks the user for the sign-in step. The user named the Databricks CLI profile of the test workspace to use for the sign-in (#15107, card message 122); it is not written here because the task holds only public information. Rejected: the branch installs Genie in a scratch folder for the checks.

Refinement in progress, #15107: refinement-review (subagent, 14 findings) on the draft. Draft fixes (agent, minor), not user decisions:
- E1: criteria for each level assert the level fields in `thread/start`, `turn/start` and `thread/resume` (the copied bridge also sends `environments: []`, `approvalPolicy` and `sandbox` in `turn/start` and `thread/resume`).
- E2: no skills link at `proxy`; the `proxy` live check also records the tools that Genie offers and the absence of a skills message.
- E3: criterion 1 reads the launch through the bridge's launch seam (no spawned process, per src/docs/testing.md) and asserts that the level `config.toml` keeps each key of `~/.genie/config.toml` and adds the level's keys, which the README lists.
- E4: the MCP server start does not close the app-server at `assisted`, `augmented` and `agent`; a conversation with no folder uses the project folder; plain Pi uses the session folder (fast test with a fake Pi context).
- E5: the picker live check is removed; the fast provider test also asserts that the models are available.
- D1: the README criterion also lists that the bridge sets no Genie model, provider, workspace or credential (Omnigent PR #6109), and that `proxy` and `assisted` use Genie only as a model channel.
- G1: the level `config.toml` is a copy of the whole `~/.genie/config.toml` with the level keys winning ("nothing taken out"); settings that Genie accepts per thread go in the `config` field of `thread/start` and `thread/resume`. If the merge needs a TOML package, `local.sh` gets its install step, as for `pi-codex-bridge`.
- G2: the branch finds in the live run what the private `GENIE_HOME` needs (onboarding state, the `PATH` of the Genie One helper). Stop rule: if the fix needs Genie's token cache or a shared `~/.genie`, the branch asks the user, because it touches the credential.
- G3: `request_user_input` off and MCP elicitations declined at all levels; a Pi tool call from a thread that the bridge did not start gets an error result and does not close the app-server; both in the criterion for `augmented` and `agent`.
- G4: the context window comes from Genie's catalog, as the Codex wrapper reads `codex debug models`, if Genie has the same command; a live criterion compares it with Genie's `modelContextWindow`. The ULT-149 change `model_context_window` is not copied: it is a model setting, and Genie reported 828,400 without it.
- G6: corrected the choice: a thread resumes after a reload only when its last turn ended, as the Codex README says.
- G7: one probe at load; each level's app-server starts at its first request.
- T1: the investigation paragraph in the Approach is replaced by a pointer to the task notes.
Open for the user: G5, thinking levels and `effort` on `turn/start`, and no `model` field.

Refinement in progress, #15107: review finding G5 settled by the user, 2026-12-18: the `pi-genie` models offer Genie's listed efforts (from `model/list`) as thinking levels, and the bridge sends Pi's thinking level as `effort` on `turn/start`. The bridge sends no `model` field, so Genie's own model stays. Rejected: no thinking control (Genie's own configured effort only).

Approved by the user on 2026-12-18 in #15107 (card message 126, option "Approve and implement here").
Rejected: only `augmented` and `agent`, or the three levels without `proxy`: the user chose all four levels.
Rejected: a new repository with only the bridge package, now: maybe later, by the user.
Rejected: a larger pnpm patch on the frozen `@vanillagreen/pi-codex-bridge` 1.1.0: upstream retired the package.
Rejected: a new bridge class on the protocol helpers: it rewrites the tested thread and turn logic.
Rejected: always the project folder at `augmented` and `agent`: a worktree subagent would edit the shared checkout.
Rejected: a private folder at `augmented` and `agent`: Genie's own tools would see no project.
Rejected: `workspace-write` with network: a `databricks` token refresh may write outside the allowed folders (not tested).
Rejected: approval cards in Ultimate, now: a possible later task.
Rejected: live checks only after the landing: only a run against Genie proves the levels.
Rejected: the branch installs Genie in a scratch folder: the user installs it in `~/.genie`.
Rejected: no thinking control for the `pi-genie` models.

Refinement review (refinement-review subagent, 14 findings):
- E1 fixed (criteria 2-5): the level fields are checked in `thread/start`, `turn/start` and `thread/resume`.
- E2 fixed (criteria 2, 16): no skills link at `proxy`; the live check reads the skills message and the offered tools.
- E3 fixed (criteria 1, 21): the launch is read through the seam with no spawned process; the README lists each level's keys.
- E4 fixed (criteria 3, 8, 11, 12): MCP server start, a conversation with no folder, the plain-Pi folder.
- E5 fixed (criterion 13): the picker check removed; the fast test asserts the models are available.
- D1 fixed (criterion 21): the README states the "leave Genie alone" rule and the model-channel fact.
- G1 fixed (Choices, Files): the whole `~/.genie/config.toml` is kept and the level keys win; `local.sh` only if a TOML package is needed.
- G2 fixed (Choices): the private home's needs are found in the live run; the branch asks the user before it touches the credential.
- G3 fixed (criteria 8, 9): Genie's requests at `augmented` and `agent`.
- G4 fixed (Choices, criterion 20): the window from Genie's catalog; `model_context_window` not copied.
- G5 user decision (Decision 7, criterion 6): Genie's efforts as `effort`, no `model`.
- G6 fixed (Choices, criterion 21): resume after a reload only when the last turn ended.
- G7 fixed (Choices): one probe at the load; each level starts at its first request.
- T1 fixed (Approach): the investigation facts point to the task notes.
Documentation check: the levels, the "leave Genie alone" rule and the reason for the copy go in the extension README (criterion 21); `docs/skills-and-extensions.md` (criterion 22). No src/docs page changes. Relationships: no dependencies, no dependents; ULT-149 related; no milestone fits. Follow-up tasks: none.

Refinement in progress, #15107: the first approval option "Approve and implement here" could not apply: this branch's worktree is of the `src` repository, and the task changes only files in `ulti-agent`, so its `workspace submit` would not land the work (the same problem stopped branch #11160 of ULT-149). The user then chose (card message 128, 2026-12-18): move the task to `To implement` and ask @ultimate to start the implementation branch in the `ulti-agent` folder. The user's note: the implementation branch runs on the Opus 5.5 model. Rejected: implement in a separate checkout of `ulti-agent` from this branch (no landing, audit or push would cover it).

Implementation, #15720, 2026-12-18 (branch ultimate/c0de2b-15720 of ulti-agent):
- b4e182d: the unchanged `src/` and `LICENSE` of `@vanillagreen/pi-codex-bridge` 1.1.0 in `data/shared/extensions/pi-genie-bridge/package/` (the ULT-149 patch reversed), so the next commits show the changes from 1.1.0.
- 3380750: the bridge, the wrapper, the fast tests, `local.sh` and `docs/skills-and-extensions.md`. `pnpm test` in the extension folder: 4 files, 40 tests passed. By-hand mutation: 66 mutants, all killed after the triage (see the commit message).
- Fast-test evidence so far (all in `data/shared/extensions/pi-genie-bridge/test/`, revision 3380750, passed):
  - Criterion 1: `launch.test.ts` "<level> launch > starts `genie app-server --stdio` in its private home ...": through the spawn seam, for each level, the command `genie`, the arguments `['app-server', '--stdio']`, the child's `cwd` and `GENIE_HOME` equal the private home, the child env keeps only the allowlist, each user key is kept unless the level names it, each level key is in the written `config.toml`.
  - Criterion 2: `levels.test.ts` "proxy > sends Pi's prompt as baseInstructions ..." (thread/start, turn/start, thread/resume fields) and `launch.test.ts` "proxy launch" (no `skills` link).
  - Criterion 3: `levels.test.ts` "assisted > sends Pi's prompt ..." and "assisted > keeps the app-server at an MCP server start ...".
  - Criterion 4: `levels.test.ts` "augmented > sends Pi's prompt as developerInstructions ...".
  - Criterion 5: `levels.test.ts` "agent > sends no Pi prompt, no Pi tools ...".
  - Criterion 6: `levels.test.ts` "every level > <level> sends no model and Pi's thinking level as the effort".
  - Criterion 7: `levels.test.ts` "proxy > stops the turn at a Genie command item", "assisted > keeps the app-server at an MCP server start and the turn at an MCP tool item, and stops the turn at a command item".
  - Criterion 8: `levels.test.ts` "augmented|agent with Genie's own tools > keeps the turn and the app-server through Genie's items, an MCP start and a sub-agent thread, and ends with the final message" (also: an approval request is declined and does not stop the turn).
  - Criterion 9: `levels.test.ts` "every level > <level> declines an MCP elicitation" (answer `{action: 'decline', content: null, _meta: null}`) and `launch.test.ts` (`tools.experimental_request_user_input.enabled` is `false` in the written `config.toml` of each level).
  - Criterion 10: `levels.test.ts` "proxy|assisted|augmented with two conversations > keeps another conversation's waiting turn".
  - Criterion 11: `server.test.ts` "starts each augmented and agent thread in its conversation's folder, or the project folder".
  - Criterion 12: `package.test.ts` "starts a augmented|agent thread in the session folder".
  - Criterion 13: `server.test.ts` "keeps the provider with its four models registered across a reload", `package.test.ts` "lists the four levels as available models".
  - Criterion 14: `server.test.ts` "shows one notice that names the cause and offers no model when genie is not on PATH" (notice `genie-not-found`).
- Choices made in the implementation, inside the approved plan:
  - At `augmented` and `agent`, a Genie approval request (which `approvalPolicy: never` should not send) is declined and the turn goes on; at `proxy` and `assisted` it is declined and stops the turn, as in the Codex bridge.
  - A message of one level is not the thread boundary of another level, because each level has its own Genie home: the other level starts a new thread with the history as text.
  - At `agent`, the thread does not change when Pi's prompt or tools change, because `agent` sends neither.
  - `local.sh`: the copy step leaves out every `node_modules` folder (`find . -name node_modules -prune`), because `pi-genie-bridge` has one in `package/` too. For the other bridges the result is the same.
- Open: the live checks (criteria 15 to 20) wait for the Genie install and sign-in in `~/.genie` (question card 133 in #15720). The context window source (criterion 20) and the needs of the private home (onboarding state, the `PATH` of the Genie One helper) are found in the live run.

Task ID: this task was ULT-162 until 2026-12-18. The ledger had a second task with that ID ("Allow the Thread mode with a parked question", Done), and refused every write to ULT-162. The user chose to give this task a new ID (card 138 in #15720, option "Rename this Genie task to a new ID"); it is ULT-167 since ledger commit 5e2ceabb5. Rejected: rename the Done task to ULT-167; the user repairs it. The commits b4e182d, 3380750, 9ce2906, 23e42d1 and d3fd696 of branch ultimate/c0de2b-15720 name ULT-162; be5ab8b names ULT-167. The refinement branch ultimate/c0de2b-15107 still holds the old file ult-162 (cross-branch, diagnostic only).

Live run, #15720, 2026-12-18. The user answered card 133: "there should be no live checks, why are you not installing it into ~/.genie and use the current fevm profile in databricks cli already". The branch then installed Genie Code CLI 0.6.0 with the official `install.sh --no-modify-path` into `~/.genie` (`genie` in `~/.local/bin`, which is on `PATH`; no shell file changed), and finished the first start of `genie` in an empty folder with the profile `fevm-migration-tools` for both access and queries (the profile was selected in a tmux pane by reading the selected row and its Workspace ID, never by a count of rows).

Live findings and the fixes (commit 9ce2906):
- `features.multi_agent` is deprecated in Genie 0.6.0; the contained levels now set `agents.enabled = false`. Before, `proxy` offered the `collaboration.*` sub-agent tools.
- Genie puts its own skills and the Databricks skills (`databricks-skills/`) in each home, so `proxy` had a 20,000-character skills list with no skills link. `proxy` now sets `skills.include_instructions = false`.
- A Genie One MCP call asked `item/tool/requestUserInput` ("Approve app tool call?"), and with `approvalPolicy: never` failed: "MCP tool call requires approval, but approval policy is never". The levels with MCP servers now set `mcp_servers.<name>.default_tools_approval_mode = "approve"` for each server of the user's config.toml.
- At `assisted`, Genie put the MCP tools inside `exec`, which fails closed ("code-mode host is disabled"). `assisted` now adds each MCP namespace to `direct_only_tool_namespaces`.
- Genie has no `debug models` command and no catalog file. Each `thread/tokenUsage/updated` gives `modelContextWindow`; the models take it, and `<homes>/context-window.json` keeps it for the next load.
- The Genie One MCP server started with no exit 127 (the investigation's failure): Genie's onboarding writes `http_headers_helper = "genie --genie-mcp-auth-headers <profile>"`, and `genie` is on `PATH`. The private home needed no token cache and no shared `~/.genie`: the copy of `config.toml` was enough.

Drift from the plan, inside the Files list: the context window source is the token usage of a turn, not Genie's model catalog (Genie 0.6.0 gives a client no catalog). New level keys: `agents.enabled`, `skills.include_instructions`, `default_tools_approval_mode`, and the MCP namespaces at `assisted`; the README lists them.

User decision, card 136 in #15720, 2026-12-18: criterion 16 accepts `functions.exec`, `functions.wait` and `multi_tool_use.parallel` next to Pi's tools at `proxy` and `assisted`, because `exec` fails closed ("code-mode host is disabled") and runs nothing (option "Accept them, because exec fails closed"). Rejected: remove them through Genie's model catalog (`model_catalog_json`), which breaks the rule to leave Genie's model alone. The README lists this limit.

Live evidence (commit 9ce2906, Genie 0.6.0, Pi 1.5.2 for plain Pi; scratch Ultimate instance: `local.sh --data-dir /tmp/ult162/scratch-data --port 4791 /tmp/ult162/scratch-ws`, a git repository, with `PI_GENIE_BRIDGE_HOME=/tmp/ult162/homes-scratch`):
- Criterion 15: `pi -e data/shared/extensions/pi-genie-bridge/package --list-models pi-genie` listed `agent`, `assisted`, `augmented`, `proxy`. `pi -e <same> --model pi-genie/augmented --no-session -p "Use your bash tool to run: echo pi-genie-live-ok && uname -s ..."` answered `pi-genie-live-ok` / `Darwin`. `--model pi-genie/agent` ran `pwd && echo agent-ok` with Genie's own tools.
- Criterion 16: conversation #44 on `pi-genie/proxy` ran Pi's `bash` (`echo ult-proxy-ok && date +%Y`, tool result `ult-proxy-ok 2026`). Session file: `base_instructions` is Pi's prompt (starts `<identity>`), `cwd` is the private home, no skills message (developer messages: permissions only), the only call is `pi.bash`. The tools that Genie offers at `proxy` (plain Pi run): `pi.bash`, `pi.edit`, `pi.read`, `pi.write`, plus `functions.exec`, `functions.wait` and `multi_tool_use.parallel`, which the user accepted (card 136).
- Criterion 17: conversation #77 on `pi-genie/assisted` answered "148 catalogs are visible" with an Explore in Databricks link. Session file: `genie_ask` and four `genie_poll_response` calls of `mcp__genie_one_mcp_fevm_migration_tools` as top-level calls, each with output and no error; `base_instructions` is Pi's prompt.
- Criterion 18: conversation #105 on `pi-genie/augmented` ran Pi's `bash` (tool card, `from-pi-bash`, `/private/tmp/ult162/scratch-ws`) and Genie's `exec_command` (`from-genie-exec`). Session file: `base_instructions` of 22,024 characters starting "You are Genie, a coding agent running in the Genie CLI", Pi's prompt as a developer message of 50,735 characters, `CALL function_call pi bash` as a top-level call, and `exec_command` inside Genie's `exec`. `cwd` is the project folder of the conversation.
- Criterion 19: parent #139 on `pi-genie/augmented` called `subagent` with `model: "pi-genie/agent"`, `isolate: "worktree"`. Subagent #168 answered: count 148, file `/private/tmp/ult162/scratch-data/.ultimate/projects/scratch-ws-9432d4f3/worktrees/168/catalog-count.txt`, `pwd` the same worktree. The file holds `148` and `git status` in the worktree shows it untracked. Session file `cwd`: that worktree; approval `never`, sandbox `danger-full-access`; calls `genie_ask`, `genie_poll_response`, `apply_patch`.
- Criterion 20: `GET /api/models` on the scratch instance gave `contextWindow` 828400 for `proxy`, `assisted`, `augmented`, `agent`; every session file above gives `model_context_window` 828400.
- The scratch instance was stopped after the checks.

Fast tests at d3fd696: `pnpm test`, 5 files, 51 tests passed. Mutation: 66 (3380750), 16 (9ce2906) and 16 (d3fd696) mutants by hand; all killed except one equivalent (W3, recorded in d3fd696).
- Criterion 6 also: `test/package.test.ts` "offers Genie's listed efforts as the thinking levels of each model, and `none` as off" (d3fd696).
- Criterion 21: README at d3fd696 has the setup, the level table and the keys table, the origin and the changes from 1.1.0, Genie 0.6.0 as the live version, the "leave Genie alone" rule with Omnigent PR #6109, the model-channel fact, and the limits (Mac only, Genie's own tool calls not shown as tool cards, a new thread after a reload or restart at a waiting tool call, Pi's prompt not sent at `agent`).
- Criterion 22: `docs/skills-and-extensions.md` "User" line says that `pi-genie-bridge` works only on a local run (commit 3380750).

Review, #17140, range 97b271e..23e42d1: NEEDS CHANGES
- [P2] No test for the thinking levels of the registered models (Decision 7), package/src/models.ts:31-45: fixed in d3fd696.
- [P3] Mutation covered chosen lines; home resolution, config read errors and window record checks untested, package/src/genie-home.ts:11-47, package/src/index.ts:17-24: fixed in d3fd696 (one equivalent mutant W3, one untested write catch with reason).
- [P3] Genie's own commands at augmented and agent get the reduced environment, package/src/environment.ts:6-41: open, waiting for the user (card 141, question 1)
- [P3] README container claim unproven, README.md:93: fixed in d3fd696 (both results); container setting open, waiting for the user (card 141, question 2)
- [P3] A compaction as the first request after a restart runs in the project folder, server.ts:39-46: fixed in d3fd696 (README limit).
Decisions: criterion 16 accepts exec, wait and multi_tool_use.parallel at proxy and assisted (card 136); the task ID moves to ULT-167 (card 138). Open: card 141.
Review follow-up, #17140, range 23e42d1..d3fd696: APPROVED. The P2 and the first P3 are fixed; the container text and the compaction limit are fixed in the README; the environment and the container setting wait for the user. Whole range reviewed: 97b271e..d3fd696. be5ab8b after it changes one README line (the task ID), not reviewed.

User decisions, card 141 in #15720, 2026-12-18 (they settle the two items marked "open, waiting for the user (card 141 ...)" in the Review section above):
- Question 1, option "Give them Ultimate's full environment": at `augmented` and `agent`, `genie app-server` gets the whole environment of the Pi process, so Genie's own commands see the same variables as Pi's own `bash`. `proxy` and `assisted` keep the allowlist. Rejected: keep the allowlist at every level and list it as a limit. Done in 47d4cc7.
- Question 2, option "No, leave the container settings as they are". The user's note: "I mean I don't know why you are mentioning the container, but that's out of the scope here. The scope is building extension, nothing about who is going to use it, configuration outside of it in this instance, etc." 47d4cc7 removes the container text from the README and keeps only the Mac-only limit of criterion 21. Rejected: add `pi-genie-bridge` to the container's disable list.

Evidence of 47d4cc7: failing run `npx vitest run test/launch.test.ts` on be5ab8b, 2 failed (augmented launch, agent launch: child env 5 keys, expected 8); passing run `pnpm test`, 5 files, 51 tests passed; live, plain Pi `--model pi-genie/agent`, Genie's own command printed `env-ok|set` for `$ULT167_MARK` and `SSH_AUTH_SOCK`; mutation by hand 8 of 8 killed (/tmp/ult162/mutation-4.txt). Criterion 1 test now asserts the full environment at `augmented` and `agent` and the allowlist at `proxy` and `assisted` (`test/launch.test.ts` "<level> launch").

Review follow-up, #17140, range d3fd696..47d4cc7: APPROVED. The environment P3 is settled by card 141 question 1 (fixed in 47d4cc7); the container P3 is settled by card 141 question 2.
- [P3] DATABRICKS_* variables of the Pi process reach Genie's sign-in command and its databricks commands at augmented and agent, package/src/environment.ts:35-41: fixed in a52db6f (README limit; the user's decision covers the whole environment, so no code change).
Decisions: card 141 question 1 (full environment at augmented and agent), card 141 question 2 (container settings unchanged, out of scope).
Review follow-up, #17140, range 47d4cc7..a52db6f: APPROVED, no new findings. Whole range reviewed: 97b271e..a52db6f, APPROVED, no open finding.

Review coverage of be5ab8b: the follow-up review #17140 of range d3fd696..47d4cc7 covered two commits and named them: "be5ab8b changes the task ID in the README from ULT-162 to ULT-167" and 47d4cc7. It gave no finding for be5ab8b. This replaces the earlier line "be5ab8b after it changes one README line (the task ID), not reviewed", which was written before that review round.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-18T17:24:01Z

---

Landing audit #17578 checked a52db6f: blocked.
- Criterion 1: met. launch.test.ts '<level> launch' asserts the launch arguments, private GENIE_HOME and written config.toml for each level; 51 tests passed at d3fd696 and again after 47d4cc7 changed the environment test.
- Criterion 2: met. levels.test.ts proxy test and launch.test.ts proxy launch test (no skills link) passed, per the task notes.
- Criterion 3: met. levels.test.ts assisted tests, including the MCP server start, passed.
- Criterion 4: met. levels.test.ts augmented test passed.
- Criterion 5: met. levels.test.ts agent test passed.
- Criterion 6: met. levels.test.ts effort tests and the package.test.ts thinking-level test (d3fd696) passed.
- Criterion 7: met. levels.test.ts proxy and assisted item-audit tests passed.
- Criterion 8: met. levels.test.ts augmented and agent test with Genie's own tools passed.
- Criterion 9: met. levels.test.ts elicitation tests and launch.test.ts request_user_input setting passed.
- Criterion 10: met. levels.test.ts two-conversation tests passed.
- Criterion 11: met. server.test.ts folder test passed.
- Criterion 12: met. package.test.ts session-folder test passed.
- Criterion 13: met. server.test.ts reload test and package.test.ts model-list test passed.
- Criterion 14: met. server.test.ts genie-not-found notice test passed.
- Criterion 15: met. The notes record the pi --list-models run (four models) and a pi-genie/augmented bash run that answered pi-genie-live-ok.
- Criterion 16: met. Conversation #44 and the Genie session file are recorded; the user's decision on card 136 accepts exec, wait and multi_tool_use.parallel.
- Criterion 17: met. Conversation #77 and the Genie session file show genie_ask and genie_poll_response calls with no error.
- Criterion 18: met. Conversation #105 and the session file show Pi's bash as a top-level call and Genie's exec_command.
- Criterion 19: met. Subagent #168 on pi-genie/agent with a worktree returned 148 and wrote the file; the session file cwd is the worktree.
- Criterion 20: met. GET /api/models gave contextWindow 828400 for all four models, equal to model_context_window in the session files.
- Criterion 21: met. I read the README at the tip; it has each required item.
- Criterion 22: met. I read docs/skills-and-extensions.md; the User line says pi-genie-bridge works only on a local run.
- Criterion 23: unmet. The Review sections cover 97b271e..a52db6f with each P2 and P3 finding settled, but the notes do not state that be5ab8b was reviewed. The first follow-up says it was not, and the last round gives no explicit finding for it. The record needs a line that names be5ab8b.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 7a6faf8a34dbf191547d90ba167a1b79276e3f88 on main (#39), 9 commits.

The branch adds the pi-genie-bridge extension. It offers four Genie Code CLI isolation levels (proxy, assisted, augmented, agent) as Pi models, with a Pi package, an Ultimate wrapper, a README and fast tests. The task notes record 51 fast tests passing, live checks on Genie 0.6.0 for criteria 15 to 20, and user decisions on cards 136, 138 and 141. The recorded review covers 97b271e..a52db6f with no open P0 to P2 finding. The bridge is Mac-only and its live checks used Genie 0.6.0 only.
<!-- SECTION:FINAL_SUMMARY:END -->
