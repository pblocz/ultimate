---
id: ULT-216
title: Disable and enable an individual secret
status: In progress
assignee: []
created_date: '2027-01-01T12:25:44Z'
updated_date: '2027-01-01T13:26:59Z'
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

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 `readSecret` returns `undefined` for a disabled secret (`disabled: true`, and an invalid value such as `"yes"`), and the value for a secret with no field or `disabled: false`; the store with the invalid value is not refused. Check: a fast test of `readSecret` with a hand-written store; it fails before the change.
- [ ] #2 `secretMetadata` leaves out a disabled secret and lists the others. Check: a fast test with a hand-written store; it fails before the change.
- [ ] #3 A `${NAME}` reference in an env file to a disabled secret does not resolve, and the entry is skipped with the existing "Cannot resolve" error. Check: a fast test of `loadEnvFiles` with a store that holds a disabled secret; it fails before the change.
- [ ] #4 After the env layer applied a secret, disabling it in the store and reloading removes the key from `process.env`. Check: a fast test of the env controller's `reload()` as in `test/env-reload.test.ts`; it fails before the change.
- [ ] #5 An automation command that names a disabled secret gets an empty value for it, and an enabled secret keeps its value. Check: a fast test in `extensions/automations/test/` through `startCommand` with a fake runner; it fails before the change.
- [ ] #6 The matcher still replaces the value of a disabled secret. Check: a fast regression test of `secretMatcher` with a disabled secret; it passes before and after the change.
- [ ] #7 The `disable` action writes `disabled: true` when off and removes the field when on, keeps the value and `updatedAt`, returns `Written`, and fails for a name that is not stored. Check: a fast test of the action that reads the store file after each call.
- [ ] #8 `disable` is user-only. Check: a fast test asserts `userActions` holds `disable`.
- [ ] #9 `set` keeps `disabled: true` when it replaces a value. Check: a fast test sets a value, disables it, sets a new value, and asserts the field is still there; it fails before the change.
- [ ] #10 `SecretsApi.set` fails for a disabled name with an error that names the secret, and leaves the stored value unchanged. Check: a fast test of the service; it fails before the change.
- [ ] #11 `list` still lists a disabled secret as set, with `disabled: true`, and returns `disabled: false` for a secret with no field. Check: a fast test of the `list` action; it fails before the change.
- [ ] #12 A stored row shows the "Enabled" switch, on when enabled; off, it shows the `disabled` marker before `set ·`; a `missing` row, a `via` row and the "Add a secret" form show no Enabled switch. Check: a fast test in `extensions/secrets/test/web/`.
- [ ] #13 A click on the Enabled switch calls `disable` with `{ name, disabled }` at once, and an action failure shows inline in the row. Check: a fast test in `extensions/secrets/test/web/`, as the Redact value click test in `section.test.ts`.
- [ ] #14 The built rows match the approved mock at desktop width and at 390 px: the Enabled switch left of Redact value on the action line, the `disabled` marker in the warning color before `set · <time>`, the name and the dot in the muted color while off. Check: screenshots of the Secrets section with one disabled and one enabled secret, taken with the `verify-ui` skill, attached to the task notes and compared with the two mock images.
- [ ] #15 The `secrets` README describes the field, its default and fail-safe, the `disable` action, that every consumer sees a disabled secret as missing while redaction still covers it, that running processes keep a value they already read, the `SecretsApi.set` refusal, Replace and Delete, and the switch and marker; and it no longer says that `readSecret` returns the value whatever the field says or lists the actions without `disable`. Check: read the README and find each point.
- [ ] #16 The docs that name secret reads say that a disabled secret reads as missing: `docs/settings.md` (env file resolution), `docs/extensions/places.md` (`readSecret`), `docs/extensions/server.md` (`untilSecretSet`), `extensions/automations/README.md` (named secrets) and `extensions/push/README.md` (the VAPID key). Check: read each file and find the statement.
- [ ] #17 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

A stored secret is always available to every consumer. The user cannot stop access to one secret for a time without deleting its value, and then must paste the value again to restore access.

**Why:** the user's words: "I want to grant access for a time but then disable the access so I can enable it later again". Success: one switch turns a secret off for every consumer and back on, with the value kept.

### Outcome

The user can disable and enable one stored secret in the Secrets section. While it is disabled, every consumer sees it as missing, and the value stays stored.

