---
id: ULT-149
title: Add a Codex bridge extension for Pi in Ultimate
status: To refine
assignee: []
created_date: '2026-12-17T12:29:16Z'
updated_date: '2026-12-17T12:43:25Z'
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
<!-- SECTION:NOTES:END -->
