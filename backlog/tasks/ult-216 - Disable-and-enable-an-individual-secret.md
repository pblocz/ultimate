---
id: ULT-216
title: Disable and enable an individual secret
status: Done
assignee: []
created_date: '2027-01-01T12:25:44Z'
updated_date: '2027-01-01T13:43:17Z'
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
- [x] #1 `readSecret` returns `undefined` for a disabled secret (`disabled: true`, and an invalid value such as `"yes"`), and the value for a secret with no field or `disabled: false`; the store with the invalid value is not refused. Check: a fast test of `readSecret` with a hand-written store; it fails before the change.
- [x] #2 `secretMetadata` leaves out a disabled secret and lists the others. Check: a fast test with a hand-written store; it fails before the change.
- [x] #3 A `${NAME}` reference in an env file to a disabled secret does not resolve, and the entry is skipped with the existing "Cannot resolve" error. Check: a fast test of `loadEnvFiles` with a store that holds a disabled secret; it fails before the change.
- [x] #4 After the env layer applied a secret, disabling it in the store and reloading removes the key from `process.env`. Check: a fast test of the env controller's `reload()` as in `test/env-reload.test.ts`; it fails before the change.
- [x] #5 An automation command that names a disabled secret gets an empty value for it, and an enabled secret keeps its value. Check: a fast test in `extensions/automations/test/` through `startCommand` with a fake runner; it fails before the change.
- [x] #6 The matcher still replaces the value of a disabled secret. Check: a fast regression test of `secretMatcher` with a disabled secret; it passes before and after the change.
- [x] #7 The `disable` action writes `disabled: true` when off and removes the field when on, keeps the value and `updatedAt`, returns `Written`, and fails for a name that is not stored. Check: a fast test of the action that reads the store file after each call.
- [x] #8 `disable` is user-only. Check: a fast test asserts `userActions` holds `disable`.
- [x] #9 `set` keeps `disabled: true` when it replaces a value. Check: a fast test sets a value, disables it, sets a new value, and asserts the field is still there; it fails before the change.
- [x] #10 `SecretsApi.set` fails for a disabled name with an error that names the secret, and leaves the stored value unchanged. Check: a fast test of the service; it fails before the change.
- [x] #11 `list` still lists a disabled secret as set, with `disabled: true`, and returns `disabled: false` for a secret with no field. Check: a fast test of the `list` action; it fails before the change.
- [x] #12 A stored row shows the "Enabled" switch, on when enabled; off, it shows the `disabled` marker before `set ·`; a `missing` row, a `via` row and the "Add a secret" form show no Enabled switch. Check: a fast test in `extensions/secrets/test/web/`.
- [x] #13 A click on the Enabled switch calls `disable` with `{ name, disabled }` at once, and an action failure shows inline in the row. Check: a fast test in `extensions/secrets/test/web/`, as the Redact value click test in `section.test.ts`.
- [x] #14 The built rows match the approved mock at desktop width and at 390 px: the Enabled switch left of Redact value on the action line, the `disabled` marker in the warning color before `set · <time>`, the name and the dot in the muted color while off. Check: screenshots of the Secrets section with one disabled and one enabled secret, taken with the `verify-ui` skill, attached to the task notes and compared with the two mock images.
- [x] #15 The `secrets` README describes the field, its default and fail-safe, the `disable` action, that every consumer sees a disabled secret as missing while redaction still covers it, that running processes keep a value they already read, the `SecretsApi.set` refusal, Replace and Delete, and the switch and marker; and it no longer says that `readSecret` returns the value whatever the field says or lists the actions without `disable`. Check: read the README and find each point.
- [x] #16 The docs that name secret reads say that a disabled secret reads as missing: `docs/settings.md` (env file resolution), `docs/extensions/places.md` (`readSecret`), `docs/extensions/server.md` (`untilSecretSet`), `extensions/automations/README.md` (named secrets) and `extensions/push/README.md` (the VAPID key). Check: read each file and find the statement.
- [x] #17 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

## Implementation

