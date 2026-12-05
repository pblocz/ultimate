---
id: ULT-11
title: Show Claude Code and Codex usage in the UI
status: In Progress
assignee: []
created_date: '2026-12-05T20:31:16Z'
updated_date: '2026-12-05T21:28:31Z'
labels:
  - ui
  - limits
milestone: m-2
dependencies: []
priority: medium
type: feature
ordinal: 11000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: create a task for adding Claude Code and Codex usage display to the UI. For reference, the OpenCode Go implementation, and the implementation upstream did in the original Ultimate repository.

Located for the research: /shared/extensions/opencode-go-usage (a status-line chip with a progress bar per window and time to reset, reading a key from the secrets store), and extensions/limits in HazAT/ultimate (one status-line chip with a popover per subscription: Claude readings from the claude-code.rate-limit diagnostic's unifiedWindows, Codex from chatgpt.com/backend-api/wham/usage with the ChatGPT login at most every 10 minutes, state kept in a conversation-1 document).
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 One global status-line chip shows the highest current share used. The React popover lists each subscription and its available windows, with the percent, reading age, and reset time. On a phone the chip is in the existing overflow.
- [ ] #2 Claude Code usage comes from two sources: the OAuth usage API when a Claude Code token is available, and the Pi Durable response diagnostic when it carries windows. Either source is enough, and the newer reading wins. A failing, changed or unreachable API never breaks the extension: no error card, no hidden chip, no toast, and the response reading or the last good reading shows instead.
- [ ] #3 Codex uses the existing ChatGPT OAuth login via the model runtime. The server tries on readiness and after Codex responses, at most once per ten minutes. No login means no request. The browser does not poll.
- [ ] #4 Every page uses the same durable state on root conversation 1. Failures keep the last good reading. Readings six hours old or windows past their reset time do not trigger warnings or appear as current 0%.
- [ ] #5 The chip warns at 80% and uses the error colour at 95% or when the provider reports a limit.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Read Claude diagnostics from the normal Pi Durable response hook. If the runtime does not report windows, show no reading and do not add a second source.
2. Read Codex from the ChatGPT usage endpoint with the existing model runtime login. Share the latest normalized readings in one document on root conversation 1.
3. Show one global status-line chip with a React popover. Use the existing phone overflow.
4. Verify the response readers, state transitions, and desktop and phone display. Report any unverified live source separately.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Approved design: follow the upstream limits extension with the existing React components. User clarification: “Pi durable is the source for the model providers.” Do not select a source based on enabled extensions, wrap a bridge, or change a provider. Keep milestone m-2 and the existing task scope.
<!-- SECTION:NOTES:END -->
