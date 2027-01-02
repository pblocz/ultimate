---
id: ULT-219
title: Upgrade the Pi packages to 1.12.0, a version more than seven days old
status: To refine
assignee: []
created_date: '2027-01-02T09:00:04Z'
updated_date: '2027-01-02T09:04:56Z'
labels:
  - dependencies
  - pi
dependencies: []
type: chore
ordinal: 272000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Created by the automation "Pi release check" on 2027-01-02T09:00Z, from the rule in `docs/pi-upstream.md`: use the newest release of the Pi packages that was published more than seven days ago.

Registry check on 2027-01-02T09:00Z from npm:

| Package | Pinned | Newest usable (published) | Newest (published) |
| --- | --- | --- | --- |
| `@earendil-works/chord` | 1.11.0 | 1.12.0 (2026-12-25) | 1.12.0 (2026-12-25) |
| `@earendil-works/pi-ai` | 1.11.0 | 1.12.0 (2026-12-25) | 1.12.0 (2026-12-25) |
| `@earendil-works/pi-codemode` | 1.11.0 | 1.12.0 (2026-12-25) | 1.12.0 (2026-12-25) |
| `@earendil-works/pi-coding-agent` | 1.11.0 | 1.12.0 (2026-12-25) | 1.12.0 (2026-12-25) |
| `@earendil-works/pi-durable` | 1.11.0 | 1.12.0 (2026-12-25) | 1.12.0 (2026-12-25) |
| `@earendil-works/pi-mcp` | 1.11.0 | 1.12.0 (2026-12-25) | 1.12.0 (2026-12-25) |
| `@earendil-works/pi-schema` | 1.11.0 | 1.12.0 (2026-12-25) | 1.12.0 (2026-12-25) |

The task must compare the upstream changes between the pinned version and `1.12.0` with our patches (`patches/`, `pnpm-workspace.yaml`): see how upstream made each change and whether our patches still apply, need a rewrite, or are now upstream, and which new patches our installations need. It must then update all installations to `1.12.0`, recheck each `Pi upstream:` marker (`rg "Pi upstream:"`), and keep the checks (`pnpm check`, `pnpm test`, `scripts/pi-upstream.ts`) and the storage check in `docs/pi-upstream.md` current. The upstream repository is `github.com/earendil-works/pi`.

Earlier upgrade: ULT-148 "Upgrade Pi Durable to 1.9.0, a version more than seven days old".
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
Refinement in progress, #414664: Checked the registry and the upstream `v1.11.0..v1.12.0` changes for the seven Pi packages. The registry reports 1.12.0 as the newest release, published 2026-12-25. Draft findings (agent choices, not user decisions): chord's `sanitizeOutput` still strips numeric SGR colours and its patch applies clean, so the chord patch stays and is renamed to 1.12.0; Ultimate imports none of chord's removed app or workers entry points. Pi Durable 1.12.0 ships the compaction summary fix and removes `SummaryRequest.maxTokens`, so the compaction patch hunk and marker are dropped, `test/compaction-summary.test.ts` is updated to assert no `maxTokens`, and `docs/pi-upstream.md` loses that coupling. Pi Durable 1.12.0 changed `dist/env/node.js` for the timeout fix, so the `NodeExecutionEnv` spawn hunk is regenerated onto the new code; the other hunks apply. Pi Durable 1.12.0 adds `ToolExecutionApi.caller`; codemode's nested API must set `caller: 'tools'` so nested calls do not inherit the model caller. Pi Durable's timeout error can now include the shell's exit code and run time, which no longer matches `extensions/coding-tools/server.ts`'s default-timeout matcher, so the tripwire message would be lost without a fix. `dist/storage` is identical between 1.11.0 and 1.12.0, and the stored versions and SQLite schema version 3 do not change, so the latest storage check stays and the comparison goes in the task notes.
<!-- SECTION:NOTES:END -->
