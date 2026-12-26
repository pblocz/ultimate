---
id: ULT-201
title: Add an Environment variables section to the Settings page
status: Done
assignee: []
created_date: '2026-12-26T09:52:38Z'
updated_date: '2026-12-26T18:47:54Z'
labels:
  - ui
  - settings
  - env
  - tools
milestone: m-4
dependencies: []
priority: medium
type: feature
ordinal: 244000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
ULT-191 added the user env file (`~/.ultimate/env`) and a trusted project env file (`<project>/.ultimate/env`), loaded live into tool commands, but the Settings UI stayed out of its scope and the only way to edit values is to edit the files by hand. The user wants a Settings section for environment variables similar to the Secrets section that ULT-200 moved into the Settings page. Refinement decides what the section shows and edits, and how it handles the user and project layers and Secrets references.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The `env` extension is optional (not core, enabled by default) and supplies a Settings section with id `env` and title `Environment variables` through the `settings.section` web point, and declares no command. Check: one fast test in `extensions/env/` over the extension info and the facet: the extension list shows `env` enabled with `core` false, its provider returns `{ id: 'env', title: 'Environment variables', ... }`, and it has no commands.
- [x] #2 The closed row reads the visible layer counts: `2 user · 2 project` when both layers have variables, `2 user` when only the user layer has variables, `2 project` when only the project layer has variables, `none set` when neither has variables, and no summary until the list loads. Check: one fast test in `extensions/env/` that reads the section hook with stubbed list data for those five cases.
- [x] #3 The open section shows the top note (which names `~/.ultimate/env`, the trusted project's `.ultimate/env` and `${SECRET_NAME}`), the User environment group (`~/.ultimate/env`, `every project`), and the trusted Project environment group (the project path that `list` returns, shown in full, and `trusted`) as two separate groups, each with its Add button; each row shows the key, the value, Edit and Delete; a project row whose key is also in the user group reads `overrides the user value`. Check: one fast test in `extensions/env/` that renders the body with stubbed list data and asserts the note, group names, paths, scope words, rows and override text.
- [x] #4 With the project's setup not trusted, the open section hides the Project environment group and shows one muted line that names the project env path from `list` in full, says it applies when this project's setup is trusted, and has a button that opens the Settings page at the Extensions section. When the project's decision changes to trusted, the list reads again and the Project environment group and its rows show. Check: one fast test in `extensions/env/` that renders the body with untrusted data (no project rows, the line text, and a click that sets the settings surface with `extensions` open), then changes the stubbed project decision to trusted and asserts the list read and the group with its rows.
- [x] #5 Clicking Add in a layer group opens a key field and a value field in that group; saving a valid key calls `env.set` with `{ layer, key, value }` and reads the list again; Escape closes the form without a call. Check: one fast test in `extensions/env/` that renders the body with stubbed list data and stubbed action, clicks Add, fills the fields, saves, asserts the action arguments and the list read, and asserts Escape closes without a call.
- [x] #6 An empty or malformed key shows `Start with a letter or _; use only A–Z, a–z, 0–9 and _`, and a key that already exists in that layer shows `<KEY> is already in this file; use Edit`; both show inline and call no action. Check: one fast test in `extensions/env/` that renders the Add form and tries those three keys.
- [x] #7 Edit opens a value field in the row with the key fixed; saving calls `env.set` with `{ layer, key, value }` and reads the list again, and the row shows the new value; Escape closes without a call. Check: one fast test in `extensions/env/` that renders the body with stubbed data, clicks Edit, saves a new value, asserts the action arguments and the new row value, and asserts Escape closes without a call.
- [x] #8 Delete shows `Delete this variable?` in the row with focus on Cancel; Cancel closes it without a call; confirming calls `env.delete` with `{ layer, key }`, reads the list again and the row is gone. Check: one fast test in `extensions/env/` that renders the body, clicks Delete, asserts the question and the focus on Cancel, clicks Cancel (no call), then opens it again and confirms, asserting the action arguments, the list read and the missing row.
- [x] #9 A failed `env.set`, `env.delete` or `env.list` shows the action's message inline in the form, row or body; a failed `set` or `delete` keeps its row. Check: one fast test in `extensions/env/` with stubbed actions that reject: `set` with `PATH is blocked; use PATH_PREPEND or PATH_APPEND`, `delete` with its message, and `list` with its message.
- [x] #10 `env.set` refuses a key in the loader's blocklist with `PATH is blocked; use PATH_PREPEND or PATH_APPEND` for `PATH` and `<KEY> is blocked; the loader ignores it` for another blocked key, and leaves the file unchanged. An existing blocked row lists like any row and Delete removes it. Check: one fast test over the `set`, `list` and `delete` actions with a temporary file that holds a blocked key.
- [x] #11 `env.list` returns both layer paths, whether the project is trusted (`false` without `projectAccess`), the user rows from `<userHome>/.ultimate/env`, and the project rows from `<project>/.ultimate/env` only while the project is trusted; each row's value is the `parseEnv` value before `${NAME}` resolution; a key that appears more than once shows one row, at the position of its last assignment, with the last value. Check: one fast test over the `list` action with temporary files and a stub project trust: untrusted returns the `false` flag and no project rows, trusted returns both layers' rows, a quoted value decodes without `${NAME}` resolution, and a duplicate key shows once at its last assignment with the last value.
- [x] #12 `env.set` checks its input before it writes: the layer must be `user` or `project` (`Layer must be user or project`), the key must match the form rule (its message), and the value must be a string (`Value must be a string`); an invalid call writes nothing. A valid call writes the chosen layer's file: it creates the `.ultimate` folder and the file when missing and appends a new key as `KEY=value` at the end; for an existing key it rewrites only the last assignment as a whole (including a quoted value that spans lines), keeps an `export ` prefix on that line, and keeps comments, blank lines, other assignments and their quoting unchanged; a value with spaces, `#`, quotes, a backslash or a newline is quoted with the style that the env loader reads back as the same value, and a value that no quote style can hold (one with `'`, `"` and a backtick) fails with `This value cannot be written to a .env file` and writes nothing. Check: one fast test over the `set` action with temporary user and project folders and file contents.
- [x] #13 `env.delete` checks the layer and the key with the same rules as `set`, removes every assignment of the key from the chosen layer's file and keeps comments, blank lines and other assignments; a key that is not in the file leaves the file unchanged. Check: one fast test over the `delete` action with temporary files.
- [x] #14 `env.set` and `env.delete` are user-only actions, and a project-layer call while the project's setup is not trusted fails with `This project's setup is not trusted` and leaves the project file unchanged. Check: one fast test over the action module: `userActions` names `set` and `delete` and not `list`, and a project-layer `set` and `delete` with an untrusted project throw that message and leave the file unchanged.
- [x] #15 The env layer keeps today's behavior: both files load and reload as before under trust, the blocklist, `${NAME}` references and the `PATH` keys. Check: the existing fast tests of the env layer pass unchanged before and after the change.
- [x] #16 The file `env.set` writes is read back by the env loader: after `env.set` writes the user file, a reload of the env controller puts the new value in `process.env`. Check: one fast test in `extensions/env/` that starts the env controller with a temporary user home, runs the `set` action, calls the controller's reload, and asserts `process.env` holds the new value.
- [x] #17 The closed row, the open section, the untrusted-project state and the open section at 390 px match the approved mocks: the closed row reads `2 user · 2 project`; the open section shows the top note, the two group headers with their paths (the user path as `~/.ultimate/env`, the project path in full) and scope words, the rows with values, the override text and the Add, Edit and Delete controls; the untrusted state shows the muted project line with `Open Extensions`; and at 390 px the group headers stay readable and no row is cut off. Check: screenshots of the branch's Settings page in those states next to the attached images `env-section-closed.png`, `env-section-open.png`, `env-section-untrusted.png` and `env-section-open-phone.png`.
- [x] #18 The documents state the section and its rules: `docs/settings.md` (Environment files) describes the optional `env` extension's Environment variables section, the two layer groups, the hidden Project group when untrusted, plain values with `${NAME}`, the kept lines on a row edit, blocked-key refusal, the user-only actions and that a save reloads live; `docs/architecture/core-and-extensions.md` records that `env` edits the files while the host owns the environment layer and reload; `extensions/env/README.md` describes the section, the actions, the edit rules and why `set` and `delete` are user-only; `extensions/settings/README.md`, `README.md` and `AGENTS.md` list Environment variables among the Settings sections. Check: read the named documents and confirm each fact.
- [x] #19 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