### Approach

Every read of `~/.ultimate/secrets.json` goes through `lib/secrets.ts`. Each entry gets an optional `disabled` field. A missing field or `false` means enabled; any other value disables the secret, so a bad hand edit fails safe, as `redacted` does (ULT-206.5). `readSecret` returns `undefined` for a disabled secret, and `secretMetadata` leaves it out. So:

- extensions that call `readSecret` (MCP, Telegram, push, cloud, setup, `scripts/restore.ts`) get no value;
- `${NAME}` in an env file does not resolve (`lib/env.ts` uses `readSecret`), and the env watcher, which already watches the store, drops the key from `process.env` on the next reload;
- the setup check, the cloud join state and the `untilSecretSet` notice rule see the secret as missing;
- an automation command that names the secret gets an empty value (`extensions/automations/runner.ts` reads the store directly today and must skip a disabled entry).

`secretMatcher` and the store writes keep reading the whole store, so a disabled value is still redacted as before.

A new user-only action of the `secrets` extension, `disable { name, disabled }`, follows `redact`: it writes `disabled: true` or removes the field, keeps the value and `updatedAt`, returns `Written`, and fails for a name that is not stored. The user's `set` (Replace) keeps a disabled state when it replaces a value; delete removes the entry with its field. `SecretsApi.set`, the write service for other extensions, refuses a disabled name with an error that names the secret and keeps the stored value. `list` is built from `secretMetadata` today; it moves to a metadata read in `lib/secrets.ts` that keeps disabled entries, so it still lists a disabled secret as set and returns `disabled` for each stored secret.

The Secrets section adds the approved control:

![Mock, desktop](../assets/ULT-216/mock-desktop.png)
![Mock, phone](../assets/ULT-216/mock-phone.png)

