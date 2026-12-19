---
id: ULT-172
title: Upgrade the Pi packages to 1.10.0, a version more than seven days old
status: To refine
assignee: []
created_date: '2026-12-19T12:24:40Z'
updated_date: '2026-12-19T13:13:48Z'
labels:
  - dependencies
  - pi
dependencies: []
type: chore
ordinal: 207000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Created by the automation "Pi release check" on 2026-12-19T12:24Z, from the rule in `docs/pi-upstream.md`: use the newest release of the Pi packages that was published more than seven days ago.

Registry check on 2026-12-19T12:24Z from npm:

| Package | Pinned | Newest usable (published) | Newest (published) |
| --- | --- | --- | --- |
| `@earendil-works/chord` | 1.9.0 | 1.10.0 (2026-12-11) | 1.10.0 (2026-12-11) |
| `@earendil-works/pi-ai` | 1.9.0 | 1.10.0 (2026-12-11) | 1.10.0 (2026-12-11) |
| `@earendil-works/pi-codemode` | 1.9.0 | 1.10.0 (2026-12-11) | 1.10.0 (2026-12-11) |
| `@earendil-works/pi-coding-agent` | 1.9.0 | 1.10.0 (2026-12-11) | 1.10.0 (2026-12-11) |
| `@earendil-works/pi-durable` | 1.9.0 | 1.10.0 (2026-12-11) | 1.10.0 (2026-12-11) |
| `@earendil-works/pi-mcp` | 1.9.0 | 1.10.0 (2026-12-11) | 1.10.0 (2026-12-11) |
| `@earendil-works/pi-schema` | 1.9.0 | 1.10.0 (2026-12-11) | 1.10.0 (2026-12-11) |

The task must compare the upstream changes between the pinned version and `1.10.0` with our patches (`patches/`, `pnpm-workspace.yaml`): see how upstream made each change and whether our patches still apply, need a rewrite, or are now upstream, and which new patches our installations need. It must then update all installations to `1.10.0`, recheck each `Pi upstream:` marker (`rg "Pi upstream:"`), and keep the checks (`pnpm check`, `pnpm test`, `scripts/pi-upstream.ts`) and the storage check in `docs/pi-upstream.md` current. The upstream repository is `github.com/earendil-works/pi`.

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
Refinement in progress, #317354: The user approved the scope: same as the last upgrade (ULT-148); keep only our chord and pi-durable patches renamed to @1.10.0; keep our own codemode tool; do not adopt the new 1.10.0 features; do not add the original main branch's pi-ai and pi-coding-agent patches.

Findings from the upstream check of github.com/earendil-works/pi tags v1.9.0..v1.10.0: 340 commits, release commit 23b38e60d. The repository has no patches/ folder and no .patch files in its full history (341 tags v0.0.1..v1.10.0), and package.json has no patchedDependencies. Both our patches apply to the published 1.10.0 packages (git apply --check exits 0; the pi-durable patch has 26-line offsets in dist/harness/types.d.ts). Upstream changed none of the files our patches change; it changed coding-agent/src/core/system-prompt.ts and agent-session.ts only around a new model prompt section and the model shown to prompt extensions, not our copied tool guidance or _expandSkillCommand. dist/storage/ is identical between 1.9.0 and 1.10.0 (SQLite schema stays version 3). pi.tool moves to version 5 with a migrate that reads older records. CODEMODE_MODULE_VERSION moves 2 to 3, so a rerun of an in-flight code mode script ends with an error. No package adds a dependency.

The original Ultimate branch main at origin (tracked as upstream-check/main) split from our line at cba8151e2 on 2026-11-12. That split already held patches/@earendil-works__chord@1.5.2.patch, @earendil-works__pi-durable@1.5.2.patch and @earendil-works__pi-claude-code@0.1.0.patch. Our line removed the pi-claude-code patch with the Claude Code extension in b5f5c0240 (ULT-151.1). Main upgraded to 1.10.0 on 2026-12-12 in a7b6688d8 and carries two extra patches, pi-ai (grammar replay, observeModelRequest, later audio) and pi-coding-agent (authContext, observeModelRequest), for four features our line lacks: Pi Durable's grammar codemode tool, audio attachments to Codex Astra, pi-opentelemetry telemetry, and provider keys stored in Secrets. We keep only our two patches.
<!-- SECTION:NOTES:END -->