ULT-191 loads `~/.ultimate/env` and the trusted `<project>/.ultimate/env` into the server process environment at startup and reloads them live when the files change. The only way to change a value is to edit the files by hand. The Settings page has sections for Models, Agents, Extensions and Secrets, and no section for environment variables.

**Why:** the user's request in #361055: "similar to that one, we should create another task, but for Environment variables." Success: a user can see and change both env files in the Settings page, and a save takes effect without a restart.

### Outcome

The Settings page has an **Environment variables** section, supplied by a new optional `extensions/env` extension. It lists the variables in `~/.ultimate/env` and in a trusted project's `<project>/.ultimate/env` as key/value rows in two separate groups, and writes Add, Edit and Delete to the file of the chosen layer.

### Approach

The optional extension `extensions/env` provides the section through the core `settings.section` web point (the Web point pattern) and three server actions behind `actionRef`s (the Action pattern): `list`, `set` and `delete`. `set` and `delete` are user-only (`userActions` in `server.ts`): agents already edit the env files directly as the prompt says, so these actions serve the Settings UI alone. The extension is on by default; with it off in the Extensions section, the section and its actions are absent while the env files still load and reload. The section reuses the Secrets section's rows: an inline form for Add and Edit, a row confirmation for Delete, and inline errors.

The approved look is in the refinement mocks: [closed row](../assets/ULT-201/env-section-closed.png), [open section](../assets/ULT-201/env-section-open.png), [untrusted project](../assets/ULT-201/env-section-untrusted.png), [open section at 390 px](../assets/ULT-201/env-section-open-phone.png).

The open body has one top note and two separate groups. The note reads as in the mock: plain text in `~/.ultimate/env` and the trusted project's `.ultimate/env`, applied live to every command and automation; use `${SECRET_NAME}` for a secret.
- **User environment:** header `User environment`, path `~/.ultimate/env`, scope `every project`, an **Add** button, and one row per variable: key at the left, value at the right, **Edit** and **Delete**.
- **Project environment:** header `Project environment`, path `<project>/.ultimate/env` written in full (for example `/workspace/.ultimate/env`), scope `trusted`, an **Add** button, and the same rows. A project row whose key is also in the user group reads `overrides the user value` under the value.

When the project's setup is not trusted, the Project group is hidden. One muted line names the project env path, says it applies when this project's setup is trusted, and has a button that opens the Extensions section.

`list` returns both layer paths, whether the project is trusted, and the rows of each file; the project rows are empty while the project is not trusted, and each row's value is what `parseEnv` decodes, before any `${NAME}` resolution. Trust reads `host.projectAccess?.trusted() === true`, the same decision the env loader and the Extensions section use; without `projectAccess` the project layer is not trusted. `set` and `delete` change the chosen file in a `.env` form that the loader reads back. `set` refuses a blocked key with the same blocklist as the loader. A save writes the file atomically at the path the server env watcher already watches. The existing reload then updates `process.env`, shows its notice and sets the restart warning as for a manual edit. No env loading or reload code changes. If `list` fails (for example, an unreadable env file), the section shows its message inline instead of rows.

Ownership and dependencies: `server/harness.ts` and `lib/env.ts` keep the startup load, the live reload, the trust check, the blocklist and the `${NAME}` resolution. `extensions/env` owns the Settings section, its actions and the file edit rules. `env` is optional and imports only core `settings`, for the section point and `openSettings`; no other extension imports `env`. [Core and extensions](../docs/architecture/core-and-extensions.md) records the boundary: the host owns the environment layer and reload, and `env` edits only the files.

### Scope

**Size:** one branch. The change adds one optional extension and its documents; no other module changes behavior.

**Non-goals:**
- Do not change env loading, live reload, the trust gate, the blocklist, `${NAME}` resolution, `PATH_PREPEND`/`PATH_APPEND`, notices or the restart warning.
- Do not change the system prompt or its environment section. The user chose to keep it unchanged. [user]
- Do not resolve `${NAME}` in the section, show secret state, offer an Insert secret control or check `${NAME}` before saving. The user chose plain values only. [user]
- Do not add an `api.ts`, a service or a core-tier entry for `env`. [user]
- Do not add a palette command for the section.
- Do not add a `settings.json` key or a new env file path.
- Do not build a raw file editor, and do not let a row save rewrite the whole file. Do not change another Settings section.
- Do not edit the project env file while the project's setup is not trusted.
- Do not add `PATH` or the other blocked keys to the form's accepted keys; only Delete can remove an existing blocked row.
- Do not persist shell exports, add skill declarations, read a project root `.env`, or add an extension point for env settings.

**Files:**
- `extensions/env/`: new optional extension (the Settings section, actions, README and tests).
- `lib/env.ts`: add an assignment scan that returns each assignment's line span (keeping `assignmentKeys` as its key view) and export the blocklist for the editor; no loader behavior change.
- `docs/settings.md`: the Environment files section describes the optional extension's Settings section and the edit rules.
- `docs/architecture/core-and-extensions.md`: record that `env` edits the files and the host owns the environment layer and its reload.
- `extensions/settings/README.md`: the section list names Environment variables.
- `README.md`, `AGENTS.md`: the Settings section list names Environment variables.

**Related tasks:** ULT-191 (In progress) owns the env files and the live reload that this section edits. ULT-200 (Done) moved Secrets into the Settings page; this section copies its pattern. ULT-195 (Done) settled the prompt guidance, which stays unchanged.

### Decisions

1. The section shows key/value rows in a User group and a Project group, not a text file editor. [user]
2. The layers are two separate groups; each has its own header, path, scope and Add button. [user]
3. With the project's setup not trusted, the Project group is hidden, and one muted line names the project env path and opens the Extensions section. [user]
4. Values show as written, including `${NAME}`: no secret state, no Insert secret control and no check of `${NAME}` before saving. [user]
5. A row edit keeps the rest of the file: only that variable's assignment line changes; comments, blank lines, an `export` prefix on that line, the quoting of untouched lines and every other line stay. Add appends one line; Delete removes that variable's assignment. [user]
6. The system prompt stays unchanged. [user]
7. `env` is an optional extension, not core tier. [user]
8. Add or Edit refuses to save a blocked key with an inline message; an existing blocked row stays listed and can be deleted. [user]

### Choices I made

