---
id: ULT-207
title: Upgrade the Pi packages to 1.11.0, a version more than seven days old
status: To refine
assignee: []
created_date: '2026-12-29T09:00:03Z'
updated_date: '2026-12-29T10:17:15Z'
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

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #389433: The user approved the scope (option 1a): same as ULT-172. Move all seven `@earendil-works` packages to 1.11.0, keep only our chord and pi-durable patches, keep our own codemode tool, add no original `main` branch patches, do not adopt the new 1.11.0 features, and keep the 1.10.0 storage check because no SQLite schema or stored task/document version changed.

Upstream check of `github.com/earendil-works/pi` tags `v1.10.0` (`23b38e60d`) to `v1.11.0` (`968e93846`, 3,329 commits): no patch files. The chord patch applies unchanged (`packages/chord/src/output.ts` unchanged). The pi-durable patch needs two rebases: `beforeInput` in `dist/harness/harness.js` must call `agentHooks(agent.extensions, "pi.generation")` because `agentHooks()` now takes the selected extensions instead of the agent, and the `endAnsweredRun` hunk in `dist/harness/generation.js` must move to 1.11.0's rewritten end path (`endAnsweredRun(runtime, run, context)`, with `onRunEnd`). All five patched behaviors remain absent from 1.11.0. No copied item became exported at the package root; the copied `http-dispatcher.ts`, `system-prompt.ts`, `event-bus.ts`, `formatTokens` and `_expandSkillCommand` are unchanged. `pi-ai/src/utils/retry.ts` adds `schema_enforcement_failed` to the retryable pattern; our quota wording and non-retryable rule do not change. `dist/storage` is unchanged and `pi.tool` stays 5, `pi.live` stays 4 and `pi.generation` stays 3.

Upstream Ultimate app check (`HazAT/ultimate` main, commit `c065874cd` on 2026-12-22, still current at 1.11.0): moved all seven packages to 1.11.0, rebased its patches (including the same `agentHooks()` change in pi-durable), updated markers and docs, added no storage check section, and made code changes only in its Claude Code extension (cache test for Opus 5.6 and Sonnet 5.6, price fallback). Our line removed the Claude Code extension and `pi-claude-code` in ULT-151.1, so those changes do not apply.

Refinement in progress, #389433: The user chose (1a) to add the storage-comparison sentence to `docs/pi-upstream.md` and land it from this refinement branch. Added after the storage-check rule: "To show that neither changed, record `diff -r` of `dist/storage` between the releases (without `*.map`), the stored versions of tasks, documents and entries, and the SQLite schema version in the task notes." Committed as `d99b4679f` on this refinement branch, only `docs/pi-upstream.md`; it lands when this refinement branch submits.
<!-- SECTION:NOTES:END -->
