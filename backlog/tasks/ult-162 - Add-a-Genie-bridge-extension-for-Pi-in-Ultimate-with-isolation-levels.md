---
id: ULT-162
title: Add a Genie bridge extension for Pi in Ultimate, with isolation levels
status: To refine
assignee: []
created_date: '2026-12-18T00:52:31Z'
updated_date: '2026-12-18T14:51:05Z'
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

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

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
<!-- SECTION:NOTES:END -->