- The section title is `Environment variables` and its id is `env`; the page's existing title order puts it after Extensions and before Secrets.
- The closed row reads the visible layer counts: `2 user · 2 project`, omits a layer with no variables, reads `none set` when none has variables, and shows no summary until the list loads.
- Rows show in file order.
- Edit keeps the key fixed and edits the value; a rename is Delete then Add. Reason: the Secrets Replace form does this, and it removes a second key-conflict path.
- Add checks a non-empty key against `^[A-Za-z_][A-Za-z0-9_]*$`. A malformed key reads `Start with a letter or _; use only A–Z, a–z, 0–9 and _`; a key that is already in that layer reads `<KEY> is already in this file; use Edit`. Both show inline and call no action. The value may be empty.
- `set` refuses a blocked key with `PATH is blocked; use PATH_PREPEND or PATH_APPEND` for `PATH` and `<KEY> is blocked; the loader ignores it` for the other blocked keys. The web form shows the action's message inline. Reason: the loader's blocklist stays the one rule, and `set` is the one check both Add and Edit reach.
- Delete asks `Delete this variable?` in the row, with focus on Cancel, as Secrets does. Reason: reuse the existing confirmation pattern.
- One row per key sits at the position of its last assignment and shows the last value; an edit changes the last assignment and Delete removes every assignment of that key. Reason: `parseEnv` takes the last value for a duplicate key.
- A save writes the file atomically (temp file then rename), creates the `.ultimate` folder and the file when missing, and quotes a value with the quote style that the parser reads back as the same value. A value that no quote style can hold (one with `'`, `"` and a backtick) fails with `This value cannot be written to a .env file`. Reason: the watcher never reads a partial file, and untouched lines keep their quoting.
- `set` and `delete` check the layer (`user` or `project`) and the key against the form rule; `set` also checks that the value is a string. Invalid input fails with `Layer must be user or project`, the form's key message, or `Value must be a string`, and writes nothing.
- `set` and `delete` refuse the project layer while the project's setup is not trusted, with `This project's setup is not trusted`. Reason: the trust decision is the server's rule; the hidden group is only the UI.
- The section reads the list again after a save or delete and when the project's setup decision changes. Reason: a trust change in Extensions changes which group shows. A failed `list` shows its message inline instead of rows.
- No palette command. Reason: the user asked for a section; the Settings page is its entry.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #377286: The user chose key/value rows for the Environment variables section (option a). The user noted that the first mock does not clearly separate the user and project env layers.

Refinement in progress, #377286: The user chose to hide the Project environment group when the project's setup is not trusted. The section shows only the User environment group, with one muted line that names the project env path and says it applies when this project's setup is trusted, with a button that opens the Extensions section.

Refinement in progress, #377286: The user chose plain values only for Secrets references: rows show the value as written, including `${NAME}`; Add and Edit have only key and value fields; the loader's notices report a reference that resolves nowhere.

Refinement in progress, #377286: The user chose to keep the rest of the env file on a row edit: an edit changes only that variable's assignment line; comments, blank lines, an `export` prefix on that line, quoting of untouched lines and every other line stay; Add appends one line at the end of that file; Delete removes that variable's assignment. Values are quoted only when needed.

Refinement in progress, #377286: Independent refinement review of Draft 1 returned findings. Draft fixes (agent fixes, not user decisions): criterion 4 checks the list reads again when the project decision changes; criterion 10 asserts the `trusted` flag and that a duplicate key's row sits at its last assignment; criterion 11 covers whole multi-line assignment replacement and newline quoting; criterion 14 says the loader applies the file `set` wrote (the existing watcher carries live reload); criterion 15 names the visible parts that must match each mock; the trust read names `host.projectAccess?.trusted()`; the `lib/env.ts` line names the shared assignment scan; criterion 16 checks the README explains the user-only actions; the duplicate row-order line in Choices is removed. Open user decisions: whether `env` is core tier or optional; what the section does with blocked keys (PATH, HOME, ...).

Refinement in progress, #377286: The user chose an optional `extensions/env` extension, not core tier: "This would be only the UI, so optional makes sense". The extension is on by default; with it off, the Environment variables section and its actions are absent while the env files still load and reload. It declares no `api.ts` or core-tier entry, and it imports core `settings` for the section point and `openSettings`.

Refinement in progress, #377286: The user chose to refuse blocked keys in the form: `env.set` refuses a key in the loader's blocklist with `PATH is blocked; use PATH_PREPEND or PATH_APPEND` for `PATH` and `<KEY> is blocked; the loader ignores it` for other blocked keys, and writes nothing. An existing blocked row stays listed and can be deleted.

Refinement in progress, #377286: Second refinement review findings resolved. User decision: record the host-owns-loading / env-owns-Settings-editing boundary in `docs/architecture/core-and-extensions.md` only; `patterns.md` stays unchanged (the user notes the host-layer pattern already exists). Draft fixes: criterion 1 checks the optional extension info (enabled, `core` false); criteria 3, 4 and 17 use the project path `list` returns in full and the mock's top note; criterion 9 covers failed `list`, `delete` and `set` inline; criteria 12 and 13 check action input and quote rules, with `This value cannot be written to a .env file` for an unrepresentable value; criterion 11 returns the parsed value before `${NAME}` resolution and `false` without `projectAccess`; Files names the assignment span scan and blocklist export in `lib/env.ts`; Files lists `extensions/env/` only; a regression criterion covers the existing env layer tests. No change: the `userActions` guard check and the required last code-review criterion stay.

Draft 1 (unapproved), #377286

### Problem

ULT-191 loads `~/.ultimate/env` and the trusted `<project>/.ultimate/env` into the server process environment at startup and reloads them live when the files change. The only way to change a value is to edit the files by hand. The Settings page has sections for Models, Agents, Extensions and Secrets, and no section for environment variables.

**Why:** the user's request in #361055: "similar to that one, we should create another task, but for Environment variables." Success: a user can see and change both env files in the Settings page, and a save takes effect without a restart.

### Outcome

The Settings page has an **Environment variables** section, supplied by a new optional `extensions/env` extension. It lists the variables in `~/.ultimate/env` and in a trusted project's `<project>/.ultimate/env` as key/value rows in two separate groups, and writes Add, Edit and Delete to the file of the chosen layer.

### Approach

The optional extension `extensions/env` provides the section through the core `settings.section` web point (the Web point pattern) and three server actions behind `actionRef`s (the Action pattern): `list`, `set` and `delete`. `set` and `delete` are user-only (`userActions` in `server.ts`): agents already edit the env files directly as the prompt says, so these actions serve the Settings UI alone. The extension is on by default; with it off in the Extensions section, the section and its actions are absent while the env files still load and reload. The section reuses the Secrets section's rows: an inline form for Add and Edit, a row confirmation for Delete, and inline errors.

The approved look is in the refinement mocks: [closed row](../../assets/ULT-201/env-section-closed.png), [open section](../../assets/ULT-201/env-section-open.png), [untrusted project](../../assets/ULT-201/env-section-untrusted.png), [open section at 390 px](../../assets/ULT-201/env-section-open-phone.png). Before approval the files are in `/home/node/refine/ULT-201/`.

The open body has one top note and two separate groups. The note reads as in the mock: plain text in `~/.ultimate/env` and the trusted project's `.ultimate/env`, applied live to every command and automation; use `${SECRET_NAME}` for a secret.
- **User environment:** header `User environment`, path `~/.ultimate/env`, scope `every project`, an **Add** button, and one row per variable: key at the left, value at the right, **Edit** and **Delete**.
- **Project environment:** header `Project environment`, path `<project>/.ultimate/env` written in full (for example `/workspace/.ultimate/env`), scope `trusted`, an **Add** button, and the same rows. A project row whose key is also in the user group reads `overrides the user value` under the value.

When the project's setup is not trusted, the Project group is hidden. One muted line names the project env path, says it applies when this project's setup is trusted, and has a button that opens the Extensions section.

`list` returns both layer paths, whether the project is trusted, and the rows of each file; the project rows are empty while the project is not trusted, and each row's value is what `parseEnv` decodes, before any `${NAME}` resolution. Trust reads `host.projectAccess?.trusted() === true`, the same decision the env loader and the Extensions section use; without `projectAccess` the project layer is not trusted. `set` and `delete` change the chosen file in a `.env` form that the loader reads back. `set` refuses a blocked key with the same blocklist as the loader. A save writes the file atomically at the path the server env watcher already watches. The existing reload then updates `process.env`, shows its notice and sets the restart warning as for a manual edit. No env loading or reload code changes. If `list` fails (for example, an unreadable env file), the section shows its message inline instead of rows.

Ownership and dependencies: `server/harness.ts` and `lib/env.ts` keep the startup load, the live reload, the trust check, the blocklist and the `${NAME}` resolution. `extensions/env` owns the Settings section, its actions and the file edit rules. `env` is optional and imports only core `settings`, for the section point and `openSettings`; no other extension imports `env`. [Core and extensions](../../docs/architecture/core-and-extensions.md) records the boundary: the host owns the environment layer and reload, and `env` edits only the files.

### Scope

**Size:** one branch. The change adds one optional extension and its documents; no other module changes behavior.

**Non-goals:**
- Do not change env loading, live reload, the trust gate, the blocklist, `${NAME}` resolution, `PATH_PREPEND`/`PATH_APPEND`, notices or the restart warning.
- Do not change the system prompt or its environment section. The user chose to keep it unchanged. [user]
- Do not resolve `${NAME}` in the section, show secret state, offer an Insert secret control or check `${NAME}` before saving. The user chose plain values only. [user]
- Do not add an `api.ts`, a service or a core-tier entry for `env`. [user]
- Do not add a palette command for the section.
- Do not add a `settings.json` key or a new env file path.
- Do not build a raw file editor, and do not let a row save rewrite the whole file. Do not change another Settings section.
- Do not edit the project env file while the project's setup is not trusted.
- Do not add `PATH` or the other blocked keys to the form's accepted keys; only Delete can remove an existing blocked row.
- Do not persist shell exports, add skill declarations, read a project root `.env`, or add an extension point for env settings.

**Files:**
- `extensions/env/`: new optional extension (the Settings section, actions, README and tests).
- `lib/env.ts`: add an assignment scan that returns each assignment's line span (keeping `assignmentKeys` as its key view) and export the blocklist for the editor; no loader behavior change.
- `docs/settings.md`: the Environment files section describes the optional extension's Settings section and the edit rules.
- `docs/architecture/core-and-extensions.md`: record that `env` edits the files and the host owns the environment layer and its reload.
- `extensions/settings/README.md`: the section list names Environment variables.
- `README.md`, `AGENTS.md`: the Settings section list names Environment variables.

**Related tasks:** ULT-191 (In progress) owns the env files and the live reload that this section edits. ULT-200 (Done) moved Secrets into the Settings page; this section copies its pattern. ULT-195 (Done) settled the prompt guidance, which stays unchanged.

### Decisions

1. The section shows key/value rows in a User group and a Project group, not a text file editor. [user]
2. The layers are two separate groups; each has its own header, path, scope and Add button. [user]
3. With the project's setup not trusted, the Project group is hidden, and one muted line names the project env path and opens the Extensions section. [user]
4. Values show as written, including `${NAME}`: no secret state, no Insert secret control and no check of `${NAME}` before saving. [user]
5. A row edit keeps the rest of the file: only that variable's assignment line changes; comments, blank lines, an `export` prefix on that line, the quoting of untouched lines and every other line stay. Add appends one line; Delete removes that variable's assignment. [user]
6. The system prompt stays unchanged. [user]
7. `env` is an optional extension, not core tier. [user]
8. Add or Edit refuses to save a blocked key with an inline message; an existing blocked row stays listed and can be deleted. [user]

### Choices I made

- The section title is `Environment variables` and its id is `env`; the page's existing title order puts it after Extensions and before Secrets.
- The closed row reads the visible layer counts: `2 user · 2 project`, omits a layer with no variables, reads `none set` when none has variables, and shows no summary until the list loads.
- Rows show in file order.
- Edit keeps the key fixed and edits the value; a rename is Delete then Add. Reason: the Secrets Replace form does this, and it removes a second key-conflict path.
- Add checks a non-empty key against `^[A-Za-z_][A-Za-z0-9_]*$`. A malformed key reads `Start with a letter or _; use only A–Z, a–z, 0–9 and _`; a key that is already in that layer reads `<KEY> is already in this file; use Edit`. Both show inline and call no action. The value may be empty.
- `set` refuses a blocked key with `PATH is blocked; use PATH_PREPEND or PATH_APPEND` for `PATH` and `<KEY> is blocked; the loader ignores it` for the other blocked keys. The web form shows the action's message inline. Reason: the loader's blocklist stays the one rule, and `set` is the one check both Add and Edit reach.
- Delete asks `Delete this variable?` in the row, with focus on Cancel, as Secrets does. Reason: reuse the existing confirmation pattern.
- One row per key sits at the position of its last assignment and shows the last value; an edit changes the last assignment and Delete removes every assignment of that key. Reason: `parseEnv` takes the last value for a duplicate key.
- A save writes the file atomically (temp file then rename), creates the `.ultimate` folder and the file when missing, and quotes a value with the quote style that the parser reads back as the same value. A value that no quote style can hold (one with `'`, `"` and a backtick) fails with `This value cannot be written to a .env file`. Reason: the watcher never reads a partial file, and untouched lines keep their quoting.
- `set` and `delete` check the layer (`user` or `project`) and the key against the form rule; `set` also checks that the value is a string. Invalid input fails with `Layer must be user or project`, the form's key message, or `Value must be a string`, and writes nothing.
- `set` and `delete` refuse the project layer while the project's setup is not trusted, with `This project's setup is not trusted`. Reason: the trust decision is the server's rule; the hidden group is only the UI.
- The section reads the list again after a save or delete and when the project's setup decision changes. Reason: a trust change in Extensions changes which group shows. A failed `list` shows its message inline instead of rows.
- No palette command. Reason: the user asked for a section; the Settings page is its entry.

### Acceptance criteria

1. The `env` extension is optional (not core, enabled by default) and supplies a Settings section with id `env` and title `Environment variables` through the `settings.section` web point, and declares no command. Check: one fast test in `extensions/env/` over the extension info and the facet: the extension list shows `env` enabled with `core` false, its provider returns `{ id: 'env', title: 'Environment variables', ... }`, and it has no commands.
2. The closed row reads the visible layer counts: `2 user · 2 project` when both layers have variables, `2 user` when only the user layer has variables, `2 project` when only the project layer has variables, `none set` when neither has variables, and no summary until the list loads. Check: one fast test in `extensions/env/` that reads the section hook with stubbed list data for those five cases.
3. The open section shows the top note (which names `~/.ultimate/env`, the trusted project's `.ultimate/env` and `${SECRET_NAME}`), the User environment group (`~/.ultimate/env`, `every project`), and the trusted Project environment group (the project path that `list` returns, shown in full, and `trusted`) as two separate groups, each with its Add button; each row shows the key, the value, Edit and Delete; a project row whose key is also in the user group reads `overrides the user value`. Check: one fast test in `extensions/env/` that renders the body with stubbed list data and asserts the note, group names, paths, scope words, rows and override text.
4. With the project's setup not trusted, the open section hides the Project environment group and shows one muted line that names the project env path from `list` in full, says it applies when this project's setup is trusted, and has a button that opens the Settings page at the Extensions section. When the project's decision changes to trusted, the list reads again and the Project environment group and its rows show. Check: one fast test in `extensions/env/` that renders the body with untrusted data (no project rows, the line text, and a click that sets the settings surface with `extensions` open), then changes the stubbed project decision to trusted and asserts the list read and the group with its rows.
5. Clicking Add in a layer group opens a key field and a value field in that group; saving a valid key calls `env.set` with `{ layer, key, value }` and reads the list again; Escape closes the form without a call. Check: one fast test in `extensions/env/` that renders the body with stubbed list data and stubbed action, clicks Add, fills the fields, saves, asserts the action arguments and the list read, and asserts Escape closes without a call.
6. An empty or malformed key shows `Start with a letter or _; use only A–Z, a–z, 0–9 and _`, and a key that already exists in that layer shows `<KEY> is already in this file; use Edit`; both show inline and call no action. Check: one fast test in `extensions/env/` that renders the Add form and tries those three keys.
7. Edit opens a value field in the row with the key fixed; saving calls `env.set` with `{ layer, key, value }` and reads the list again, and the row shows the new value; Escape closes without a call. Check: one fast test in `extensions/env/` that renders the body with stubbed data, clicks Edit, saves a new value, asserts the action arguments and the new row value, and asserts Escape closes without a call.
8. Delete shows `Delete this variable?` in the row with focus on Cancel; Cancel closes it without a call; confirming calls `env.delete` with `{ layer, key }`, reads the list again and the row is gone. Check: one fast test in `extensions/env/` that renders the body, clicks Delete, asserts the question and the focus on Cancel, clicks Cancel (no call), then opens it again and confirms, asserting the action arguments, the list read and the missing row.
9. A failed `env.set`, `env.delete` or `env.list` shows the action's message inline in the form, row or body; a failed `set` or `delete` keeps its row. Check: one fast test in `extensions/env/` with stubbed actions that reject: `set` with `PATH is blocked; use PATH_PREPEND or PATH_APPEND`, `delete` with its message, and `list` with its message.
10. `env.set` refuses a key in the loader's blocklist with `PATH is blocked; use PATH_PREPEND or PATH_APPEND` for `PATH` and `<KEY> is blocked; the loader ignores it` for another blocked key, and leaves the file unchanged. An existing blocked row lists like any row and Delete removes it. Check: one fast test over the `set`, `list` and `delete` actions with a temporary file that holds a blocked key.
11. `env.list` returns both layer paths, whether the project is trusted (`false` without `projectAccess`), the user rows from `<userHome>/.ultimate/env`, and the project rows from `<project>/.ultimate/env` only while the project is trusted; each row's value is the `parseEnv` value before `${NAME}` resolution; a key that appears more than once shows one row, at the position of its last assignment, with the last value. Check: one fast test over the `list` action with temporary files and a stub project trust: untrusted returns the `false` flag and no project rows, trusted returns both layers' rows, a quoted value decodes without `${NAME}` resolution, and a duplicate key shows once at its last assignment with the last value.
12. `env.set` checks its input before it writes: the layer must be `user` or `project` (`Layer must be user or project`), the key must match the form rule (its message), and the value must be a string (`Value must be a string`); an invalid call writes nothing. A valid call writes the chosen layer's file: it creates the `.ultimate` folder and the file when missing and appends a new key as `KEY=value` at the end; for an existing key it rewrites only the last assignment as a whole (including a quoted value that spans lines), keeps an `export ` prefix on that line, and keeps comments, blank lines, other assignments and their quoting unchanged; a value with spaces, `#`, quotes, a backslash or a newline is quoted with the style that the env loader reads back as the same value, and a value that no quote style can hold (one with `'`, `"` and a backtick) fails with `This value cannot be written to a .env file` and writes nothing. Check: one fast test over the `set` action with temporary user and project folders and file contents.
13. `env.delete` checks the layer and the key with the same rules as `set`, removes every assignment of the key from the chosen layer's file and keeps comments, blank lines and other assignments; a key that is not in the file leaves the file unchanged. Check: one fast test over the `delete` action with temporary files.
14. `env.set` and `env.delete` are user-only actions, and a project-layer call while the project's setup is not trusted fails with `This project's setup is not trusted` and leaves the project file unchanged. Check: one fast test over the action module: `userActions` names `set` and `delete` and not `list`, and a project-layer `set` and `delete` with an untrusted project throw that message and leave the file unchanged.
15. The env layer keeps today's behavior: both files load and reload as before under trust, the blocklist, `${NAME}` references and the `PATH` keys. Check: the existing fast tests of the env layer pass unchanged before and after the change.
16. The file `env.set` writes is read back by the env loader: after `env.set` writes the user file, a reload of the env controller puts the new value in `process.env`. Check: one fast test in `extensions/env/` that starts the env controller with a temporary user home, runs the `set` action, calls the controller's reload, and asserts `process.env` holds the new value.
17. The closed row, the open section, the untrusted-project state and the open section at 390 px match the approved mocks: the closed row reads `2 user · 2 project`; the open section shows the top note, the two group headers with their paths (the user path as `~/.ultimate/env`, the project path in full) and scope words, the rows with values, the override text and the Add, Edit and Delete controls; the untrusted state shows the muted project line with `Open Extensions`; and at 390 px the group headers stay readable and no row is cut off. Check: screenshots of the branch's Settings page in those states next to the attached images `env-section-closed.png`, `env-section-open.png`, `env-section-untrusted.png` and `env-section-open-phone.png`.
18. The documents state the section and its rules: `docs/settings.md` (Environment files) describes the optional `env` extension's Environment variables section, the two layer groups, the hidden Project group when untrusted, plain values with `${NAME}`, the kept lines on a row edit, blocked-key refusal, the user-only actions and that a save reloads live; `docs/architecture/core-and-extensions.md` records that `env` edits the files while the host owns the environment layer and reload; `extensions/env/README.md` describes the section, the actions, the edit rules and why `set` and `delete` are user-only; `extensions/settings/README.md`, `README.md` and `AGENTS.md` list Environment variables among the Settings sections. Check: read the named documents and confirm each fact.
19. The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.

### Refinement review

Two rounds of the independent `refinement-review` agent on the draft. No finding needs a post-landing check. Every criterion has evidence the branch can get before submission.

**Round 1 findings and results**

- Evidence: criterion 4 did not prove the list reads again when the project decision changes. Fixed: criterion 4 changes the stubbed project decision to trusted and asserts the list read and the group show.
- Evidence: criterion 14 called the controller reload by hand, so it did not prove the live watcher. Fixed: criterion 16 says the file `set` writes is read back by the loader; the existing watcher tests cover live reload.
- Evidence: the look criterion named no visible parts, and the mocks were not attached. Fixed: criterion 17 names the visible parts; the four mock images attach after approval.
- Documentation: no reason for core tier. User decision: `env` is an optional extension, on by default; criterion 1 checks the extension info (`core` false, enabled).
- Documentation: no reason for user-only `set`/`delete`. Fixed: Approach states it and criterion 18 checks `extensions/env/README.md`.
- Gap: blocked keys. User decision: refuse blocked keys in the form; criterion 10 and criterion 12 carry the messages; criterion 9 shows them inline.
- Gap: `list` needed a trust flag. Fixed: criterion 11 asserts the `trusted` flag; Approach states it.
- Gap: where trust is read. Fixed: Approach and criterion 11 use `host.projectAccess?.trusted() === true`, and `false` without `projectAccess`.
- Gap: duplicate key position, multi-line assignment replacement, newline quoting, `lib/env.ts` exports. Fixed: criteria 11 and 12, and the `lib/env.ts` line in Files.
- Too much: the literal `userActions` list in criterion 13. No change: `userActions` is the server's guard contract and extensions this session test it (for example `extensions/files`). Criterion 14 checks it with the untrusted refusal.
- Too much: exact key-error strings and the duplicate row-order line. Fixed: the duplicate row-order line left Choices; the key-error strings stay because the user sees them and criterion 6 asserts them.

**Round 2 findings and results**

- Evidence: criterion 9 stubbed only a failing `set`. Fixed: criterion 9 also stubs failing `delete` and `list`.
- Evidence: optional extension fact had no check. Fixed: criterion 1 reads the extension info.
- Documentation: possible conflict with the owner-of-data rule in `docs/architecture/patterns.md`. User decision: record the boundary in `docs/architecture/core-and-extensions.md` only; `patterns.md` stays unchanged (the user notes the host-layer pattern already exists).
- Gap: the mock shows the project path in full, not `<project>/.ultimate/env`. Fixed: criteria 3, 4 and 17 name the path `list` returns in full and the top note as in the mock.
- Gap: quoting rules. Fixed: criterion 12 uses the quote style that reads back the same value and refuses a value with `'`, `"` and a backtick with `This value cannot be written to a .env file`.
- Gap: action input validation. Fixed: criteria 12 and 13 check layer, key and value type with messages.
- Gap: what `list` returns as the value. Fixed: Approach and criterion 11 use the `parseEnv` value before `${NAME}` resolution.
- Gap: `lib/env.ts` needs an assignment span scan. Fixed: the Files line names the scan and the blocklist export.
- Gap: missing `projectAccess` and unreadable file. Fixed: Approach states `false` without `projectAccess` and an inline message when `list` fails; criterion 9 covers it.
- Too much: file names in the Files list. Fixed: it lists `extensions/env/` only.
- Too much: criterion 18 (the code review criterion). No change: the `refine-task` skill requires this exact last criterion for every task that changes source, and the landing audit checks it (now criterion 19).

