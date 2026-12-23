---
id: ULT-191
title: Environment variables for tool commands
status: To refine
assignee: []
created_date: '2026-12-23T02:59:40Z'
updated_date: '2026-12-23T11:54:25Z'
labels:
  - tools
milestone: m-4
dependencies: []
type: feature
ordinal: 228000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
A proposal in the parent repository at `data/agents/assist/workspace/docs/env-variables-for-tools.md` (the assist agent workspace's `/workspace/docs/env-variables-for-tools.md`).

Skills and tools hard-code absolute paths and values, such as the Obsidian skill naming `/root/.nanobot/workspace/knowledge-vault`. Ultimate's bash and process tools run each command with the server process environment, and there is no place to define a value once for every command.

The proposal describes an environment layer that loads `~/.ultimate/env` and `<project>/.ultimate/env`, adds `PATH_PREPEND` and `PATH_APPEND`, resolves `${SECRET_NAME}` from the Secrets panel, and uses the project trust decision for scope. It also describes a local workspace-extension stopgap.

The user's words: "Create a task to refine the approach. It should be considered an idea for now".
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
Refinement in progress, #354460: The user chose the paths `~/.ultimate/env` and `<project>/.ultimate/env` (decision 1a, "Keep `.ultimate/env`"). The user also requires the file to be compatible with a normal `.env` file, so the mechanism can extend later to a project root `.env`; it cannot be its own format. Read the Hermes and Nanobot sources at current `main`: Hermes's session export persistence, secret stripping/passthrough allowlist, and skill declarations stay out of this task, as do Nanobot's shell env allowlist and config-file env substitution.

Refinement in progress, #354460: The user clarified that compatibility with a normal `.env` file is about the file format (syntax), not the parsing semantics. The env files use normal `.env` syntax such as comments, blank lines, `export` and quoted values; `${NAME}` keeps the proposal's meaning as a Secrets panel reference, with no dotenv variable interpolation. The paths stay `~/.ultimate/env` and `<project>/.ultimate/env`.

Refinement in progress, #354460: The user confirmed the updated scope: `~/.ultimate/env` and a trusted project's `<project>/.ultimate/env` in normal `.env` syntax, project over user, PATH keys, `${SECRET_NAME}` from the Secrets panel, trust gating, applied to bash and process commands, with docs and fast tests; skill declarations, the stopgap, the allowlist, Settings UI and a project root `.env` stay out. The user then asked what `PATH_PREPEND` and `PATH_APPEND` are, so that scope point is still open. The user also raised the idea that `${NAME}` could use normal dotenv interpolation first and fall back to the Secrets panel; not settled yet.

Refinement in progress, #354460: The user kept both `PATH_PREPEND` and `PATH_APPEND`. The user asked for a blocklist of system variables that env files must not hard-replace; the exact list and error behavior are open. The user's `${NAME}` interpolation idea remains open too.

Refinement in progress, #354460: The user chose the blocklist "basics and tool internals": `PATH` (only through `PATH_PREPEND`/`PATH_APPEND`), `HOME`, `SHELL`, `USER`, `LOGNAME`, `PWD`, `OLDPWD`, `SHLVL`, `IFS`, `ULTIMATE_*`, `GIT_CONFIG_COUNT`, `GIT_CONFIG_KEY_*` and `GIT_CONFIG_VALUE_*`. The user then rejected failing the command for a blocked name. The user wants the variables sanitized and a warning shown, similar to Nanobot. The exact sanitization scope is open: drop only the env-file assignment, or strip the names from the command environment too.

Refinement in progress, #354460: The user chose the sanitizing behavior for the blocklist: an env-file assignment for a blocked name is dropped, the command runs with the inherited server value (`PATH` composed by `PATH_PREPEND`/`PATH_APPEND`), and a warning names the file, line and name. Blocked names are not stripped from the inherited server environment. The `${NAME}` interpolation and Secrets panel fallback idea is still open.

Refinement in progress, #354460: The user chose the combined `${NAME}` rule: resolve from an earlier line in the env file, then the server environment, then the Secrets panel. Normal dotenv interpolation now applies, and the Secrets panel is the fallback for names those do not define.

Refinement in progress, #354460: Correction: automations are in scope, not out. The user expects an automation script to get the same environment as a CLI command. The user selected server config env reads, `workspaces` commands and server-side Git commands, and wants one unified environment layer for all extensions and code instead of each place reading `process.env` or spawning directly. The user asked to check Hermes as the baseline and raised startup injection into the server environment with a restart on change. The loading model is open. This replaces the earlier note that other command runners stay out.

Refinement in progress, #354460: The user chose the loading model: inject the merged env files into the server process environment at startup, and re-read the files live so new reads and commands get updated values without a restart. Values already read and cached need a restart; the user wants a status-line warning with a restart action like the core-changed indicator, while bash and other commands see new values quickly. The env layer covers all extensions and code through the server environment, including automations.

Refinement in progress, #354460: The user agreed ULT-191 should be an epic but asked for a finer split of two to four children, with a working MVP first. Proposed cut: child 1, "Env files applied at server start" (dotenv loader with interpolation, Secrets panel fallback, PATH keys, blocklist, trust gating, startup injection, docs and fast tests); child 2, "Live reload env files" (watch files, secrets and trust; re-read into the server environment; keep the last good environment on a bad edit); child 3, "Restart warning in the status line" (warning with restart action after a reload changed values since boot). An alternative adds a separate child for `${NAME}` interpolation and Secrets panel references. The user's choice is open.
<!-- SECTION:NOTES:END -->
