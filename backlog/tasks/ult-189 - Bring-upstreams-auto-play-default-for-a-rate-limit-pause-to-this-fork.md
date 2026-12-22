---
id: ULT-189
title: Bring upstream's auto-play default for a rate-limit pause to this fork
status: To refine
assignee: []
created_date: '2026-12-22T11:14:51Z'
updated_date: '2026-12-22T11:17:04Z'
labels: []
milestone: m-2
dependencies: []
type: enhancement
ordinal: 226000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
User: "bringing that behavior of autoplay to this instance."

Upstream Ultimate (tip c0658749, 2026-12-22) plays a rate-limit pause by itself after 30 minutes by default. Commit 87d812830, "Pause: play a rate-limit pause by itself after 30 minutes by default" (2026-11-24), says: "A Claude Code 429 overnight held a host for over 5 hours with nothing nudging it until someone pressed Play. Unset now means on at 30 minutes; turning it off is stored as autoPlay: false so an explicit off stays off." That commit is not in this fork's `ulti-agent-main`; this fork has the earlier behavior from d3178ff9b, where `autoPlay` is off unless the user sets it.

On 2026-12-22 this instance paused for 7 h 18 min (03:26 to 10:45 UTC) after a 429 from opencode-go and waited for Play.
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
Refinement in progress, #352047. Investigation: upstream commit 87d812830 ("Pause: play a rate-limit pause by itself after 30 minutes by default") is on `remotes/upstream-check/main` and not in `ulti-agent-main`. In this fork, `extensions/pause/server.ts` reads `doc.autoPlay` directly and `setAutoPlay(null)` deletes the field, so unset means off; `extensions/pause/web.tsx` reads `doc.autoPlay` directly in the rate-limit card (`Limit`). The upstream commit cannot be cherry-picked cleanly because this fork's pause extension has its own `web.tsx` and `server.ts`; the change is ported. Its behavior: effective minutes are 30 when `autoPlay` is unset, the stored number when set, and off when `autoPlay: false`; `autoPlay(null)` stores `false`; state reports the effective minutes and omits them when off. Related open tasks: ULT-23 and ULT-24 touch the same pause folder and `autoPlay` setting without an order requirement; ULT-24's description still says off by default and must account for the new default when refined. Milestone m-2 fits.
<!-- SECTION:NOTES:END -->
