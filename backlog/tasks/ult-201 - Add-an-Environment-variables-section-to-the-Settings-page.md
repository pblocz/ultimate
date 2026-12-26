---
id: ULT-201
title: Add an Environment variables section to the Settings page
status: To refine
assignee: []
created_date: '2026-12-26T09:52:38Z'
updated_date: '2026-12-26T14:33:50Z'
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

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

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
<!-- SECTION:NOTES:END -->
