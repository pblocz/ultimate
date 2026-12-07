---
id: ULT-62
title: Track the dependencies the project builds on
status: To refine
assignee: []
created_date: '2026-12-07T02:59:46Z'
labels:
  - extension
  - tools
dependencies: []
ordinal: 73000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "Create some kind of extension or subsystem to track dependencies. Like Pi Durable and others. The idea is that we can track multiple dependencies and then maybe create a backlog task or something else."

What exists: `patches/` holds `@earendil-works__chord@1.6.0`, `@earendil-works__pi-claude-code@0.1.0` and `@earendil-works__pi-durable@1.6.0`. `scripts/pi-upstream.ts`, part of `pnpm check`, checks the `Pi upstream:` markers in `docs/pi-upstream.md` against the installed packages `chord`, `pi-ai`, `pi-codemode`, `pi-coding-agent`, `pi-durable`, `pi-mcp` and `pi-schema`. `pnpm-lock.yaml` pins the rest.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->
