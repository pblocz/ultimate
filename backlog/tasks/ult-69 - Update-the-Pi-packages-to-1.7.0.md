---
id: ULT-69
title: Update the Pi packages to 1.7.0
status: To refine
assignee: []
created_date: '2026-12-08T02:54:57Z'
labels:
  - dependencies
  - build
dependencies: []
priority: medium
type: chore
ordinal: 82000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "this run is to find out what changes are in version 1.6.5 of Pi, versions 1.7.0 of Pi durable. Identify how upstream has added those which patches it needed to apply or remove. and create a task to update to 1.7.0."

What exists: `package.json` pins `@earendil-works/chord`, `pi-ai`, `pi-codemode`, `pi-coding-agent`, `pi-durable`, `pi-mcp` and `pi-schema` at 1.6.0; `extensions/claude-code/package.json` pins `pi-ai` and `pi-coding-agent` at 1.6.0 and `pi-claude-code` at the commit `70abb65186592ca788b29b3db22c3160d629c41f`. `pnpm-workspace.yaml` registers `patches/@earendil-works__chord@1.6.0.patch` and `patches/@earendil-works__pi-durable@1.6.0.patch`, and 35 `Pi upstream:` markers (in 28 files) name the 1.6.0 packages that `scripts/pi-upstream.ts` checks against the installed versions.

There is no release named 1.6.5. The installed 1.6.0 is from 2026-11-20; upstream then published 1.6.1 on 2026-11-25 and 1.7.0 on 2026-11-27, so the update to 1.7.0 carries both releases. 1.8.0 (2026-12-03) is out of scope.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->
