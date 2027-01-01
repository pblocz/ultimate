---
id: ULT-216
title: Disable and enable an individual secret
status: To refine
assignee: []
created_date: '2027-01-01T12:25:44Z'
updated_date: '2027-01-01T12:38:46Z'
labels:
  - secrets
  - security
  - settings
milestone: m-9
dependencies: []
type: feature
ordinal: 269000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user wants to disable individual secrets. For example, the user grants access to a secret for a time, then disables the access, and can enable it again later.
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
Refinement in progress, #411903. Finding: every read of `~/.ultimate/secrets.json` goes through `readStore` in `lib/secrets.ts` (wrappers `readSecret`, `secretMetadata`, `secretMatcher`); no other code opens the file, and the agent's shell is refused by the `secrets.store` guard (ULT-206.2).

Decision [user]: a disabled secret is missing for every consumer: extensions (`readSecret`: MCP, Telegram, push, cloud, setup), `${NAME}` in env files (and so `process.env`), and automation commands. Rejected: hiding it only from shell and automation commands while extensions keep the value.

Refinement in progress, #411903. Decision [user] (answered "Yes" to the proposal): optional `disabled` field in the store entry, only `disabled: true` disables; value stays. `readSecret` returns nothing, automation commands get no value, `${NAME}` in env files does not resolve (process.env drops the key on the next reload), `secretMetadata` leaves it out so the setup check reports it missing. Redaction still covers the value. A new user-only action `disable { name, disabled }`, as `redact`; Replace keeps the state, Delete removes it. Each stored row gets a switch and a `disabled` marker (mock to follow). Timing: the next read sees the change; running processes and connections (Telegram bot, MCP, running bash) keep a value they already read until they restart. No automatic timer.
<!-- SECTION:NOTES:END -->