**Documentation check**

- The optional extension boundary and the host-owned environment layer: `docs/architecture/core-and-extensions.md` and `docs/settings.md` in Files; criterion 18 checks both. User chose the architecture page only.
- The section, edit rules, blocked-key refusal, trust hiding, plain values and user-only actions: `docs/settings.md` and `extensions/env/README.md`; criterion 18.
- The Settings section lists: `extensions/settings/README.md`, `README.md`, `AGENTS.md`; criterion 18.
- No lasting decision needs a document outside the Files list.

Approved by the user on 2026-12-26 in #377286. Approved draft: Draft 1 (unapproved), #377286. The plan and criteria are the task fields; the full draft and two-round review report stay in the Draft 1 note.

Rejected:
- Rejected: a text area per env file, because the user chose key/value rows.
- Rejected: a read-only or editable Project group while the project's setup is not trusted, because the user chose to hide the group and show one muted line that opens Extensions.
- Rejected: showing secret state, an Insert secret control or checking `${NAME}` before saving, because the user chose plain values only.
- Rejected: rebuilding the file from the rows on save, because the user chose to keep the rest of the file.
- Rejected: a core-tier `env` extension, because the user chose an optional extension (the extension is UI only).
- Rejected: marking blocked keys as ignored in the row or allowing them with no marker, because the user chose to refuse blocked keys in the form.
- Rejected: naming the section in the system prompt, because the user chose to leave the prompt unchanged.
- Rejected: adding a sentence to `docs/architecture/patterns.md`, because the user chose to record the boundary in `docs/architecture/core-and-extensions.md` only (the host-layer pattern already exists).

