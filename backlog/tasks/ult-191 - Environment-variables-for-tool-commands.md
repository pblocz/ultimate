---
id: ULT-191
title: Environment variables for tool commands
status: In progress
assignee: []
created_date: '2026-12-23T02:59:40Z'
updated_date: '2026-12-23T12:01:44Z'
labels:
  - tools
milestone: m-4
dependencies: []
type: epic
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

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
### Problem

Skills, extensions and automations hard-code absolute paths and values, and commands, automations and extensions each read the server process environment separately. A user has no one place to define a value for all of them.

**Why:** "The really important part is that it needs to be compatible with a normal `.env` file, so it can't be its own thing." The user wants a `.env` file that is loaded into the environment, so anything that uses the environment sees its values. "If you have an automation that is running code or anything else that expects anything from the environment, we should try to load it." Success: one `~/.ultimate/env` and one trusted `<project>/.ultimate/env` define values for every extension, command and automation.

### Outcome

The server loads `~/.ultimate/env` and the trusted `<project>/.ultimate/env` into its process environment at startup and re-reads them live, so every extension, command and automation uses the same values without a restart; values already read before a change show a restart warning.

### Children

In order. Each child can land and work alone.

1. Env files applied at server start: `~/.ultimate/env` and a trusted `<project>/.ultimate/env` load into the server process environment at startup, in normal `.env` syntax with `${NAME}` interpolation and Secrets panel fallback, `PATH_PREPEND`/`PATH_APPEND`, the blocklist drop and warning, project over user, and trust gating; every extension and command sees the values; docs and fast tests.
2. Live reload env files: edits to the env files, referenced secrets or project trust re-read and update the server environment without a restart, and a bad edit keeps the last good environment with a warning. Waits on: child 1.
3. Restart warning in the status line: after a live reload changed values since boot, the status line shows a warning with a restart action, and a restart clears it. Waits on: child 2.

**Why this cut:** the work spans the core environment layer, live watching, and the status-line UI. Each child has a different concern and lands working alone. The user rejected a finer four-child cut that separated interpolation and Secrets panel references, because the startup env layer is one coherent piece.

### Non-goals

- Do not read a project root `.env` in this epic; the format keeps that extension possible later.
- Do not add variable declarations to skill frontmatter.
- Do not build the local workspace-extension stopgap.
- Do not strip the server environment down to a Nanobot-style allowlist.
- Do not persist shell exports between commands.
- Do not add a Settings UI or a `settings.json` key for the env files.

### Decisions

1. Paths: keep `~/.ultimate/env` and `<project>/.ultimate/env`, not a project root `.env`. [user]
2. Format: normal `.env` file syntax; compatibility is about the format, not normal parsing semantics; `${NAME}` resolves from an earlier line in the file, then the server environment, then the Secrets panel. [user]
3. PATH: keep both `PATH_PREPEND` and `PATH_APPEND`. [user]
4. Blocklist: `PATH` direct, `HOME`, `SHELL`, `USER`, `LOGNAME`, `PWD`, `OLDPWD`, `SHLVL`, `IFS`, `ULTIMATE_*`, `GIT_CONFIG_COUNT`, `GIT_CONFIG_KEY_*`, `GIT_CONFIG_VALUE_*`; a blocked env-file value is dropped and warned, and the command keeps the inherited server value. [user]
5. Loading model: inject at server startup into the server process environment, then re-read live; cached values need a restart, shown in the status line. [user]
6. Scope: all extensions, commands and automations, including server config env reads, `workspaces` commands, server-side Git and automation scripts. [user]
7. Split: three children as listed. [user]
<!-- SECTION:PLAN:END -->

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

Draft 1 (unapproved), #354460: Epic plan for ULT-191

### Problem

Skills, extensions and automations hard-code absolute paths and values, and commands, automations and extensions each read the server process environment separately. A user has no one place to define a value for all of them.

**Why:** "The really important part is that it needs to be compatible with a normal `.env` file, so it can't be its own thing." The user wants a `.env` file that is loaded into the environment, so anything that uses the environment sees its values. "If you have an automation that is running code or anything else that expects anything from the environment, we should try to load it." Success: one `~/.ultimate/env` and one trusted `<project>/.ultimate/env` define values for every extension, command and automation.

### Outcome

The server loads `~/.ultimate/env` and the trusted `<project>/.ultimate/env` into its process environment at startup and re-reads them live, so every extension, command and automation uses the same values without a restart; values already read before a change show a restart warning.

### Children

In order. Each child can land and work alone.

1. Env files applied at server start: `~/.ultimate/env` and a trusted `<project>/.ultimate/env` load into the server process environment at startup, in normal `.env` syntax with `${NAME}` interpolation and Secrets panel fallback, `PATH_PREPEND`/`PATH_APPEND`, the blocklist drop and warning, project over user, and trust gating; every extension and command sees the values; docs and fast tests.
2. Live reload env files: edits to the env files, referenced secrets or project trust re-read and update the server environment without a restart, and a bad edit keeps the last good environment with a warning. Waits on: child 1.
3. Restart warning in the status line: after a live reload changed values since boot, the status line shows a warning with a restart action, and a restart clears it. Waits on: child 2.

**Why this cut:** the work spans the core environment layer, live watching, and the status-line UI. Each child has a different concern and lands working alone. The user rejected a finer four-child cut that separated interpolation and Secrets panel references, because the startup env layer is one coherent piece.

### Non-goals

- Do not read a project root `.env` in this epic; the format keeps that extension possible later.
- Do not add variable declarations to skill frontmatter.
- Do not build the local workspace-extension stopgap.
- Do not strip the server environment down to a Nanobot-style allowlist.
- Do not persist shell exports between commands.
- Do not add a Settings UI or a `settings.json` key for the env files.

### Decisions

1. Paths: keep `~/.ultimate/env` and `<project>/.ultimate/env`, not a project root `.env`. [user]
2. Format: normal `.env` file syntax; compatibility is about the format, not normal parsing semantics; `${NAME}` resolves from an earlier line in the file, then the server environment, then the Secrets panel. [user]
3. PATH: keep both `PATH_PREPEND` and `PATH_APPEND`. [user]
4. Blocklist: `PATH` direct, `HOME`, `SHELL`, `USER`, `LOGNAME`, `PWD`, `OLDPWD`, `SHLVL`, `IFS`, `ULTIMATE_*`, `GIT_CONFIG_COUNT`, `GIT_CONFIG_KEY_*`, `GIT_CONFIG_VALUE_*`; a blocked env-file value is dropped and warned, and the command keeps the inherited server value. [user]
5. Loading model: inject at server startup into the server process environment, then re-read live; cached values need a restart, shown in the status line. [user]
6. Scope: all extensions, commands and automations, including server config env reads, `workspaces` commands, server-side Git and automation scripts. [user]
7. Split: three children as listed. [user]

Approved by the user on 2026-12-23 in #354460. Approved plan: Draft 1 (unapproved), #354460. Rejected: a finer four-child cut that separated interpolation and Secrets panel references from the startup env layer, because the startup env layer is one coherent piece. Children: ULT-191.1 Env files applied at server start; ULT-191.2 Live reload env files; ULT-191.3 Restart warning in the status line.
<!-- SECTION:NOTES:END -->
