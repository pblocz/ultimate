---
id: ULT-168
title: >-
  Receive webhooks as events and start a Pi upgrade refinement from a script
  check
status: To refine
assignee: []
created_date: '2026-12-18T22:54:24Z'
updated_date: '2026-12-19T03:34:33Z'
labels:
  - automations
  - extension
  - dependencies
  - pi
dependencies: []
type: feature
ordinal: 201000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "I want to add some automation to check the version of PyDurable and when a version of PyDurable has a newer version of PyDurable has more than five than seven days to create a backlog task and start a refinement for it." Later: "create the system by which one script automation will check for any new thing and then if it finds this just maybe either triggers this web hook manually that will trigger a conversation or trigger another automation."

Decisions the user made in conversation #312735:
- The check is a script automation. A webhook turns its finding into an event, and an automation on that event starts the conversation.
- Schedule: daily at 09:00 UTC.
- Scope: the seven `@earendil-works/*` packages pinned in `src/package.json`, against the rule in `src/docs/pi-upstream.md`: the newest release published more than seven days ago.

What exists today:
- The `automations` extension has the `event` trigger kind (name plus a strict-equality `where` filter on top-level data), the `schedule` trigger kind, the `conversation` action kind and the `script` action kind.
- The fire appends `Fired: <event name> {key=value ...}` to the conversation prompt, cut at 200 characters.
- The `script` action gives the command `AUTOMATION_STATE` and only the named secrets.
- No extension receives HTTP requests from scripts. The `web` extension owns the server listener, and its `/api/*` routes require browser headers.

Research from #312735 (Hermes Agent, Prefect, nanobot):
- Hermes routes a webhook to an agent run, a direct delivery or an existing cron job; the route is the event-to-action mapping.
- Prefect turns a webhook request into a named event with resource labels and a payload through a Jinja2 template; automations trigger on those events. This is the pattern the user chose.
- nanobot has only a CLI local trigger with no webhook receiver.

Related: ULT-62 "Track the dependencies the project builds on" (To refine).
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
Context after landing d9649f8 (ULT-169.1, 2026-12-19): the automations extension now ships a `codemode` action kind. It runs a codemode script in one new conversation per fire, with the agent's tools and no model turn. The built-in kinds are now `schedule`, `event`, `rate`, `wake`, `conversation`, `codemode` and `script`. The refinement can consider a `codemode` action for the daily check in place of the `script` action. The seven-day rule in `docs/pi-upstream.md` is unchanged; the landing added one Pi upstream marker line for `extensions/automations/providers/codemode.ts`.
<!-- SECTION:NOTES:END -->