Implemented on ultimate/2d418b-411903 in commit 4c55b5c06 (base a5bdfac87). Failing run: base tree plus the new tests, 14 failed / 39 passed (`pnpm test --run test/secrets-disabled.test.ts extensions/secrets/ extensions/automations/test/runner.test.ts`). Passing run at 4c55b5c06: the same subset 53 passed; with test/secrets.test.ts, test/refs.test.ts, test/env.test.ts, extensions/automations/, setup/, cloud/, push/: 27 files, 215 passed. `pnpm exec vp check` on the changed files: pass.

## Criteria

- 1: met. test/secrets-disabled.test.ts "reads no value for a disabled secret, also for an invalid field, and the value otherwise": `disabled: true` and `"yes"` give undefined, no field and `false` give the value, store not refused. Failed before, passes at 4c55b5c06.
- 2: met. test/secrets-disabled.test.ts "leaves a disabled secret out of the metadata". Failed before, passes.
- 3: met. test/secrets-disabled.test.ts "does not resolve a disabled secret in an env file": `loadEnvFiles` leaves ULT216_REF unset and reports the exact "Cannot resolve ${ULT216_OFF} ... skipping the entry" error. Failed before, passes.
- 4: met. test/secrets-disabled.test.ts "drops the key from process.env when a reload finds the secret disabled": `createEnvController`, then disable in the store and `reload()`; the key is gone. Failed before, passes.
- 5: met. extensions/automations/test/runner.test.ts "gives a command an empty value for a disabled secret it names and the value of an enabled one": `startCommand` with a fake runner; env OFF is '' and ON is the value. Failed before, passes.
- 6: met. test/secrets-disabled.test.ts "still redacts the value of a disabled secret": a regression test that passed before the change and passes after.
- 7: met. extensions/secrets/test/actions.test.ts "writes disabled true when off and removes the field when on, keeping the value and updatedAt": the store file after each call, `Written` return value, the error for an unknown name, and the argument checks. Failed before, passes.
- 8: met. actions.test.ts "keeps redact and disable for the user only": userActions equals ['set','delete','redact','disable']. Failed before, passes.
- 9: met. actions.test.ts "keeps disabled true when set replaces the value". Failed before, passes.
- 10: met. actions.test.ts "refuses a write of another extension to a disabled secret and keeps the stored value": the service from the extension's `implement` call writes while the secret is enabled, then rejects with the name and keeps the value. Failed before, passes.
- 11: met. actions.test.ts "lists a disabled secret as set with disabled true, and disabled false when the field is missing". Failed before, passes.
- 12: met. extensions/secrets/test/web/section.test.ts "shows the Enabled switch on stored rows only, with a disabled marker while off": the switch state, the marker before `set ·`, the muted name and dot classes while off, the foreground name and success dot while on, and no Enabled switch on missing or via rows or in the Add form. Failed before, passes.
- 13: met. section.test.ts "calls disable at once from the Enabled switch and shows a failure inline in the row": the pending state, `disable {name, disabled: true}` and `{disabled: false}`, `secrets:changed`, the inline error and the restored switch. Failed before, passes.
- 14: met. A temporary e2e script (deleted before the commit) ran a faux server with one disabled and one enabled secret at 1280x900 and 390x844:

  ![Desktop screenshot](../assets/ULT-216/shot-desktop.png)
  ![Phone screenshot](../assets/ULT-216/shot-phone.png)

  Compared with ../assets/ULT-216/mock-desktop.png and mock-phone.png: the Enabled switch is left of Redact value on the same line. The `disabled` marker is oklch(0.82 0.13 80), which is --warning, and it stands before `set · 2h ago`. The disabled name is oklch(0.64 0.01 270), which is --muted-foreground; the enabled name is --foreground. The disabled dot is muted-foreground/60; the enabled dot is --success. A real click wrote `disabled: true` to the store, and a second click removed it. Console: no errors. One unrelated failed request, /api/extensions/pause/actions/state, also appeared in the ULT-206.5 check. Differences from the mock: the preview header, and the Telegram row says "no enabled extension needs it" in the faux fixture.
