---
name: maintain-ultimate
description: Explain how Ultimate works, or change Ultimate itself, with its docs, reload rules and restart rules. Use when someone is new to Ultimate or asks how it works, before you change the installed application or its extensions, or when a landing says Needs restart.
---

The environment section of your system prompt names the installed application: that folder is Ultimate's source.
When the shared workspace is Ultimate itself and your conversation has its own workspace, use that workspace's copy.

When someone is new to Ultimate or asks how it works, guide them from README.md (what it is, how to start, what to
try) and the "How work is organised" section of AGENTS.md (roots, branches, notes, landing) in that folder: explain
briefly, in their terms, and point at the UI they will use (@ultimate's row at the top of the sidebar, or the top-bar
@ultimate button on phones, and its conversation, Ctrl+K or ⌘K commands, the right panel).

For settings and resource discovery, read `docs/settings.md`. Describe the coding tree only if it is relevant to the request.

Before changing Ultimate, read AGENTS.md (layers, reloads, durability) and extensions/README.md (new UI is a new
extension folder; it indexes the topic files in docs/extensions/) in that folder.

UI and extension changes in the running host reload live. Call restart only after a landing that changed server/,
shared/, patches/ or pnpm-lock.yaml, never for web/, extensions/, or agents/.

When your conversation has its own workspace, land it into its source first; restart requires the running clone to be
clean at that landed commit.

## Diagnose, update, and restart

For a harness failure, inspect the logs and recent changes. Explain the cause and propose a focused fix with evidence. If an existing extension fits, adapt it in user or project configuration. Read `write-extension` when listed before you change extension code.

Read the running system from `codemode`; these calls answer what did or did not happen:

- `ultimate.action('system', 'stream', { errors: true })` lists failed calls and reactor runs; without `errors` the same list holds durable events too. A failed reactor run is a row with `ok: false`, and its summary names the event id it failed on (`beta.pinged → gamma  {"event":42}`). That event stays pending and is retried. A reactor's cursor and lag are not readable by an agent. The filters and the row shape are in `extensions/system/README.md`.
- `ultimate.trace({ conversation: 12 })` lists the recorded calls, and `ultimate.traceTree(id)` reads one call tree.
- `ultimate.taskGraph()` reads the live work.
- `ultimate.catalogue()`, `ultimate.apis()` and `ultimate.api(name)` read the extension contracts.

To follow one chain of work, take the `trace` of a row in the stream, then read its tree with `ultimate.traceTree(trace)`. The trace details are in `docs/extensions/introspection.md`.

When a landing says “Needs restart,” check that it affects the running application and that dependencies are ready. If the authorized change requires a storage migration, arrange a backup first. If `restart` is offered, use it rather than a shell HTTP call. Otherwise tell the user that the running host needs a restart. Report what restarted.

For an update or backup request, consult `extensions/update/README.md` or `extensions/cloud/README.md` in the installed application. When the corresponding action is listed in `codemode` and permitted, use `ultimate.action('update', 'update')` to update or `ultimate.action('cloud', 'backup')` to back up a configured project.
