---
id: ULT-189
title: Bring upstream's auto-play default for a rate-limit pause to this fork
status: To implement
assignee: []
created_date: '2026-12-22T11:14:51Z'
updated_date: '2026-12-22T11:26:43Z'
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

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 With no `autoPlay` stored, a rate-limit pause reports `autoPlay: 30` and `autoPlayAt` 30 minutes after `since`. Advancing a fake clock through the scheduled timer keeps it paused at 29 minutes and plays it by itself at 30 minutes; the held run continues, one `pause.autoplay` entry records `minutes: 30` and the message "Play by itself after 30 min", the run's `pause.note` has `auto: true`, and a later due check does nothing. Check: one fast test in `extensions/pause/test/` that runs a rate-limit pause with no saved setting and advances a fake clock through the scheduled timer.
- [ ] #2 Turning play-by-itself off with `null` stores `autoPlay: false` in the pause document and omits `autoPlay` and `autoPlayAt` from state; a rate-limit pause then does not play by itself when its timer is due a day later, and waits until Play. Check: one fast test in `extensions/pause/test/` that calls `autoPlay` with `null`, asserts the stored document has `false` and state omits the fields, starts a rate-limit pause, advances a fake clock a day, and sees it still paused until Play completes.
- [ ] #3 A numeric setting still plays at that many minutes: setting 5 reports `autoPlay: 5` and `autoPlayAt` 5 minutes after `since`, and plays at 5 minutes. Check: one fast regression test in `extensions/pause/test/` that passes on the base revision and after the change.
- [ ] #4 A pause the user pressed never plays by itself, also when a rate limit joins it and no setting was stored. Check: one fast regression test in `extensions/pause/test/` that presses Pause during a run, lets the response fail with a rate limit, and asserts no `autoPlayAt` and no play a day later; it passes on the base revision and after the change.
- [ ] #5 The rate-limit card in @ultimate's transcript shows the effective setting: with the pause holding and no setting stored it reads "Plays by itself 30 min after the limit, or press Play"; with `autoPlay: false` it reads "Nothing retries until you press Play". Check: one fast web test under `extensions/pause/test/web/` that renders the `pause.limit` entry with each pause document and asserts those strings.
- [ ] #6 The pause popover's Play by itself control maps the effective state to the control: with `autoPlay: 30` it is checked with value 30, and with `autoPlay` absent (off) it is unchecked. Check: one fast web regression test under `extensions/pause/test/web/` that renders the play-by-itself control in both states and asserts the checkbox and value; it passes on the base revision and after the change.
- [ ] #7 `extensions/pause/README.md` states the new rule and stops saying a rate-limit pause waits for the user: play by itself is on at 30 minutes by default, turning it off stores `autoPlay: false` so an explicit off stays off, unset means the default, and a rate limit plays by itself after the grace period unless off or paused by the user. Check: read the Rate limits section; it contains these statements and no sentence saying a rate-limit pause stays paused until the user decides.
- [ ] #8 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
<!-- AC:END -->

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

When no auto-play delay is saved, which is the default, a rate-limit pause holds the whole host until someone presses Play. This fork treats off and unset as one state: `extensions/pause/server.ts` reads `doc.autoPlay` directly, and `setAutoPlay(null)` deletes the field. A saved numeric delay already plays by itself, but a host with none held for 7 hours 18 minutes on 2026-12-22 after an opencode-go 429.

**Why:** the user wants upstream Ultimate's behavior in this fork: "bringing that behavior of autoplay to this instance." Upstream commit 87d812830 plays a rate-limit pause by itself after 30 minutes by default, because "a Claude Code 429 overnight held a host for over 5 hours with nothing nudging it until someone pressed Play." Success: a rate-limit pause with no saved setting plays by itself after 30 minutes, and turning it off stays off.

A host with no saved delay, including a host where the user turned the delay off before this change, gets the new 30-minute default. The old stored value cannot tell an explicit off from unset because both were the absence of `autoPlay`.

### Outcome

A rate-limit pause with no saved delay plays by itself 30 minutes after the limit, and turning it off stores `autoPlay: false` so the host waits for Play on this and later pauses.

### Approach

Port upstream commit 87d812830's rule into this fork's pause extension: unset means 30 minutes, a stored number means that many minutes, and `false` means off. The server state, timer, transcript entry, pause popover and rate-limit card use the same effective value. The pause document keeps its current version and stores no backfill for existing hosts.

### Scope

**Size:** small change, one extension folder.

**Non-goals:**
- Do not change the allowed range (1 to 1440 minutes) or the `autoPlay` action shape (`{ minutes: number | null }`).
- Do not play a pause the user pressed, also when a limit joins it.
- Do not add a setting to `settings.json`; the value stays in the root `pause.state` document.
- Do not migrate or backfill hosts whose `autoPlay` is unset.
- Do not resume at a provider reset time (ULT-24) or pause per model (ULT-23).

**Files:**
- `extensions/pause/`: server logic, browser UI, README and tests.
- `tsconfig.web.json`: include a browser-safe module if the shared effective value lands in a new file outside `refs.ts`.