- 15: met. extensions/secrets/README.md: the new "Disabling a secret" section covers the field, the default and fail-safe, the consumers, the redaction, running processes, no timer, `disable`, Replace, the `SecretsApi.set` refusal, Delete and `list`. The Rows bullet has the Enabled switch and marker. The `readSecret` sentence now says "whatever the `redacted` field says", and the action list includes `disable`.
- 16: met. docs/settings.md (env resolution: a disabled secret resolves nowhere, and the reload removes the key), docs/extensions/places.md (`readSecret` returns nothing for a disabled secret), docs/extensions/server.md (`untilSecretSet`: a saved secret that is not disabled), extensions/automations/README.md (a missing or disabled secret gets an empty value), extensions/push/README.md (a disabled VAPID key: the write is refused, and the key stays).
- 17: pending review.

## Mutation

Ranges from `pnpm test:mutation:ranges a5bdfac87 HEAD`, with the test files named in the commit message. The first run had 8 survivors and 1 no coverage: the disable argument checks, the `validateName` call in `disableSecret`, and the muted name and dot classes. Assertions fixed each one. The final run: 89 killed, 0 survived, 0 no coverage. The ignored static mutants and their covering tests are in the commit message.

## Drift

None from the approved scope. `lib/secrets.ts` exports `isDisabled` and `storedSecrets`, and `RowSwitch` in web.tsx serves both switches. The switches carry `aria-label`, so the web tests can find each one.

Criterion 17: met.

Review, reviewer conversation, range a5bdfac87585aa3b09e1ad63015d07e39ee3f10c..4c55b5c06: APPROVED
- [P3] Cloud join writes ULTIMATE_CLOUD_TOKEN, then ULTIMATE_CLOUD_SNAPSHOT_KEY. If only the snapshot key is disabled, the join is half applied. extensions/cloud/join.ts:84-85: no change. The cause is the approved refusal (decision 4), and consumer messages are a non-goal. A pre-check in cloud is outside the Files list. It is an unlikely case: the user disables one cloud key and then runs Join.
- [P3] The `redactSecret(userHome, 'TOKEN', true)` call in the test "refuses a write of another extension..." has no effect, extensions/secrets/test/actions.test.ts: no change. It is harmless test noise, and a fix would move the reviewed tip for a non-blocking style point.
- [P3] A disabled secret still counts as set in the section summary: no change. The non-goals approve it ("Do not change the section summary").
Decisions: none
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2027-01-01T13:37:28Z

---