- an "Enabled" switch (the app's `Switch`) left of "Redact value" at the right of the action line of each stored row; on by default; a change saves at once through `disable`; a failure shows inline in the row, as the Redact value switch does;
- while off: the name in the muted color, a `disabled` marker in the warning color before `set · <time>`, and a muted status dot;
- no switch on a `missing` row, a `via <provider>` row or in the "Add a secret" form; the section summary does not change.

### Scope

**Size:** one branch. Three modules (`lib`, `secrets`, `automations`); the `automations` change is one read, so it stays one task.

**Non-goals:**
- Do not stop a process or a connection that already read the value: a running Telegram bot, a connected MCP server, a running bash or automation process keeps it until it restarts (user decision).
- Do not add a timer that disables or enables a secret on its own (user decision).
- Do not change the redaction: a disabled value is still redacted, and the Redact value switch works as before.
- Do not change the messages of the consumers, such as push's "is missing: turn notifications off and on again" or the setup check's "missing" warning.
- Do not change the `secrets` prompt section or the section summary (`N set · M missing`).

**Files:**
- `lib/secrets.ts`: the field in the store type, `readSecret`, `secretMetadata`, and the metadata read for `list`.
- `extensions/secrets/`: the `disable` action, `set`, `list`, `SecretsApi.set`, the row control in `web.tsx`, `refs.ts` and the README.
- `extensions/automations/runner.ts`: skip a disabled secret in a command's environment.

**Related tasks:**
- ULT-206.5 Turn off the redaction of one secret: the pattern this task copies (field, user-only action, row switch).

### Decisions

1. Which consumers see a disabled secret as missing? Every consumer: extensions, env files (so `process.env`), automation commands. Rejected: only shell and automation commands, with extensions keeping the value. [user]
2. The behavior: the value is kept; `readSecret` and `secretMetadata` leave it out, so the setup check reports it missing; redaction still covers it; a user-only `disable` action; Replace keeps the state, Delete removes it; the next read sees the change and running processes keep a value they already read; no timer. [user]
3. The look: the approved mock, an "Enabled" switch beside "Redact value" with a `disabled` marker, grey name and grey dot. [user]
4. An extension's write to a disabled secret (`SecretsApi.set`, used by push and the cloud Join card) is refused with an error that names the secret. Rejected: replace the value and keep it disabled, because push would lose its VAPID key. [user]
5. Any `disabled` value other than a missing field or `false` disables the secret. Rejected: only `true` disables, because a typo leaves access open. [user]

### Choices I made

- The field is written only as `disabled: true`; enabling removes it, so a store with no disabled secret stays as it is today.
- `disable` is in `userActions`, as `set`, `delete` and `redact` are, so an agent cannot turn a secret back on.
- `secretMetadata` keeps its meaning "available to consumers"; `list` gets its own read that keeps disabled entries, so the setup check, cloud join and the notice rule need no change.
- The automation test reaches the command environment through `startCommand` with a fake runner, because `environment` is not exported.
- The task has no preview round: the user approved the mock on the real Settings page. The branch proves the look with screenshots of the built rows.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #411903. Finding: every read of `~/.ultimate/secrets.json` goes through `readStore` in `lib/secrets.ts` (wrappers `readSecret`, `secretMetadata`, `secretMatcher`); no other code opens the file, and the agent's shell is refused by the `secrets.store` guard (ULT-206.2).

Decision [user]: a disabled secret is missing for every consumer: extensions (`readSecret`: MCP, Telegram, push, cloud, setup), `${NAME}` in env files (and so `process.env`), and automation commands. Rejected: hiding it only from shell and automation commands while extensions keep the value.

Refinement in progress, #411903. Decision [user] (answered "Yes" to the proposal): optional `disabled` field in the store entry, only `disabled: true` disables; value stays. `readSecret` returns nothing, automation commands get no value, `${NAME}` in env files does not resolve (process.env drops the key on the next reload), `secretMetadata` leaves it out so the setup check reports it missing. Redaction still covers the value. A new user-only action `disable { name, disabled }`, as `redact`; Replace keeps the state, Delete removes it. Each stored row gets a switch and a `disabled` marker (mock to follow). Timing: the next read sees the change; running processes and connections (Telegram bot, MCP, running bash) keep a value they already read until they restart. No automatic timer.

Refinement in progress, #411903. Decision [user]: the user approved the mock "as shown" (files in /home/node/refine/ULT-216/: mock-desktop.png, mock-phone.png, mock.js). Each stored row gets an "Enabled" switch (the app's `Switch`) left of "Redact value" at the right of the action line, on by default. While off: the name in the muted color, a `disabled` marker in the warning color before `set · <time>`, and a muted status dot. No switch on `missing` or `via <provider>` rows or in the Add form. The section summary does not change.

Refinement in progress, #411903. Review finding "SecretsApi.set on a disabled secret" (push would overwrite WEB_PUSH_VAPID_KEY; cloud Join writes its two secrets): Decision [user]: `SecretsApi.set` refuses a disabled name with an error that names the secret and keeps the stored value; push shows that error and Join fails until the user enables the secret; the user's own `set` (Replace) still works and keeps the state. Rejected: replace the value and keep it disabled (push would lose its key).

Refinement in progress, #411903. Review finding "invalid disabled value": Decision [user]: any `disabled` value other than a missing field or `false` disables the secret (fail-safe, as `redacted` in ULT-206.5). This replaces the draft choice "only `disabled: true` disables". Rejected: only `true` disables (a typo leaves access open).

Resolved review findings (draft fixes): `list` is built from `secretMetadata` today (extensions/secrets/server.ts:107), so the draft adds a metadata read in lib/secrets.ts that keeps disabled entries with a `disabled` flag for `list`, while `secretMetadata` keeps meaning "available"; criterion 8 split so the Delete half is not claimed as new behavior; env reload claim gets its own check (test/env-reload.test.ts boundary); documentation criterion names the sentences the change makes false and the docs docs/settings.md, docs/extensions/places.md, docs/extensions/server.md, extensions/automations/README.md; excess: dropped the non-boolean rejection from the disable criterion.

## Draft 2 (unapproved), #411903

### Problem

A stored secret is always available to every consumer. The user cannot stop access to one secret for a time without deleting its value, and then must paste the value again to restore access.

**Why:** the user's words: "I want to grant access for a time but then disable the access so I can enable it later again". Success: one switch turns a secret off for every consumer and back on, with the value kept.

### Outcome

The user can disable and enable one stored secret in the Secrets section. While it is disabled, every consumer sees it as missing, and the value stays stored.

### Approach

Every read of `~/.ultimate/secrets.json` goes through `lib/secrets.ts`. Each entry gets an optional `disabled` field. A missing field or `false` means enabled; any other value disables the secret, so a bad hand edit fails safe, as `redacted` does (ULT-206.5). `readSecret` returns `undefined` for a disabled secret, and `secretMetadata` leaves it out. So:

- extensions that call `readSecret` (MCP, Telegram, push, cloud, setup, `scripts/restore.ts`) get no value;
- `${NAME}` in an env file does not resolve (`lib/env.ts` uses `readSecret`), and the env watcher, which already watches the store, drops the key from `process.env` on the next reload;
- the setup check, the cloud join state and the `untilSecretSet` notice rule see the secret as missing;
- an automation command that names the secret gets an empty value (`extensions/automations/runner.ts` reads the store directly today and must skip a disabled entry).

`secretMatcher` and the store writes keep reading the whole store, so a disabled value is still redacted as before.

A new user-only action of the `secrets` extension, `disable { name, disabled }`, follows `redact`: it writes `disabled: true` or removes the field, keeps the value and `updatedAt`, returns `Written`, and fails for a name that is not stored. The user's `set` (Replace) keeps a disabled state when it replaces a value; delete removes the entry with its field. `SecretsApi.set`, the write service for other extensions, refuses a disabled name with an error that names the secret and keeps the stored value. `list` is built from `secretMetadata` today; it moves to a metadata read in `lib/secrets.ts` that keeps disabled entries, so it still lists a disabled secret as set and returns `disabled` for each stored secret.

The Secrets section adds the approved control:

![Mock, desktop](../assets/ULT-216/mock-desktop.png)
![Mock, phone](../assets/ULT-216/mock-phone.png)

- an "Enabled" switch (the app's `Switch`) left of "Redact value" at the right of the action line of each stored row; on by default; a change saves at once through `disable`; a failure shows inline in the row, as the Redact value switch does;
- while off: the name in the muted color, a `disabled` marker in the warning color before `set · <time>`, and a muted status dot;
- no switch on a `missing` row, a `via <provider>` row or in the "Add a secret" form; the section summary does not change.

### Scope

**Size:** one branch. Three modules (`lib`, `secrets`, `automations`); the `automations` change is one read, so it stays one task.

**Non-goals:**
- Do not stop a process or a connection that already read the value: a running Telegram bot, a connected MCP server, a running bash or automation process keeps it until it restarts (user decision).
- Do not add a timer that disables or enables a secret on its own (user decision).
- Do not change the redaction: a disabled value is still redacted, and the Redact value switch works as before.
- Do not change the messages of the consumers, such as push's "is missing: turn notifications off and on again" or the setup check's "missing" warning.
- Do not change the `secrets` prompt section or the section summary (`N set · M missing`).

**Files:**
- `lib/secrets.ts`: the field in the store type, `readSecret`, `secretMetadata`, and the metadata read for `list`.
- `extensions/secrets/`: the `disable` action, `set`, `list`, `SecretsApi.set`, the row control in `web.tsx`, `refs.ts` and the README.
- `extensions/automations/runner.ts`: skip a disabled secret in a command's environment.

**Related tasks:**
- ULT-206.5 Turn off the redaction of one secret: the pattern this task copies (field, user-only action, row switch).

### Decisions

1. Which consumers see a disabled secret as missing? Every consumer: extensions, env files (so `process.env`), automation commands. Rejected: only shell and automation commands, with extensions keeping the value. [user]
2. The behavior: the value is kept; `readSecret` and `secretMetadata` leave it out, so the setup check reports it missing; redaction still covers it; a user-only `disable` action; Replace keeps the state, Delete removes it; the next read sees the change and running processes keep a value they already read; no timer. [user]
3. The look: the approved mock, an "Enabled" switch beside "Redact value" with a `disabled` marker, grey name and grey dot. [user]
4. An extension's write to a disabled secret (`SecretsApi.set`, used by push and the cloud Join card) is refused with an error that names the secret. Rejected: replace the value and keep it disabled, because push would lose its VAPID key. [user]
5. Any `disabled` value other than a missing field or `false` disables the secret. Rejected: only `true` disables, because a typo leaves access open. [user]

### Choices I made

- The field is written only as `disabled: true`; enabling removes it, so a store with no disabled secret stays as it is today.
- `disable` is in `userActions`, as `set`, `delete` and `redact` are, so an agent cannot turn a secret back on.
- `secretMetadata` keeps its meaning "available to consumers"; `list` gets its own read that keeps disabled entries, so the setup check, cloud join and the notice rule need no change.
- The automation test reaches the command environment through `startCommand` with a fake runner, because `environment` is not exported.
- The task has no preview round: the user approved the mock on the real Settings page. The branch proves the look with screenshots of the built rows.

### Acceptance criteria

1. `readSecret` returns `undefined` for a disabled secret (`disabled: true`, and an invalid value such as `"yes"`), and the value for a secret with no field or `disabled: false`; the store with the invalid value is not refused. Check: a fast test of `readSecret` with a hand-written store; it fails before the change.
2. `secretMetadata` leaves out a disabled secret and lists the others. Check: a fast test with a hand-written store; it fails before the change.
3. A `${NAME}` reference in an env file to a disabled secret does not resolve, and the entry is skipped with the existing "Cannot resolve" error. Check: a fast test of `loadEnvFiles` with a store that holds a disabled secret; it fails before the change.
4. After the env layer applied a secret, disabling it in the store and reloading removes the key from `process.env`. Check: a fast test of the env controller's `reload()` as in `test/env-reload.test.ts`; it fails before the change.
5. An automation command that names a disabled secret gets an empty value for it, and an enabled secret keeps its value. Check: a fast test in `extensions/automations/test/` through `startCommand` with a fake runner; it fails before the change.
6. The matcher still replaces the value of a disabled secret. Check: a fast regression test of `secretMatcher` with a disabled secret; it passes before and after the change.
7. The `disable` action writes `disabled: true` when off and removes the field when on, keeps the value and `updatedAt`, returns `Written`, and fails for a name that is not stored. Check: a fast test of the action that reads the store file after each call.
8. `disable` is user-only. Check: a fast test asserts `userActions` holds `disable`.
9. `set` keeps `disabled: true` when it replaces a value. Check: a fast test sets a value, disables it, sets a new value, and asserts the field is still there; it fails before the change.
10. `SecretsApi.set` fails for a disabled name with an error that names the secret, and leaves the stored value unchanged. Check: a fast test of the service; it fails before the change.
11. `list` still lists a disabled secret as set, with `disabled: true`, and returns `disabled: false` for a secret with no field. Check: a fast test of the `list` action; it fails before the change.
12. A stored row shows the "Enabled" switch, on when enabled; off, it shows the `disabled` marker before `set ·`; a `missing` row, a `via` row and the "Add a secret" form show no Enabled switch. Check: a fast test in `extensions/secrets/test/web/`.
13. A click on the Enabled switch calls `disable` with `{ name, disabled }` at once, and an action failure shows inline in the row. Check: a fast test in `extensions/secrets/test/web/`, as the Redact value click test in `section.test.ts`.
14. The built rows match the approved mock at desktop width and at 390 px: the Enabled switch left of Redact value on the action line, the `disabled` marker in the warning color before `set · <time>`, the name and the dot in the muted color while off. Check: screenshots of the Secrets section with one disabled and one enabled secret, taken with the `verify-ui` skill, attached to the task notes and compared with the two mock images.
15. The `secrets` README describes the field, its default and fail-safe, the `disable` action, that every consumer sees a disabled secret as missing while redaction still covers it, that running processes keep a value they already read, the `SecretsApi.set` refusal, Replace and Delete, and the switch and marker; and it no longer says that `readSecret` returns the value whatever the field says or lists the actions without `disable`. Check: read the README and find each point.
16. The docs that name secret reads say that a disabled secret reads as missing: `docs/settings.md` (env file resolution), `docs/extensions/places.md` (`readSecret`), `docs/extensions/server.md` (`untilSecretSet`), `extensions/automations/README.md` (named secrets) and `extensions/push/README.md` (the VAPID key). Check: read each file and find the statement.
17. The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.

### Refinement review

Independent review by the `refinement-review` agent of Draft 1. Each finding and its result:

- `list` is built from `secretMetadata` (extensions/secrets/server.ts:107), so dropping disabled entries there would hide them from the section. **Fixed:** the Approach adds a metadata read that keeps disabled entries for `list`; Files and criterion 11 updated; `secretMetadata` keeps its meaning (Choices).
- An invalid `disabled` value granted access. **User decision:** any value other than missing or `false` disables (decision 5, criterion 1).
- `SecretsApi.set` refusal also affects the cloud Join card, not only push. **User decision:** refuse for every extension write (decision 4, criterion 10); consumer messages unchanged (non-goal).
- The env reload claim had no check. **Fixed:** new criterion 4.
- Criterion 8 of Draft 1 claimed Delete removing the field as new behavior; delete already removes the entry. **Fixed:** criterion 9 covers only `set`.
- Criterion 4 of Draft 1: `environment` is not exported. **Minor:** the test goes through `startCommand` with a fake runner (Choices, criterion 5).
- Documentation the change makes false: the `secrets` README sentence about `readSecret`, `docs/settings.md`, `docs/extensions/places.md`, `docs/extensions/server.md`, `extensions/automations/README.md`, `extensions/push/README.md`. **Fixed:** criteria 15 and 16. These docs relate to the task and need no Files entry.
- `scripts/restore.ts` also calls `readSecret`. **No change:** the behavior (a disabled key reads as missing) is the approved outcome; the Approach now names it.
- Excess: the non-boolean rejection in the `disable` criterion. **Fixed:** removed. The `disabled: false` and `"yes"` cases in criterion 1 stay, because decision 5 makes them behavior.

Final criteria check: criteria 1 to 13 are fast tests, each failing before the change except criterion 6, a regression test that passes before and after; criterion 14 is an observation of the approved look with screenshots taken before submission; criteria 15 and 16 are document checks. None needs a post-landing check. Documentation check: the lasting behavior lives in the `secrets` README and the docs of criterion 16, which only the implementation makes true; no design document in `docs/architecture/` becomes false.

Approved by the user on 2027-01-01 in #411903, from the draft "Draft 2 (unapproved), #411903" (option: Approve and implement here). The approved mock images are attached: mock-desktop.png and mock-phone.png in ../assets/ULT-216/.

Rejected: hiding a disabled secret only from shell and automation commands while extensions keep the value.
Rejected: letting SecretsApi.set replace a disabled secret's value and keep it disabled: push would lose its VAPID key.
Rejected: only disabled: true disables: a typo leaves access open.

Refinement review outcome for Draft 2:
Independent review by the `refinement-review` agent of Draft 1. Each finding and its result:

- `list` is built from `secretMetadata` (extensions/secrets/server.ts:107), so dropping disabled entries there would hide them from the section. **Fixed:** the Approach adds a metadata read that keeps disabled entries for `list`; Files and criterion 11 updated; `secretMetadata` keeps its meaning (Choices).
- An invalid `disabled` value granted access. **User decision:** any value other than missing or `false` disables (decision 5, criterion 1).
- `SecretsApi.set` refusal also affects the cloud Join card, not only push. **User decision:** refuse for every extension write (decision 4, criterion 10); consumer messages unchanged (non-goal).
- The env reload claim had no check. **Fixed:** new criterion 4.
- Criterion 8 of Draft 1 claimed Delete removing the field as new behavior; delete already removes the entry. **Fixed:** criterion 9 covers only `set`.
- Criterion 4 of Draft 1: `environment` is not exported. **Minor:** the test goes through `startCommand` with a fake runner (Choices, criterion 5).
- Documentation the change makes false: the `secrets` README sentence about `readSecret`, `docs/settings.md`, `docs/extensions/places.md`, `docs/extensions/server.md`, `extensions/automations/README.md`, `extensions/push/README.md`. **Fixed:** criteria 15 and 16. These docs relate to the task and need no Files entry.
- `scripts/restore.ts` also calls `readSecret`. **No change:** the behavior (a disabled key reads as missing) is the approved outcome; the Approach now names it.
- Excess: the non-boolean rejection in the `disable` criterion. **Fixed:** removed. The `disabled: false` and `"yes"` cases in criterion 1 stay, because decision 5 makes them behavior.

Final criteria check: criteria 1 to 13 are fast tests, each failing before the change except criterion 6, a regression test that passes before and after; criterion 14 is an observation of the approved look with screenshots taken before submission; criteria 15 and 16 are document checks. None needs a post-landing check. Documentation check: the lasting behavior lives in the `secrets` README and the docs of criterion 16, which only the implementation makes true; no design document in `docs/architecture/` becomes false.
<!-- SECTION:NOTES:END -->