**Related tasks:**
- ULT-23 Pause the limited model only, not the whole host: touches the same pause folder and the same `autoPlay` setting. No order requirement.
- ULT-24 Resume a limited model when its reset time arrives: uses `autoPlay` as its fallback and its description still says off by default; it must account for the new default when refined. No order requirement.

### Choices I made

- Keep the action API unchanged and store `false` only for an explicit off: existing callers send `null` or a number.
- Report the effective delay in state (`autoPlay: 30` when unset; omitted when off) so the popover and rate-limit card render the value from one place. The rate-limit card currently reads the pause document directly and would otherwise say "Nothing retries until you press Play" for an unset setting.
- Change the `pause.autoplay` entry message from "the user's setting: N min" to "Play by itself after N min", because the value can now be the default rather than a user choice.
- Keep the fork's existing UI labels and layout; only the default value changes.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #352047. Investigation: upstream commit 87d812830 ("Pause: play a rate-limit pause by itself after 30 minutes by default") is on `remotes/upstream-check/main` and not in `ulti-agent-main`. In this fork, `extensions/pause/server.ts` reads `doc.autoPlay` directly and `setAutoPlay(null)` deletes the field, so unset means off; `extensions/pause/web.tsx` reads `doc.autoPlay` directly in the rate-limit card (`Limit`). The upstream commit cannot be cherry-picked cleanly because this fork's pause extension has its own `web.tsx` and `server.ts`; the change is ported. Its behavior: effective minutes are 30 when `autoPlay` is unset, the stored number when set, and off when `autoPlay: false`; `autoPlay(null)` stores `false`; state reports the effective minutes and omits them when off. Related open tasks: ULT-23 and ULT-24 touch the same pause folder and `autoPlay` setting without an order requirement; ULT-24's description still says off by default and must account for the new default when refined. Milestone m-2 fits.

Refinement in progress, #352047.

Draft 1 (unapproved), #352047

### Problem

When no auto-play delay is saved, which is the default, a rate-limit pause holds the whole host until someone presses Play. This fork treats off and unset as one state: `extensions/pause/server.ts` reads `doc.autoPlay` directly, and `setAutoPlay(null)` deletes the field. A saved numeric delay already plays by itself, but a host with none held for 7 hours 18 minutes on 2026-12-22 after an opencode-go 429.

**Why:** the user wants upstream Ultimate's behavior in this fork: "bringing that behavior of autoplay to this instance." Upstream commit 87d812830 plays a rate-limit pause by itself after 30 minutes by default, because "a Claude Code 429 overnight held a host for over 5 hours with nothing nudging it until someone pressed Play." Success: a rate-limit pause with no saved setting plays by itself after 30 minutes, and turning it off stays off.

A host with no saved delay, including a host where the user turned the delay off before this change, gets the new 30-minute default. The old stored value cannot tell an explicit off from unset because both were the absence of `autoPlay`.

### Outcome

A rate-limit pause with no saved delay plays by itself 30 minutes after the limit, and turning it off stores `autoPlay: false` so the host waits for Play on this and later pauses.

### Approach

Port upstream commit 87d812830's rule into this fork's pause extension: unset means 30 minutes, a stored number means that many minutes, and `false` means off. The server state, timer, transcript entry, pause popover and rate-limit card use the same effective value. The pause document keeps its current version and stores no backfill for existing hosts.

### Scope

**Size:** small change, one extension folder.

**Non-goals:**
- Do not change the allowed range (1 to 1440 minutes) or the `autoPlay` action shape (`{ minutes: number | null }`).
- Do not play a pause the user pressed, also when a limit joins it.
- Do not add a setting to `settings.json`; the value stays in the root `pause.state` document.
- Do not migrate or backfill hosts whose `autoPlay` is unset.
- Do not resume at a provider reset time (ULT-24) or pause per model (ULT-23).

**Files:**
- `extensions/pause/`: server logic, browser UI, README and tests.
- `tsconfig.web.json`: include a browser-safe module if the shared effective value lands in a new file outside `refs.ts`.

**Related tasks:**
- ULT-23 Pause the limited model only, not the whole host: touches the same pause folder and the same `autoPlay` setting. No order requirement.
- ULT-24 Resume a limited model when its reset time arrives: uses `autoPlay` as its fallback and its description still says off by default; it must account for the new default when refined. No order requirement.

### Choices I made

- Keep the action API unchanged and store `false` only for an explicit off: existing callers send `null` or a number.
- Report the effective delay in state (`autoPlay: 30` when unset; omitted when off) so the popover and rate-limit card render the value from one place. The rate-limit card currently reads the pause document directly and would otherwise say "Nothing retries until you press Play" for an unset setting.
- Change the `pause.autoplay` entry message from "the user's setting: N min" to "Play by itself after N min", because the value can now be the default rather than a user choice.
- Keep the fork's existing UI labels and layout; only the default value changes.

### Acceptance criteria

