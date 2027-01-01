---
id: ULT-216
title: Disable and enable an individual secret
status: To refine
assignee: []
created_date: '2027-01-01T12:25:44Z'
updated_date: '2027-01-01T12:50:11Z'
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

Refinement in progress, #411903. Decision [user]: the user approved the mock "as shown" (files in /home/node/refine/ULT-216/: mock-desktop.png, mock-phone.png, mock.js). Each stored row gets an "Enabled" switch (the app's `Switch`) left of "Redact value" at the right of the action line, on by default. While off: the name in the muted color, a `disabled` marker in the warning color before `set · <time>`, and a muted status dot. No switch on `missing` or `via <provider>` rows or in the Add form. The section summary does not change.

Refinement in progress, #411903. Review finding "SecretsApi.set on a disabled secret" (push would overwrite WEB_PUSH_VAPID_KEY; cloud Join writes its two secrets): Decision [user]: `SecretsApi.set` refuses a disabled name with an error that names the secret and keeps the stored value; push shows that error and Join fails until the user enables the secret; the user's own `set` (Replace) still works and keeps the state. Rejected: replace the value and keep it disabled (push would lose its key).

Refinement in progress, #411903. Review finding "invalid disabled value": Decision [user]: any `disabled` value other than a missing field or `false` disables the secret (fail-safe, as `redacted` in ULT-206.5). This replaces the draft choice "only `disabled: true` disables". Rejected: only `true` disables (a typo leaves access open).

Resolved review findings (draft fixes): `list` is built from `secretMetadata` today (extensions/secrets/server.ts:107), so the draft adds a metadata read in lib/secrets.ts that keeps disabled entries with a `disabled` flag for `list`, while `secretMetadata` keeps meaning "available"; criterion 8 split so the Delete half is not claimed as new behavior; env reload claim gets its own check (test/env-reload.test.ts boundary); documentation criterion names the sentences the change makes false and the docs docs/settings.md, docs/extensions/places.md, docs/extensions/server.md, extensions/automations/README.md; excess: dropped the non-boolean rejection from the disable criterion.
<!-- SECTION:NOTES:END -->
