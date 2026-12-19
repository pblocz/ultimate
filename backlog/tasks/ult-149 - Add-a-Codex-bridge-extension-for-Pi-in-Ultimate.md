---
id: ULT-149
title: Add a Codex bridge extension for Pi in Ultimate
status: Done
assignee: []
created_date: '2026-12-17T12:29:16Z'
updated_date: '2026-12-19T17:20:11Z'
labels: []
dependencies: []
ordinal: 182000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Pablo asks for a Codex bridge in Ultimate, like `pi-claude-bridge`. It would use the pnpm patch process of the bridge to remove the hardcoded login check.

Problem: the Claude bridge runs Pi's tools as MCP tools in Claude Code. The managed `MCP_TOOL_TIMEOUT` of 420 s ends any call that runs longer. `@vanillagreen/pi-codex-bridge` 1.1.0 (MIT) gives Pi's tools to `codex app-server` as dynamic tools, and Pi runs them. It refuses to start when `<CODEX_HOME>/auth.json` is missing (`hasCodexLogin` in `auth-presence.ts`). Pablo's Codex signs in through the `Databricks` provider in `~/.codex/config.toml`, so that file does not exist.

Test result (2026-12-17, conversation #1400): in a scratch Codex home with a copy of `config.toml`, and a copy of the bridge where `hasCodexLogin()` returns `true`, run with `pi -e` (Pi CLI 1.5.2, not Ultimate's Pi 1.7.0):
- Model discovery listed 14 `pi-codex` models.
- Two parallel `bash` calls ran; the Codex rollout shows both in namespace `pi`.
- A `bash` call of 450 s ran 7m37s and returned its output, with no timeout.

Not tested: the bridge inside Ultimate (it needs a wrapper like `data/shared/extensions/pi-claude-bridge/server.ts`), concurrent turns, resume, abort, and the effect of Isaac rewriting `~/.codex/config.toml`.

Findings are in the vault page `tools/mac-setup/docs/pi.md`, section "Tool call time limit and Codex".
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Without `<CODEX_HOME>/auth.json`, a request to the patched bridge starts. Check: a fast test with a Codex home that has no `auth.json` and a fake Codex client: `streamSimple` sends `thread/start` and does not fail with `codex-login-missing`. It fails before the patch.
- [ ] #2 A request in one conversation does not stop the waiting Codex turn of another conversation. Check: a fast test with a fake Codex client: conversation A stops at a tool call, then conversation B (another `sessionId`) sends a request. A's turn gets no `turn/interrupt` and no lost-result answer, and A's next request answers the tool call on the same thread with no new `thread/start`. It fails before the patch.
- [ ] #3 A new request of the same conversation still stops a waiting turn that it does not continue. Check: a fast regression test with the same fake client and one `sessionId`: the waiting turn gets `turn/interrupt`. It passes before and after the patch.
- [ ] #4 Codex threads use the Codex home as their folder. Check: a fast test with a fake Codex client: `thread/start` and `thread/resume` carry `cwd` equal to the Codex home. It fails before the patch.
- [ ] #5 The provider stays registered after a reload of the extension. Check: a fast test with a fake host, a `PATH` with no `codex` and a temporary `CODEX_HOME`: it loads the wrapper twice and closes the first facet, and `pi-codex` stays registered. After the second facet closes, it is unregistered.
- [ ] #6 A failed model discovery shows the bridge's message as a notice. Check: a fast test with a fake host, a `PATH` with no `codex` and a temporary `CODEX_HOME` with no `auth.json`: the load calls `host.notice` with the bridge's discovery message, not `codex-login-missing`.
- [ ] #7 `local.sh` installs the extension's packages with the patch. Check: `./local.sh --data-dir <scratch> --no-start` prints the install step of `pi-codex-bridge`, and the installed copy under `<scratch>/.ultimate/extensions/pi-codex-bridge/node_modules/@vanillagreen/pi-codex-bridge/src/auth-presence.ts` has `hasCodexLogin` returning `true`.
- [ ] #8 On a scratch instance on the Mac, the model list shows the `pi-codex` models. Check: start `./local.sh --data-dir <scratch> --port <n>`; the model picker lists `pi-codex` models such as `system.ai.gpt-6-luna`.
- [ ] #9 On that instance, a tool call of more than 420 s returns its result. Check: a conversation on a `pi-codex` model runs `bash` with `sleep 450; echo finished-after-450s`; the tool card shows `finished-after-450s` after more than 420 s, with no timeout.
- [ ] #10 On that instance, two parallel tool calls in one turn both return. Check: one turn calls `bash` twice in parallel; both tool cards show their output, and the Codex session file shows two `function_call` entries in namespace `pi`.
- [ ] #11 On that instance, two conversations at the same time keep one Codex thread each. Check: two conversations on a `pi-codex` model each run a `bash` call of 60 s at the same time, then send one more message. Of the session files that this check makes in `~/.codex/sessions`, there is one for each conversation, and none contains `Conversation so far, replayed from Pi`.
- [ ] #12 On that instance, Codex threads start in the Codex home. Check: in the session files of criterion 11, `session_meta.payload.cwd` is `~/.codex`, and no file contains text from `src/AGENTS.md`.
- [ ] #13 The README explains the setup, the three patch changes with their reasons, the supported Codex versions, and the limits: Mac only, a new thread with the history as text after a reload or a restart, and waiting turns that stay until a reload. Check: read `data/shared/extensions/pi-codex-bridge/README.md`; it has each of these.
- [ ] #14 `docs/skills-and-extensions.md` says that in the container the startup scripts install a user extension's dependencies, that `local.sh` installs them on a local run, and that `pi-codex-bridge` works only on a local run. Check: read the "Where to put an extension" section; it has these three statements.
- [ ] #15 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

The Claude bridge gives Pi's tools to Claude Code as MCP tools. The managed `MCP_TOOL_TIMEOUT` of 420 s ends each tool call that runs longer, `workspace submit` included. Ultimate has no provider that lets a Pi tool call run longer than 420 s.

**Why:** Pablo asks for a Codex bridge in Ultimate, like `pi-claude-bridge`, with a pnpm patch that removes the hardcoded login check. `@vanillagreen/pi-codex-bridge` 1.1.0 gives Pi's tools to `codex app-server` as dynamic tools, and Pi runs them. Success: a conversation on a `pi-codex` model runs a tool call of more than 420 s and gets its result, as the #1400 test did with the Pi CLI.

### Outcome

On the Mac, Ultimate lists the `pi-codex` models and runs conversations on them, with Codex signed in through the `Databricks` provider in `~/.codex/config.toml`, and parallel conversations keep their own Codex threads.

### Approach

A new user extension, `pi-codex-bridge`, goes next to `pi-claude-bridge` and copies its parts: `package.json`, a `pnpm-workspace.yaml` that leaves out the peer dependencies and applies the patch, `patches/`, `server.ts`, `README.md`, and an install step in `local.sh`.

- `server.ts` gives the bridge the part of Pi's extension API that it uses. It emits `session_start` once after the load, so the bridge's notices reach `host.notice`, and `session_shutdown` when the facet closes. A reload keeps the provider registered, as the Claude wrapper does.
- The patch of 1.1.0 changes the bridge's `src/`, and the wrapper and the fast tests load that patched `src/`. It makes three changes:
  1. `hasCodexLogin` returns `true`, so the bridge starts without `<CODEX_HOME>/auth.json`.
  2. A new request stops only the waiting Codex turns of the same `sessionId`. Pi Durable sets one `sessionId` for each conversation. Today the bridge stops the waiting turns of every conversation.
  3. Codex threads use the Codex home as their folder. Codex then adds no `AGENTS.md` from the Ultimate process folder (`src/`).
- The Codex home is `~/.codex`, the bridge's default.

How a second conversation affects a waiting turn, before and after the patch:

```mermaid
sequenceDiagram
  participant A as Conversation A
  participant B as Conversation B
  participant Br as Bridge
  participant C as codex app-server
  A->>Br: request (sessionId A)
  Br->>C: turn on thread A
  C-->>Br: tool call (bash)
  Br-->>A: stop: toolUse, Pi runs bash
  B->>Br: request (sessionId B)
  Note over Br,C: before: interrupt thread A's turn<br/>after: thread A's turn waits
  A->>Br: request with the bash result
  Note over Br,C: before: new thread, history as text<br/>after: answer the tool call on thread A
```

**Post-landing check:** after the landing, the user or @ultimate runs `./local.sh --no-start`, or `pnpm install --frozen-lockfile` in `data/shared/extensions/pi-codex-bridge/` of the shared checkout. Expected result: the load error of `pi-codex-bridge` goes away, and the model list of the running host shows the `pi-codex` models.

### Scope

**Size:** one branch, in the parent repository `ulti-agent`, not in `src/`.

**Non-goals:**
- Do not support the container. It has no Codex CLI and no Isaac login. If the extension loads there, the bridge's notice shows and Ultimate offers no `pi-codex` model.
- Do not pin a Codex CLI version. The bridge accepts only 0.163.0 and 0.166.0. With another version, each request fails with `codex-version-unsupported`.
- Do not change the fixed context window of 128,000 tokens that the bridge reports for each model.
- Do not keep a Codex turn alive across a reload of the extension or a server restart. After one, the next request starts a new Codex thread with the history as text, as the bridge does today.
- Do not stop a waiting Codex turn that its conversation never continues. It stays until a reload. With 16 such turns, a new thread fails with `codex-thread-table-full` until a reload.
- Do not remove the skills list that Codex adds from `~/.codex/skills`.
- Do not install the packages on the main instance from the branch. The post-landing check does it.
- Do not change the Claude bridge.

**Files** (repository `ulti-agent`):
- `data/shared/extensions/pi-codex-bridge/`: the new extension, its patch, its tests and its README.
- `local.sh`: the install step of the new extension.
- `docs/skills-and-extensions.md`: the sentence about who installs the dependencies of a user extension.

### Decisions

1. The patch removes the login check and limits the stop of waiting Codex turns to the same conversation (`sessionId`). [user]
2. Codex threads use a folder with no `AGENTS.md`: the Codex home. [user]
3. The live checks on a scratch instance are acceptance criteria, as an exception for this task to the parent `AGENTS.md` rule "Verify the result without live data or credentials". [user]
4. The main instance gets the packages in a post-landing step by the user or @ultimate. Rejected: a wrapper that shows a notice and loads nothing without its packages. [user]
5. `docs/skills-and-extensions.md` gets the new sentence about who installs a user extension's dependencies, with one criterion. [user]

### Choices I made

- The Codex home is `~/.codex`: it holds the `config.toml` that Isaac keeps current. A separate home needs a new copy after each Isaac rewrite.
- The bridge runs `codex` from `PATH`. The extension adds no Codex package: the Codex that Isaac and Homebrew keep is the one that signs in.
- The wrapper waits for the bridge's model discovery at the load, so a conversation that resumes on a `pi-codex` model finds its model. On this Mac, `pi -e <patched bundle> --list-models pi-codex` took 2.4 s in all. The bridge's deadline is 15 s.
- The fast tests use the extension's own `vitest`, as `opencode-go-usage` does, with the Pi packages of the clone. They run with `pnpm test` in the extension folder, because the lander runs only the checks of `src/`.
- No container startup script in `data/shared/startup/`: the container is a non-goal.

### Criteria notes

Criteria 1 to 6 run with `pnpm test` in `data/shared/extensions/pi-codex-bridge/`. "Before the patch" means the same tests on the bridge installed without its `patchedDependencies` entry.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #10544: the user approved the normal path with both patches (2026-12-17). Scope: a new extension data/shared/extensions/pi-codex-bridge/ in the parent repository (ulti-agent), next to pi-claude-bridge, with @vanillagreen/pi-codex-bridge@1.1.0 and one pnpm patch that (a) makes hasCodexLogin return true and (b) limits the stop of other waiting Codex turns in #plan (bridge.ts) to the same options.sessionId, which Pi Durable sets per conversation (generation.js). Proposed by the agent and not corrected: Codex home ~/.codex (the config.toml that Isaac keeps current), install through local.sh like the Claude bridge, no container support (no Codex CLI and no Isaac login there), proof by fast tests of the wrapper plus one live run on a scratch instance. Source: bridge.ts #plan abandons each other thread with activeTurnId set and streaming false.

Refinement in progress, #10544: the user chose that Codex threads use a folder with no AGENTS.md: the patch sets the bridge's thread folder (BridgeOptions.cwd, default process.cwd()) to the Codex home. Reason: Codex adds the AGENTS.md files of the thread folder; local.sh starts Ultimate in src/, so each pi-codex conversation would get src/AGENTS.md in any project. Source: the #1400 rollout in /tmp/codexhome-test shows Codex's own developer messages (skills list from <CODEX_HOME>/skills, multi-agent role) and "agents_md": {} for a folder without AGENTS.md. Agent's choice, not asked: keep ~/.codex as the Codex home; the Isaac skills list adds text but runs nothing, and a separate home needs a fresh copy of config.toml after each Isaac rewrite.

Refinement in progress, #10544: the user chose live checks as acceptance criteria, as an exception for this task to the parent AGENTS.md rule "Verify the result without live data or credentials". The branch runs the live checks before the submit on a scratch Ultimate instance on the Mac (local.sh --data-dir <scratch> --port <n>) with the user's Codex login: pi-codex models listed, a 450 s bash call returns, two parallel tool calls return, two concurrent conversations keep one Codex thread each. Fast tests with a fake Codex client stay for the wrapper and the three patch changes. Reason: no fast test proves the bridge inside Ultimate on Pi 1.7.0; the #1400 test used the Pi CLI 1.5.2.

Refinement in progress, #10544: refinement-review findings settled as draft fixes (agent, minor): E1 criterion 11 checks only the session files made during the check, and the replay text anywhere in them; E2 the live check also reads session_meta.payload.cwd = ~/.codex and no src/AGENTS.md text; E3 criterion 7 checks the patched line in the installed copy; E4 criteria 1-6 name the command (pnpm test in the extension folder) and the "before" run (same tests without patchedDependencies); E5 the wrapper tests use a PATH with no codex and a temporary CODEX_HOME with no auth.json; G2 the patch changes src/ and the wrapper and the tests load the patched src/ (not the bundle); G3 a waiting turn that its conversation never continues stays until a reload (MAX_THREADS 16, then codex-thread-table-full): accepted, written in the README limits; D2 the README also lists the limits (Mac only, replay after a reload or restart, G3); G4 discovery wait at load measured on this Mac: `pi -e <patched bundle> --list-models pi-codex` took 2.4 s in all (two runs), the bridge deadline is 15 s; kept as a choice with this number; T1 and T2 removed the internal API method list and the global-key mechanism from the Approach. Open for the user: G1 who installs the packages on the main instance after landing; D1 docs/skills-and-extensions.md:37 says startup scripts install a user extension's dependencies.

Refinement in progress, #10544: G1 settled by the user: a post-landing step in the plan. After the landing, the user or @ultimate runs `./local.sh --no-start` (or `pnpm install --frozen-lockfile` in data/shared/extensions/pi-codex-bridge/ of the shared checkout), then checks that the running host's model list shows the pi-codex models. Until then the host shows a load error for the extension. Rejected: a wrapper that shows a notice and loads nothing without its packages (extra code; the install stays manual anyway).

Refinement in progress, #10544: D1 settled by the user: docs/skills-and-extensions.md (parent repository) goes in the Files list with one criterion. The implementation changes the "User" line of "Where to put an extension": in the container the startup scripts in data/shared/startup/ install a user extension's dependencies, on a local run local.sh installs them, and pi-codex-bridge works only on a local run. Rejected: leave the document as it is (the line would be false for pi-codex-bridge).

Approved by the user on 2026-12-17 in #10544 (card message 87, option "Approve").
Rejected: only the login patch, with the interruption of parallel conversations as a README limit: parallel conversations would lose their Codex thread and replay the history as text.
Rejected: the Ultimate process folder (src/) as the Codex thread folder: each pi-codex conversation would get src/AGENTS.md from Codex.
Rejected: live checks only as a post-landing check: no fast test proves the bridge inside Ultimate on Pi 1.7.0.
Rejected: a wrapper that shows a notice and loads nothing without its packages.
Rejected: leave docs/skills-and-extensions.md as it is.

Refinement review (refinement-review subagent, 13 findings):
- E1 fixed (criterion 11): counts only the session files the check makes; looks for the replay text anywhere in them.
- E2 fixed (criterion 12, new): a live check reads session_meta.payload.cwd and the absence of src/AGENTS.md text.
- E3 fixed (criterion 7): reads the patched line in the installed copy.
- E4 fixed (Criteria notes in the plan): names the command and the "before the patch" run.
- E5 fixed (criteria 5, 6): PATH with no codex and a temporary CODEX_HOME.
- G2 fixed (Approach): the patch changes src/; wrapper and tests load the same code.
- G3 accepted (Non-goals, criterion 13): a never-continued waiting turn stays until a reload; README limit.
- G4 no change (Choices I made): discovery wait measured at 2.4 s on this Mac; deadline 15 s.
- D2 fixed (criterion 13): README lists the limits.
- G1 user decision (Decision 4, Post-landing check).
- D1 user decision (Decision 5, criterion 14).
- T1, T2 fixed: internal details removed from the Approach.
Documentation check: no other missing document. Relationships: no dependencies, no dependents, no fitting milestone.

Branch #11160 stopped before work started: its checkout was of the `src` repository, and the task changes files in the parent repository `ulti-agent`. The user chose to start the work themselves. Status set back to To implement.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Closed by the user's decision on 19 December 2026. The pi-codex-bridge extension landed in the parent repository on 17 December 2026: commits 145822df to dad8f994, merged as 311b3781 on main. The extension is disabled in the user settings by the user's decision recorded as finding 26 in ULT-151. The 15 acceptance criteria stay unchecked in this record.
<!-- SECTION:FINAL_SUMMARY:END -->
