---
id: ULT-24
title: Resume a limited model when its reset time arrives
status: To refine
assignee: []
created_date: '2026-12-06T02:00:01Z'
updated_date: '2026-12-06T16:29:33Z'
labels:
  - feature
dependencies:
  - ULT-23
priority: medium
ordinal: 24000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "create another task that is auto-vamp the model on time reach. For example, if a model reached the limit and needs to wait one hour, continue automatically after an hour."

Today the pause extension has **Play by itself** (`autoPlay {minutes}`, 1 to 1440, off by default): a fixed grace period the user picks, counted from the moment the limit paused the host. It says in its own README that "there is no reset time to wait for". So the user has to guess the wait, and a wrong guess spends one of Pi's three retries and pauses again.

Wanted: wait for the moment the limit actually resets, then continue the held work on its own.

The reset time already exists in the codebase. `extensions/limits/readings.ts` builds each reading with `resetsAt` per window, from two sources: the `anthropic-ratelimit-*-reset` headers and the Claude Code `unifiedWindows` diagnostic (`five_hour`, `seven_day`), and the Codex usage endpoint for the ChatGPT subscription windows. `extensions/limits` already keeps the latest normalized readings in one document on root conversation 1.

Questions to settle before the code:
- Where the reset time comes from for each provider. The paused model may not be Claude or Codex; then there is no reading, and the fallback matters (a `Retry-After` header when the error carries one, else the current `autoPlay` grace, else stay paused and say why).
- A margin after the reset. A resume exactly at `resetsAt` can hit clock skew or a provider that resets a second late; a held resume that hits the limit again spends a retry.
- Which held runs continue: every run of that model, all held runs, or only the run that hit the limit. This depends on the answer to ULT-23 (pause per model instead of globally).
- What happens if the reset passed while the host was down, or while the user had paused by hand. A manual pause should keep waiting for the user.
- What the transcript shows: a divider like the existing `pause.autoplay` one ("played by itself 12m after the rate limit paused it"), extended to name the reset time and the model.
- Whether the user can turn this off per provider, and how it interacts with the existing fixed `autoPlay` setting instead of replacing it silently.
- A limit whose reset is far away (a weekly window): waiting seven days automatically is probably wrong, so a maximum wait is needed.

Related: ULT-23 (pause per model) is the natural sibling. Doing this first would auto-play the whole host, including models that still have headroom.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->
