---
id: ULT-24
title: Resume a limited model when its reset time arrives
status: To refine
assignee: []
created_date: '2026-12-06T02:00:01Z'
updated_date: '2026-12-09T19:37:04Z'
labels:
  - feature
dependencies:
  - ULT-23
priority: medium
ordinal: 24000
complexity: 3
effort: 4
uncertainty: 4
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

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## Triage 2026-12-09, checked at 39a72a86

Origin: #12290, "Okay, I created my song. Also, I want you to create another task that is auto-vamp the model on time reach. For example, if a model reached the limit and needs to wait one hour, continue automatically after an hour.", and "create a task for pause per model, rather than the global pause right now, on a limit reached". Created in ee8eeb70a. Siblings: ULT-23.

Record: type none; no criteria and no plan; 7 open points in the task.

Estimate: complexity 3, effort 4, uncertainty 4; likely split.
- Two owner folders: `extensions/pause` (server.ts, refs.ts, web.tsx, README.md, test/pause.test.ts) and `extensions/limits` (readings.ts or refs.ts). Seven open points need the user, and ULT-23, which owns the per-model gate, is still To refine.

Claims tested:
- "Today the pause extension has **Play by itself** (`autoPlay {minutes}`, 1 to 1440, off by default)": holds. Evidence: `grep -n autoPlay extensions/pause/server.ts` prints `minutes < 1 || minutes > 1440` at server.ts:260 and `delete doc.autoPlay` at server.ts:265.
- "there is no reset time to wait for": holds. Evidence: `grep -n 'reset time' extensions/pause/README.md` prints "By default it never resumes by itself; there is no reset time to wait for."
- "a fixed grace period the user picks, counted from the moment the limit paused the host": holds. Evidence: `extensions/pause/server.ts:187-189` returns `doc.since + doc.autoPlay * 60_000`.
- "from two sources: the `anthropic-ratelimit-*-reset` headers and the Claude Code `unifiedWindows` diagnostic": false, because there are three Claude sources. Evidence: `grep -n 'export function claude' extensions/limits/readings.ts` prints claudeReading (diagnostic, :32), claudeHeaderReading (`anthropic-ratelimit-unified-5h-reset` and `-7d-reset`, :58) and claudeApiReading (OAuth shape, :85).
- "wait for the moment the limit actually resets, then continue the held work on its own": absent. Evidence: `grep -rn 'resetsAt\|limits' extensions/pause/server.ts extensions/pause/api.ts extensions/pause/refs.ts` prints nothing.
- "`extensions/limits` already keeps the latest normalized readings in one document on root conversation 1": holds. Evidence: `extensions/limits/refs.ts:35` defines `LimitsDoc`; `server.ts:22` sets `scope: 'conversation'` with `ROOT_CONVERSATION_ID`; `web.tsx:180` reads `useDocOf(1, LimitsDoc)`.
- "a wrong guess spends one of Pi's three retries and pauses again": holds. Evidence: `grep -n 'retries' extensions/pause/README.md` prints "Each Play while the limit still holds spends one of Pi's retries (3 per generation)".
- Title: claims more than the description and the code show. Today the pause is host-wide: `harness.hold()` in `extensions/pause/server.ts:147` stops every run, so "a limited model" arrives only with ULT-23.

Paths checked: `extensions/pause/server.ts`, `extensions/pause/refs.ts`, `extensions/pause/web.tsx`, `extensions/pause/README.md`, `extensions/limits/readings.ts`, `extensions/limits/refs.ts`, `extensions/limits/server.ts`, `lib/rate-limit.ts`.

Context:
- Today: the pause holds the scheduler on the first rate-limited reply and can play once after the fixed `autoPlay` grace. It never reads a reset time, and `extensions/limits` computes `resetsAt` per usage window and keeps it in `limits.state` on the root conversation.
- The limit record keeps only the error text: `error: message.errorMessage!` (`extensions/pause/server.ts:468`) into `RateLimit = { provider, model, error, at, conversationId }` (`extensions/pause/refs.ts:8`). A `Retry-After` fallback has no header to read today.
- ULT-23 [To refine] is this task's dependency and is not satisfied; it holds the per-model gate.
- ULT-39 [To refine] names this task: "ULT-24 resumes it when its reset time arrives. Neither covers this case."
- related: ULT-23, the same folder `extensions/pause` and a different outcome (pause per model).
- related: ULT-39, the same rate-limit subject and the same milestone subject.
- related: ULT-11 [Done], the readings in `extensions/limits` that carry `resetsAt`.
- Milestone: none; m-2 fits, because ULT-39 (rate limit) and ULT-11 (usage) in it share the subject.

Suggestions:
- milestone: m-2 "Usage and limits", because ULT-39 and ULT-11 in it share the subject of usage limits.
- type: feature, because the task adds a behavior and already carries the label `feature`.

Questions for the user:
- Should the task also keep the response headers that a `Retry-After` needs, because the pause records only the error text today and the description offers that fallback?
- Must the resume wait for ULT-23, or may it play the whole host until that task lands, because the pause cannot pick one model today?

Not checked: the divider and popover text in a running host (needs the UI); Pi's own limit of 3 retries (read in the pause README, not in Pi's code); a host that restarts with the reset time already past (no code exists to run).
<!-- SECTION:NOTES:END -->