Landing audit #412780 checked 4c55b5c: passed.
- Criterion 1: met. test/secrets-disabled.test.ts asserts undefined for `disabled: true` and for `disabled: "yes"`, and the value for a missing field and for `disabled: false`, on a hand-written store. The commit message records this test fails before the change and passes at 4c55b5c06.
- Criterion 2: met. test/secrets-disabled.test.ts "leaves a disabled secret out of the metadata" asserts only ON is listed. The commit message records it fails before the change and passes at 4c55b5c06.
- Criterion 3: met. test/secrets-disabled.test.ts asserts `loadEnvFiles` leaves the key unset and reports the exact "Cannot resolve ${ULT216_OFF} ... skipping the entry" error. Recorded as failing before and passing at 4c55b5c06.
- Criterion 4: met. test/secrets-disabled.test.ts uses `createEnvController`, writes the disabled secret in the store, calls `reload()`, and asserts the key is gone from `process.env`. Recorded as failing before and passing at 4c55b5c06.
- Criterion 5: met. extensions/automations/test/runner.test.ts calls `startCommand` with a fake launcher and asserts OFF is '' and ON keeps its value. Recorded as failing before and passing at 4c55b5c06.
- Criterion 6: met. test/secrets-disabled.test.ts "still redacts the value of a disabled secret" checks `secretMatcher`. The commit message records this regression test passed before the change and passes at 4c55b5c06.
- Criterion 7: met. extensions/secrets/test/actions.test.ts reads the store file after each call, checks the `Written` return value, the removed field when on, the kept value and `updatedAt`, and the error for a missing name. Recorded as failing before and passing at 4c55b5c06.
- Criterion 8: met. extensions/secrets/test/actions.test.ts "keeps redact and disable for the user only" asserts `userActions` equals `['set', 'delete', 'redact', 'disable']`. Recorded as failing before and passing at 4c55b5c06.
- Criterion 9: met. extensions/secrets/test/actions.test.ts "keeps disabled true when set replaces the value" sets, disables, sets again, and asserts `disabled: true` is still there. Recorded as failing before and passing at 4c55b5c06.
- Criterion 10: met. extensions/secrets/test/actions.test.ts "refuses a write of another extension to a disabled secret and keeps the stored value" calls the service from `implement` and asserts the rejection names TOKEN and the value stays. Recorded as failing before and passing at 4c55b5c06.
- Criterion 11: met. extensions/secrets/test/actions.test.ts "lists a disabled secret as set with disabled true, and disabled false when the field is missing" asserts both rows. Recorded as failing before and passing at 4c55b5c06.
- Criterion 12: met. extensions/secrets/test/web/section.test.ts "shows the Enabled switch on stored rows only, with a disabled marker while off" checks the switch state, the marker before `set ·`, the muted name and dot while off, and no Enabled switch on missing rows, via rows or the Add form. Recorded as failing before and passing at 4c55b5c06.
- Criterion 13: met. extensions/secrets/test/web/section.test.ts "calls disable at once from the Enabled switch and shows a failure inline in the row" checks the immediate `disable { name, disabled }` call, the pending state, the emitted change and the inline failure. Recorded as failing before and passing at 4c55b5c06.
- Criterion 14: met. The task notes hold Markdown image links to `../assets/ULT-216/shot-desktop.png` and `shot-phone.png`, and both files exist. I viewed them: the Enabled switch is left of Redact value on the action line, the warning-colored `disabled` marker stands before `set ·`, and the disabled name and dot are muted. The commit message records the computed colors, a real click that wrote and removed `disabled`, and no console errors.
- Criterion 15: met. extensions/secrets/README.md has the new "Disabling a secret" section with the field, the default and fail-safe, the consumers, the redaction, running processes, `disable`, Replace, Delete, the `SecretsApi.set` refusal and `list`. The Rows bullet holds the Enabled switch and marker, the action list includes `disable`, and the `readSecret` sentence now says "whatever the `redacted` field says".
- Criterion 16: met. I read all five files: docs/settings.md says a disabled secret resolves nowhere and the reload removes the key, docs/extensions/places.md says `readSecret` returns nothing for a disabled secret, docs/extensions/server.md says `untilSecretSet` needs a saved secret that is not disabled, extensions/automations/README.md says a missing or disabled secret gets an empty value, and extensions/push/README.md says the store refuses the write and the key stays.
- Criterion 17: met. The task notes hold a Review section with verdict APPROVED for the range a5bdfac87..4c55b5c06, which ends at the submitted tip 4c55b5c06. It lists only P3 findings, which need no result, and no P0 to P2 finding.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as f39377387d858b73c1fca344c6c5dfba9a226e22 on ulti-agent-main (#24069), 2 commits.

ULT-216 adds an optional `disabled` field to stored secrets. While a secret is disabled, `readSecret` returns nothing, `secretMetadata` leaves it out, env files do not resolve it, and automation commands get an empty value. Redaction still covers the value. The secrets extension gets a user-only `disable` action, keeps the state on `set`, refuses extension writes to a disabled secret, and lists the `disabled` flag. The Secrets section shows an Enabled switch with a disabled marker, muted name and muted dot, as the approved mock shows. The commit records 53 passing tests at the tip and 14 failures before the change, plus a mutation run with 89 killed and no survivor. The screenshots show one disabled and one enabled secret at desktop width and at 390 px. The docs that name secret reads state that a disabled secret reads as missing. A recorded review approved the tip with three P3 findings and no blocking finding. The work has not landed yet.
<!-- SECTION:FINAL_SUMMARY:END -->