1. With no `autoPlay` stored, a rate-limit pause reports `autoPlay: 30` and `autoPlayAt` 30 minutes after `since`. Advancing a fake clock through the scheduled timer keeps it paused at 29 minutes and plays it by itself at 30 minutes; the held run continues, one `pause.autoplay` entry records `minutes: 30` and the message "Play by itself after 30 min", the run's `pause.note` has `auto: true`, and a later due check does nothing. Check: one fast test in `extensions/pause/test/` that runs a rate-limit pause with no saved setting and advances a fake clock through the scheduled timer.
2. Turning play-by-itself off with `null` stores `autoPlay: false` in the pause document and omits `autoPlay` and `autoPlayAt` from state; a rate-limit pause then does not play by itself when its timer is due a day later, and waits until Play. Check: one fast test in `extensions/pause/test/` that calls `autoPlay` with `null`, asserts the stored document has `false` and state omits the fields, starts a rate-limit pause, advances a fake clock a day, and sees it still paused until Play completes.
3. A numeric setting still plays at that many minutes: setting 5 reports `autoPlay: 5` and `autoPlayAt` 5 minutes after `since`, and plays at 5 minutes. Check: one fast regression test in `extensions/pause/test/` that passes on the base revision and after the change.
4. A pause the user pressed never plays by itself, also when a rate limit joins it and no setting was stored. Check: one fast regression test in `extensions/pause/test/` that presses Pause during a run, lets the response fail with a rate limit, and asserts no `autoPlayAt` and no play a day later; it passes on the base revision and after the change.
5. The rate-limit card in @ultimate's transcript shows the effective setting: with the pause holding and no setting stored it reads "Plays by itself 30 min after the limit, or press Play"; with `autoPlay: false` it reads "Nothing retries until you press Play". Check: one fast web test under `extensions/pause/test/web/` that renders the `pause.limit` entry with each pause document and asserts those strings.
6. The pause popover's Play by itself control maps the effective state to the control: with `autoPlay: 30` it is checked with value 30, and with `autoPlay` absent (off) it is unchecked. Check: one fast web regression test under `extensions/pause/test/web/` that renders the play-by-itself control in both states and asserts the checkbox and value; it passes on the base revision and after the change.
7. `extensions/pause/README.md` states the new rule and stops saying a rate-limit pause waits for the user: play by itself is on at 30 minutes by default, turning it off stores `autoPlay: false` so an explicit off stays off, unset means the default, and a rate limit plays by itself after the grace period unless off or paused by the user. Check: read the Rate limits section; it contains these statements and no sentence saying a rate-limit pause stays paused until the user decides.
8. The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.

Refinement review (refinement-review subagent, isolate none, against Draft 1 before fixes):
- Evidence gap: a direct `autoPlay` call could pass while the scheduled timer never fires. Fixed: criterion 1 now advances a fake clock through the scheduled timer and checks 29 and 30 minutes. Source: `extensions/pause/test/pause.test.ts:159` and `extensions/pause/server.ts:197-213`.
- Evidence gap: the pause popover had no check for the default. Fixed: criterion 6 adds a fast web test of the play-by-itself control in state 30 and off. Source: `extensions/pause/web.tsx:151-187`.
- Documentation gap: `/extensions/pause/README.md:14` said the host stays paused until the user says so. Fixed: criterion 7 requires the Rate limits section to state the grace-period behavior and drop that sentence. Source: `extensions/pause/README.md:14,22`.
- Gap: old explicit offs cannot be told from unset, so those hosts get the 30-minute default. Fixed: stated in Problem, Outcome and Non-goals; matches upstream's "unset now means on". No migration added. Source: `extensions/pause/server.ts:263-266`.
- Overclaim: Problem said a rate-limit pause always holds until Play, but a saved numeric delay already plays by itself. Fixed: Problem now says "When no auto-play delay is saved" and notes a saved numeric delay already works.
- Too much: Approach and Choices prescribed one shared calculation. Fixed: Approach states only that the server, timer, entry, popover and card use the same effective value; the internal module is left to the implementer. Source: `/tmp/ult-189-draft.md:13,35` before fixes.

Documentation check: the lasting decision (unset means 30 minutes, off stored as `false`) lives in `extensions/pause/README.md`, which Files lists and criterion 7 checks. No `settings.json` key is added, so `docs/settings.md` needs no change. The extension keeps the existing Document and Action patterns; no architecture page changes.

Approved by the user on 2026-12-22 in #352047. Draft label: Draft 1 (unapproved), #352047. The user chose Approve and request implementation.

Refinement review outcome for Draft 1: two evidence gaps fixed (criterion 1 advances a fake clock through the scheduled timer; criterion 6 adds a fast web test of the play-by-itself control); one documentation gap fixed (criterion 7 requires the Rate limits section to state the grace-period rule and drop the wait-for-user sentence); one missing effect recorded in Problem, Outcome and Non-goals (existing hosts with unset autoPlay, including old explicit offs, get the 30-minute default); one overclaim fixed in Problem (a saved numeric delay already plays by itself); one over-specified internal approach removed from Approach and Choices.
<!-- SECTION:NOTES:END -->
