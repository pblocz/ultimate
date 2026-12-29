---
id: ULT-207
title: Upgrade the Pi packages to 1.11.0, a version more than seven days old
status: To refine
assignee: []
created_date: '2026-12-29T09:00:03Z'
labels:
  - dependencies
  - pi
dependencies: []
type: chore
ordinal: 256000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Created by the automation "Pi release check" on 2026-12-29T09:00Z, from the rule in `docs/pi-upstream.md`: use the newest release of the Pi packages that was published more than seven days ago.

Registry check on 2026-12-29T09:00Z from npm:

| Package | Pinned | Newest usable (published) | Newest (published) |
| --- | --- | --- | --- |
| `@earendil-works/chord` | 1.10.0 | 1.11.0 (2026-12-21) | 1.12.0 (2026-12-25) |
| `@earendil-works/pi-ai` | 1.10.0 | 1.11.0 (2026-12-21) | 1.12.0 (2026-12-25) |
| `@earendil-works/pi-codemode` | 1.10.0 | 1.11.0 (2026-12-21) | 1.12.0 (2026-12-25) |
| `@earendil-works/pi-coding-agent` | 1.10.0 | 1.11.0 (2026-12-21) | 1.12.0 (2026-12-25) |
| `@earendil-works/pi-durable` | 1.10.0 | 1.11.0 (2026-12-21) | 1.12.0 (2026-12-25) |
| `@earendil-works/pi-mcp` | 1.10.0 | 1.11.0 (2026-12-21) | 1.12.0 (2026-12-25) |
| `@earendil-works/pi-schema` | 1.10.0 | 1.11.0 (2026-12-21) | 1.12.0 (2026-12-25) |

The task must compare the upstream changes between the pinned version and `1.11.0` with our patches (`patches/`, `pnpm-workspace.yaml`): see how upstream made each change and whether our patches still apply, need a rewrite, or are now upstream, and which new patches our installations need. It must then update all installations to `1.11.0`, recheck each `Pi upstream:` marker (`rg "Pi upstream:"`), and keep the checks (`pnpm check`, `pnpm test`, `scripts/pi-upstream.ts`) and the storage check in `docs/pi-upstream.md` current. The upstream repository is `github.com/earendil-works/pi`.

Earlier upgrade: ULT-148 "Upgrade Pi Durable to 1.9.0, a version more than seven days old".
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->
