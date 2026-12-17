---
id: ULT-149
title: Add a Codex bridge extension for Pi in Ultimate
status: To refine
assignee: []
created_date: '2026-12-17T12:29:16Z'
updated_date: '2026-12-17T14:45:41Z'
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

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #10544: the user approved the normal path with both patches (2026-12-17). Scope: a new extension data/shared/extensions/pi-codex-bridge/ in the parent repository (ulti-agent), next to pi-claude-bridge, with @vanillagreen/pi-codex-bridge@1.1.0 and one pnpm patch that (a) makes hasCodexLogin return true and (b) limits the stop of other waiting Codex turns in #plan (bridge.ts) to the same options.sessionId, which Pi Durable sets per conversation (generation.js). Proposed by the agent and not corrected: Codex home ~/.codex (the config.toml that Isaac keeps current), install through local.sh like the Claude bridge, no container support (no Codex CLI and no Isaac login there), proof by fast tests of the wrapper plus one live run on a scratch instance. Source: bridge.ts #plan abandons each other thread with activeTurnId set and streaming false.

Refinement in progress, #10544: the user chose that Codex threads use a folder with no AGENTS.md: the patch sets the bridge's thread folder (BridgeOptions.cwd, default process.cwd()) to the Codex home. Reason: Codex adds the AGENTS.md files of the thread folder; local.sh starts Ultimate in src/, so each pi-codex conversation would get src/AGENTS.md in any project. Source: the #1400 rollout in /tmp/codexhome-test shows Codex's own developer messages (skills list from <CODEX_HOME>/skills, multi-agent role) and "agents_md": {} for a folder without AGENTS.md. Agent's choice, not asked: keep ~/.codex as the Codex home; the Isaac skills list adds text but runs nothing, and a separate home needs a fresh copy of config.toml after each Isaac rewrite.

Refinement in progress, #10544: the user chose live checks as acceptance criteria, as an exception for this task to the parent AGENTS.md rule "Verify the result without live data or credentials". The branch runs the live checks before the submit on a scratch Ultimate instance on the Mac (local.sh --data-dir <scratch> --port <n>) with the user's Codex login: pi-codex models listed, a 450 s bash call returns, two parallel tool calls return, two concurrent conversations keep one Codex thread each. Fast tests with a fake Codex client stay for the wrapper and the three patch changes. Reason: no fast test proves the bridge inside Ultimate on Pi 1.7.0; the #1400 test used the Pi CLI 1.5.2.

Refinement in progress, #10544: refinement-review findings settled as draft fixes (agent, minor): E1 criterion 11 checks only the session files made during the check, and the replay text anywhere in them; E2 the live check also reads session_meta.payload.cwd = ~/.codex and no src/AGENTS.md text; E3 criterion 7 checks the patched line in the installed copy; E4 criteria 1-6 name the command (pnpm test in the extension folder) and the "before" run (same tests without patchedDependencies); E5 the wrapper tests use a PATH with no codex and a temporary CODEX_HOME with no auth.json; G2 the patch changes src/ and the wrapper and the tests load the patched src/ (not the bundle); G3 a waiting turn that its conversation never continues stays until a reload (MAX_THREADS 16, then codex-thread-table-full): accepted, written in the README limits; D2 the README also lists the limits (Mac only, replay after a reload or restart, G3); G4 discovery wait at load measured on this Mac: `pi -e <patched bundle> --list-models pi-codex` took 2.4 s in all (two runs), the bridge deadline is 15 s; kept as a choice with this number; T1 and T2 removed the internal API method list and the global-key mechanism from the Approach. Open for the user: G1 who installs the packages on the main instance after landing; D1 docs/skills-and-extensions.md:37 says startup scripts install a user extension's dependencies.

Refinement in progress, #10544: G1 settled by the user: a post-landing step in the plan. After the landing, the user or @ultimate runs `./local.sh --no-start` (or `pnpm install --frozen-lockfile` in data/shared/extensions/pi-codex-bridge/ of the shared checkout), then checks that the running host's model list shows the pi-codex models. Until then the host shows a load error for the extension. Rejected: a wrapper that shows a notice and loads nothing without its packages (extra code; the install stays manual anyway).

Refinement in progress, #10544: D1 settled by the user: docs/skills-and-extensions.md (parent repository) goes in the Files list with one criterion. The implementation changes the "User" line of "Where to put an extension": in the container the startup scripts in data/shared/startup/ install a user extension's dependencies, on a local run local.sh installs them, and pi-codex-bridge works only on a local run. Rejected: leave the document as it is (the line would be false for pi-codex-bridge).
<!-- SECTION:NOTES:END -->