Refinement review outcome for Draft 1 (two independent rounds):
- Round 1 evidence: criterion 4 did not prove the refetch on a project decision change. Fixed in criterion 4.
- Round 1 evidence: criterion 14 hand-reloaded the controller. Fixed in criterion 16 (states the loader reads the file `set` writes; existing watcher tests cover live reload).
- Round 1 evidence: the look criterion named no visible parts and mocks were unattached. Fixed in criterion 17; mocks attached.
- Round 1 documentation: no reason for core tier. User decision: optional extension, on by default; criterion 1 checks the extension info.
- Round 1 documentation: no reason for user-only actions. Fixed in Approach and criterion 18 (`extensions/env/README.md`).
- Round 1 gap: blocked keys. User decision: refuse blocked keys in the form; criteria 9, 10 and 12.
- Round 1 gap: `list` trust flag. Fixed in criterion 11.
- Round 1 gap: where trust is read. Fixed in Approach and criterion 11 (`host.projectAccess?.trusted() === true`, false without `projectAccess`).
- Round 1 gap: duplicate key position, multi-line assignment replacement, newline quoting, `lib/env.ts` exports. Fixed in criteria 11, 12 and the Files line.
- Round 1 excess: literal `userActions` list. No change: user-only guard contract, checked in criterion 14 (as in `extensions/files`).
- Round 1 excess: exact key messages and duplicate row-order line. Fixed: duplicate row-order line left Choices; key messages stay, checked in criterion 6.
- Round 2 evidence: criterion 9 stubbed only `set`. Fixed: criterion 9 also stubs failing `delete` and `list`.
- Round 2 evidence: optional extension had no check. Fixed in criterion 1.
- Round 2 documentation: possible conflict with the owner-of-data rule in `patterns.md`. User decision: record the boundary in `docs/architecture/core-and-extensions.md` only; `patterns.md` unchanged.
- Round 2 gap: project path shown in full and the top note. Fixed in criteria 3, 4 and 17.
- Round 2 gap: quoting rules and unrepresentable values. Fixed in criterion 12 and Choices (`This value cannot be written to a .env file`).
- Round 2 gap: action input validation. Fixed in criteria 12 and 13 with messages.
- Round 2 gap: what `list` returns as value. Fixed in Approach and criterion 11 (parsed value before `${NAME}` resolution).
- Round 2 gap: assignment span scan in `lib/env.ts`. Fixed in the Files line.
- Round 2 gap: missing `projectAccess` and unreadable file. Fixed in Approach and criterion 9.
- Round 2 excess: file names in the Files list. Fixed: lists `extensions/env/` only.
- Round 2 excess: the required last code-review criterion. No change: the refine-task skill requires it for every task that changes source (criterion 19).

Documentation check: the boundary, section rules and lists are in the Files list and checked by criterion 18. No lasting decision needs a document outside the Files list.

Implementation, 2026-12-26 (branch ultimate/2d418b-379226):
- Added the optional built-in extension extensions/env (refs.ts, server.ts, store.ts, web.tsx, README.md, tests) and extended lib/env.ts with the envAssignments scan and exported isBlockedEnvKey; no loader/reload behavior changed. Docs updated in docs/settings.md, docs/architecture/core-and-extensions.md, extensions/settings/README.md, README.md and AGENTS.md.
- Drift from the plan: none in behavior or scope. Test files add extensions/env/test/assignments.test.ts and .test/web/section.test.ts; tests serve the task so no Files-list approval was needed. The section reads the list again on the project decision through useAction's on option. Invalid non-object arguments fall through to their normal validation messages.
- Failing run at base: git archive 490b292b4 in /tmp/env-base plus extensions/env/test copied, then ./node_modules/.bin/vp test --run extensions/env/ failed: actions.test.ts cannot find ../refs.ts, section.test.ts cannot find ../../web.tsx, assignments.test.ts TypeError envAssignments is not a function (1 failed test, 2 failed suites; enablement only passed because the copied test folder itself looked like an extension folder). Existing env layer tests at base: ./node_modules/.bin/vp test --run test/env.test.ts test/env-reload.test.ts -> 2 files, 38 tests passed.
- Passing run: pnpm test --run extensions/env/ test/env.test.ts test/env-reload.test.ts -> 6 files, 57 tests passed. pnpm exec vp check --no-fmt extensions/env lib/env.ts -> no warnings, lint or type errors.
- Mutation run (final): node_modules/.bin/stryker run --mutate <changed lines of extensions/env/refs.ts, server.ts, store.ts, web.tsx, lib/env.ts> --testFiles extensions/env/test/actions.test.ts,assignments.test.ts,enablement.test.ts,web/section.test.ts,test/env.test.ts,test/env-reload.test.ts -> 100%: 442 killed, 0 survived, 0 no coverage, 28 ignored static/contract mutants. Ignored static mutants on changed lines: refs.ts actionRef strings (asserted by actions.test.ts is user-only... and section.test.ts supplies...), server.ts userActions array/strings (actions.test.ts is user-only...), actions object literal (actions.test.ts), store.ts KEY_RULE/KEY_MESSAGE regexes and string (actions.test.ts validates set input...), NEEDS_QUOTE regex (actions.test.ts validates set input...), web.tsx small/field class strings (section.test.ts shows note... and adds a variable...), KEY_RULE/KEY_MESSAGE regex/string (section.test.ts shows key rule...), facet provides object/array (section.test.ts supplies...). One equivalent ConditionalExpression survivor on input()'s typeof check was hand-applied at server.ts:24 (replacement if (args === null || false || Array.isArray(args))) and actions.test.ts passed; the check was then split and an undefined-argument case added, so the final run has no survivor.
- Acceptance evidence:
  1. enablement.test.ts "ships as a built-in optional extension, on by default and outside the core tier" (discoverExtensions env builtin enabled core undefined); web/section.test.ts "supplies the Environment variables section through settings.section and declares no command" (facets commands empty, provider returns id env/title Environment variables/body EnvBody).
  2. web/section.test.ts "reads the visible layer counts..." (2 user · 2 project, 2 user, 2 project, none set, no summary before list loads; untrusted counts visible layer only).
  3. web/section.test.ts "shows the note, both layer groups..." (note text, User/Project groups, ~/.ultimate/env, every project, full project path, trusted, rows/values, Edit/Delete, one override text on the matching project row).
  4. web/section.test.ts "hides the Project group while untrusted, opens Extensions, and reads again when the project becomes trusted" (untrusted line with full path, no Project group, Open Extensions sets settings surface and opens extensions; decision true causes reads=1 and group/rows show). "renders without system info..." also covers missing system info.
  5. web/section.test.ts "adds a variable in a layer group..." (Add opens Key/Value within the group; Save/Enter calls env.set {layer,key,value} and reads list; Escape closes with no call; project layer passes layer project; initial fields empty/spellcheck off/autocomplete off; composing key ignored).
  6. web/section.test.ts "shows the key rule and duplicate message inline for Add and calls no action" (empty/malformed show key message, duplicate shows <KEY> is already in this file; use Edit; actions empty).
  7. web/section.test.ts "edits a row value with its key fixed..." (Edit shows only Value for <key> prefilled, key fixed, Save/Enter calls env.set and reads, row shows new value, Escape closes with no call, project layer).
  8. web/section.test.ts "asks before delete with focus on Cancel..." (Delete this variable?, Cancel autoFocus/autofocus, Cancel no call/row kept, confirm calls env.delete {layer,key}, reads list, row gone; project layer).
  9. web/section.test.ts "shows failed set, delete and list messages inline..." (failed set/delete/list messages inline, rows kept, pending busy guards/spinners, retries clear errors and close, failed delete retry closes even when row stays).
  10. actions.test.ts "refuses blocked keys on set, lists an existing blocked row and deletes it" (PATH and other blocked keys messages, blocked row lists, delete removes, file unchanged).
  11. actions.test.ts "lists both paths, trust and each layer rows..." (userPath/projectPath/trusted, false without projectAccess, project rows only trusted, parseEnv values before reference syntax, duplicate key once at last assignment with last value, empty file [], unreadable error cause).
  12. actions.test.ts "validates set input, appends new keys, rewrites the last assignment and quotes values" (layer/key/value validation messages and no write; creates folder/file; appends; rewrites last assignment whole incl multiline; keeps export prefix/comments/blank lines/other quoting/inline comments/trailing spaces/tabs; quotes values and round-trips; refuses value with '/"/backtick; writes project layer; mode 0600).
  13. actions.test.ts "removes every assignment of a key..." (removes all duplicates including export, keeps comments/blank lines/multiline other rows; missing key unchanged incl mode; missing file unchanged; validation messages; project delete; returns key).
  14. actions.test.ts "is user-only for set and delete, and refuses the project layer while untrusted" (userActions ['set','delete'], not list; exact action refs; untrusted/false and missing projectAccess fail with This project's setup is not trusted and leave file; user layer still set/delete untrusted; default export name env).
  15. Existing tests unchanged pass at base and after: test/env.test.ts (16) and test/env-reload.test.ts (22).
  16. actions.test.ts "writes a file the env controller loads on its next reload" (createEnvController on temp homes, set writes file, reload updates process.env; delete reload clears).
  17. Screenshots attached as branch-env-section-closed.png, branch-env-section-open.png, branch-env-section-untrusted.png, branch-env-section-open-phone.png and branch-env-section-open-phone-bottom.png. Looked at each next to the approved mocks: closed row reads 2 user · 2 project; open shows top note, User/Project headers with ~/.ultimate/env and full project path, scopes every project/trusted, rows with values, override text on project OBSIDIAN_VAULT, Add/Edit/Delete controls; untrusted shows 2 user, muted full-path line and Open Extensions (click opened Extensions, no console errors); at 390 px group headers wrap title+Add then path+scope readably and rows/buttons fit without horizontal clipping. Live UI check on scratch server: added PREVIEW_TEST='hello world' (row/summary updated to 3 user · 2 project and file wrote quoted value), Delete asked with focus on Cancel, Cancel closed without call, confirm removed the row and restored the file; zero console errors.
  18. Docs checked: docs/settings.md Environment files (optional env section, groups, hidden Project when untrusted, plain reference-syntax values, kept lines, blocked-key refusal, user-only actions, live reload); docs/architecture/core-and-extensions.md host owns environment layer/reload while env edits files; extensions/env/README.md section/actions/edit rules/user-only reasons; extensions/settings/README.md, README.md, AGENTS.md list Environment variables.
  19. Code review pending before submit.

Review follow-up, 2026-12-26:
- Review, #381021, range 490b292b4..03424f81f: APPROVED
- [P2] Edit on a multi-line value silently removes its newlines, extensions/env/web.tsx:180: fixed in 03424f81f (textarea for values containing a newline, Enter inserts newline there, Escape closes, newlines saved unchanged; test "edits a multi-line value in a textarea and sends its newlines unchanged" failed on 8b4d1cb1c and passes at tip; passing run 6 files/58 tests, check clean, mutation 449 killed/0 survived/0 no coverage).
- [P3] A listed key that fails the form rule cannot be deleted from the section, extensions/env/store.ts:26: no change, criterion 13 requires the layer and key validation; documented in extensions/env/README.md ("A key in the file that does not match the form rule lists like any row but cannot be edited or deleted from the section; fix it in the file.").
Decisions: none (optional P3 user decision whether delete should accept any key it lists was left as approved criterion 13 states).

Screenshots for criterion 17 (branch ultimate/2d418b-379226, compared with the approved mocks env-section-closed.png, env-section-open.png, env-section-untrusted.png and env-section-open-phone.png):

- Closed row: ![branch closed Environment variables row](../assets/ULT-201/branch-env-section-closed.png)
- Open section: ![branch open Environment variables section](../assets/ULT-201/branch-env-section-open.png)
- Untrusted project: ![branch untrusted project state](../assets/ULT-201/branch-env-section-untrusted.png)
- Open section at 390 px: ![branch open Environment variables section at 390 px](../assets/ULT-201/branch-env-section-open-phone.png)
- Open section at 390 px, scrolled to the project rows: ![branch phone project rows at 390 px](../assets/ULT-201/branch-env-section-open-phone-bottom.png)

Review follow-up, #381021, range 03424f81f..ee000a21c: APPROVED
- Formatting only (vp fmt rewrapped five files: refs.ts, store.ts, web.tsx, test/actions.test.ts, test/web/section.test.ts); no logic, assertion or exported name changed. Passing: vp check extensions/env lib/env.ts clean (format, lint, type); 6 files/58 tests; mutation 449 killed/0 survived/0 no coverage.
- Whole range covered by reviews: 490b292b4..ee000a21c. No open P0-P2 finding. P3 documented; user decision on whether delete should accept any listed key remains optional.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-26T18:37:56Z

---

Landing audit #381172 checked 03424f8: blocked.
- Criterion 1: met. enablement.test.ts checks `env` as a built-in enabled extension with no core field; section.test.ts checks the `settings.section` provider returns id `env` and title `Environment variables` and that the facet declares no command. The commit message records 58 tests passed.
- Criterion 2: met. section.test.ts "reads the visible layer counts in the closed row and no summary before the list loads" checks `2 user · 2 project`, `2 user`, `2 project`, `none set` and the undefined summary.
- Criterion 3: met. section.test.ts "shows the note, both layer groups with paths and scopes, the rows and the override text" checks the note text, both group headers, `~/.ultimate/env`, `every project`, the full project path, `trusted`, the rows, Edit and Delete, the two Add buttons and one `overrides the user value` on the matching project row.
- Criterion 4: met. section.test.ts "hides the Project group while untrusted, opens Extensions, and reads again when the project becomes trusted" checks the muted full-path line, the missing Project group, the Open Extensions click that sets the settings surface with `extensions` open, and the new list read and group after the decision becomes trusted.
- Criterion 5: met. section.test.ts "adds a variable in a layer group..." checks the Key and Value fields inside the group, the `env.set` call with `{ layer, key, value }`, the list read, the Escape close with no call, and the project layer.
- Criterion 6: met. section.test.ts "shows the key rule and duplicate message inline for Add and calls no action" checks the empty key, the malformed key and the duplicate message `EXISTING_KEY is already in this file; use Edit` with no action call; actions.test.ts asserts the literal key-rule message.
- Criterion 7: met. section.test.ts "edits a row value with its key fixed, reads the list again, and closes on Escape without a call" checks the fixed key, the `env.set` arguments, the new row value, Escape with no call and the project layer.
- Criterion 8: met. section.test.ts "asks before delete with focus on Cancel, cancels without a call, and removes the row on confirm" checks `Delete this variable?`, focus on Cancel, the cancel with no call, the confirm `env.delete` call, the list read and the missing row.
- Criterion 9: met. section.test.ts "shows failed set, delete and list messages inline, guards a pending action, and closes on a retry" checks the inline message and the kept row for a failed set and a failed delete, and the inline message for a failed list.
- Criterion 10: met. actions.test.ts "refuses blocked keys on set, lists an existing blocked row and deletes it" checks both blocked-key messages, an unchanged file, the listed blocked row and its deletion.
- Criterion 11: met. actions.test.ts "lists both paths, trust and each layer rows..." checks `userPath`, `projectPath`, `trusted`, the `false` flag without `projectAccess`, project rows only while trusted, the `parseEnv` value of a quoted row and the reference string kept, and one duplicate row at its last assignment with the last value.
- Criterion 12: met. actions.test.ts "validates set input, appends new keys, rewrites the last assignment and quotes values" checks the three input messages with no write, the folder and file creation, the append, the whole last-assignment rewrite with a multi-line value, the kept export prefix, comments, blank lines and other quoting, the quoting round trip through `parseEnv`, and the refusal of a value with `'`, `"` and a backtick.
- Criterion 13: met. actions.test.ts "removes every assignment of a key and keeps every other line unchanged" checks the removal of all assignments, the kept lines, the untouched file and mode for a missing key, the missing file case and the layer and key messages.
- Criterion 14: met. actions.test.ts "is user-only for set and delete, and refuses the project layer while untrusted" checks `userActions` is `['set', 'delete']` and not `list`, and that project `set` and `delete` throw `This project's setup is not trusted` and leave the file unchanged.
- Criterion 15: met. The diff does not change `test/env.test.ts` or `test/env-reload.test.ts`. The commit message records 38 of those tests passing at base and the combined run of 58 tests passing at the tip.
- Criterion 16: met. actions.test.ts "writes a file the env controller loads on its next reload" runs `env.set`, calls the controller reload and asserts the new value in `process.env`, then checks that a delete clears it.
- Criterion 17: unmet. The task notes name the branch screenshots only in plain text. They hold no Markdown image link, so the notes do not carry the screenshot evidence this criterion asks for.
- Criterion 18: met. The diffs of `docs/settings.md`, `docs/architecture/core-and-extensions.md`, `extensions/env/README.md`, `extensions/settings/README.md`, `README.md` and `AGENTS.md` state each fact the criterion lists.
- Criterion 19: met. The notes hold `Review, #381021, range 490b292b4..03424f81f: APPROVED`, which ends at the tip. The P2 finding is `fixed in 03424f81f`, a commit in the range, and the P3 finding is `no change` with a reason.

---

author: landing-audit
created: 2026-12-26T18:41:42Z

---

Landing audit #381172 checked ee000a2: passed.
- Criterion 1: met. Audit #381172 checked commit 03424f81f. Commit ee000a21c only reformats refs.ts, store.ts, web.tsx and the tests without changing a value, and the recorded run after it gives 58 tests passed; the notes changed only by the review follow-up record and the screenshot links. enablement.test.ts and section.test.ts prove the optional extension info and the `settings.section` provider.
- Criterion 2: met. Audit #381172 checked commit 03424f81f. Commit ee000a21c is formatting only and the notes changed only by the review follow-up record and the screenshot links. section.test.ts checks the five closed-row cases and the missing summary before the list loads.
- Criterion 3: met. Audit #381172 checked commit 03424f81f. Commit ee000a21c rewraps the JSX note and the test lines without changing the rendered words or the asserted text, and the run after it gives 58 tests passed. section.test.ts checks the note, both groups, the paths, the scopes, the rows and the override text.
- Criterion 4: met. Audit #381172 checked commit 03424f81f. Commit ee000a21c is formatting only and the notes changed only by the review follow-up record and the screenshot links. section.test.ts checks the untrusted line, the Open Extensions click and the new read and group after the decision becomes trusted.
- Criterion 5: met. Audit #381172 checked commit 03424f81f. Commit ee000a21c is formatting only and the notes changed only by the review follow-up record and the screenshot links. section.test.ts checks the Add fields, the `env.set` arguments, the list read and the Escape close with no call.
- Criterion 6: met. Audit #381172 checked commit 03424f81f. Commit ee000a21c is formatting only and the notes changed only by the review follow-up record and the screenshot links. section.test.ts checks the empty key, the malformed key and the duplicate message with no action call.
- Criterion 7: met. Audit #381172 checked commit 03424f81f. Commit ee000a21c is formatting only and the notes changed only by the review follow-up record and the screenshot links. section.test.ts checks the fixed key, the `env.set` arguments, the new row value and the Escape close with no call.
- Criterion 8: met. Audit #381172 checked commit 03424f81f. Commit ee000a21c is formatting only and the notes changed only by the review follow-up record and the screenshot links. section.test.ts checks `Delete this variable?`, the focus on Cancel, the cancel, the confirm call, the list read and the missing row.
- Criterion 9: met. Audit #381172 checked commit 03424f81f. Commit ee000a21c is formatting only and the notes changed only by the review follow-up record and the screenshot links. section.test.ts checks the inline messages for a failed set, delete and list and the kept rows.
- Criterion 10: met. Audit #381172 checked commit 03424f81f. Commit ee000a21c rewraps the same assertions and keeps the same messages, and the run after it gives 58 tests passed. actions.test.ts checks both blocked-key messages, the unchanged file, the listed blocked row and its deletion.
- Criterion 11: met. Audit #381172 checked commit 03424f81f. Commit ee000a21c is formatting only and the notes changed only by the review follow-up record and the screenshot links. actions.test.ts checks both paths, the `trusted` flag, the `false` flag without `projectAccess`, the project rows only while trusted and the duplicate at its last assignment.
- Criterion 12: met. Audit #381172 checked commit 03424f81f. Commit ee000a21c only changes quote style and line wrapping in the same test literals, so each string keeps its value. actions.test.ts checks the input messages, the append, the whole last-assignment rewrite, the kept lines, the quoting round trip and the refusal of an unrepresentable value.
- Criterion 13: met. Audit #381172 checked commit 03424f81f. Commit ee000a21c only moves entries within the same invalid-input list and rewraps lines, so the same cases run with the same messages. actions.test.ts checks the removal of every assignment, the kept lines, the unchanged file for a missing key and the layer and key messages.
- Criterion 14: met. Audit #381172 checked commit 03424f81f. Commit ee000a21c rewraps the same assertions and the notes changed only by the review follow-up record and the screenshot links. actions.test.ts checks `userActions` is `['set', 'delete']` and the untrusted project refusal.
- Criterion 15: met. Audit #381172 checked commit 03424f81f. Neither commit changes `test/env.test.ts` or `test/env-reload.test.ts`, and the commit ee000a21c records 58 tests passed including those files.
- Criterion 16: met. Audit #381172 checked commit 03424f81f. Commit ee000a21c is formatting only and the run after it gives 58 tests passed. actions.test.ts runs `env.set`, calls the controller reload and asserts the value in `process.env`.
- Criterion 17: met. Audit #381172 checked commit 03424f81f and found the screenshot links in the notes, and I opened each image. Commit ee000a21c rewraps the note JSX without changing its rendered words, so the images still show the tip.
- Criterion 18: met. Audit #381172 checked commit 03424f81f. Neither commit changes a document, and the notes changed only by the review follow-up record and the screenshot links. The diffs of the six named documents state each fact the criterion lists.
- Criterion 19: met. Checked again because the tip moved to ee000a21c. The notes hold `Review follow-up, #381021, range 03424f81f..ee000a21c: APPROVED`, so the reviewed ranges end at the tip. The P2 finding is fixed in 03424f81f, which is in the range from the target to the tip, and the P3 finding gives a reason.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 4021f49ec75299960d3a3e0d3f86aa99618195d9 on ulti-agent-main (#24069), 4 commits.

The branch adds the optional `env` extension with the Environment variables Settings section, its user-only `list`, `set` and `delete` actions, the assignment span scan and blocklist export in `lib/env.ts`, and the documents. Fast tests, a mutation run and the code review prove criteria 1 to 16 and 18 to 19, and the notes hold the screenshot links for criterion 17. The last commit `ee000a21c` reformats the extension and its tests for `pnpm check` without a behavior change, and the review follow-up covers it. No landing or push has happened yet.
<!-- SECTION:FINAL_SUMMARY:END -->
