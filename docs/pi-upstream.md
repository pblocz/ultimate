## Borrowed from Pi

- `server/http.ts` — adapted HTTP dispatcher, not exported; prevents early provider stream termination. Unlike Pi's copy it does not call `undici.install()`: Node's built-in fetch already uses the global dispatcher and decodes compressed bodies through it. undici in package.json exists only for this file. Drop when Pi exports configureHttpDispatcher and applyHttpProxySettings; keep the MIT notice until then.
- `pnpm-workspace.yaml` — registers patches/@earendil-works__chord@1.12.0.patch, keeping numeric SGR colours that Chord's sanitizeOutput strips with the other escape sequences, and patches/@earendil-works__pi-durable@1.12.0.patch, adding transactional input-placement hooks, marking entries placed from input submissions (input: true) so extensions can distinguish requests from user-role writes, and adding Harness.hold()/release(), which keep the scheduler from starting task runs whatever resume() says, for the whole host or for one conversation (a held invocation parks as pending at its next phase boundary; abort handlers still run). The pi-durable patch also gives NodeExecutionEnv a spawn option, so processes start from `lib/spawn.ts`'s small helper process instead of forking the large host. Drop each patch when upstream ships the corresponding fix; pnpm errors when a versioned patch no longer matches.
- `extensions/messages/server.ts` — uses the same hook to place the line listing an agent's open questions to the user before the input that starts its run.
- `extensions/prompt/server.ts` — uses the same hook to place a "Build changed" note before the input that starts a run, keeping the build out of the cached system prompt.
- `extensions/conversations/server.ts` — uses the same hook to resume a concluded conversation in the commit that places its input.
- `extensions/setup/server.ts` — uses the same hook to place changed setup warnings before the primary agent's input, recording the note and its deduplication state in one commit.
- `extensions/models/server.ts` — uses the same hook to switch a conversation whose model lost its login before the run its input starts; the patch also routes a failed run's afterFailedRun "continue" boundary through it.
- `extensions/pause/server.ts` — uses the patched Harness.hold()/release() for the user's soft pause and the conversation-scoped hold of the kill switch. Drop the patch when Pi Durable ships a scheduler hold that covers both the host and one conversation.
- `extensions/coding-tools/diff.tsx` — internal untyped details.patch/details.diff formats drive the diff renderer. Drop when Pi exports structured diff rows for rendering.
- `extensions/prompt/server.ts` — tool guidance adapted from unexported prompt contributions, not Ultimate's personality. Drop when Pi exports buildSystemPromptSections and the per-tool system prompt contributions.
- `web/src/app/model.ts` — internal trailing <harness> text block duplicates diagnostics and is stripped for display. Drop when Pi exports a diagnostic-free tool-result content accessor.
- `web/src/sdk/format.ts` — copied formatTokens helper, not exported. Drop when Pi exports formatTokens.
- `web/src/sdk/events.ts` — adapted Pi event bus using browser-safe sets instead of node:events, with Pi's exported EventBus type and handler-error semantics. Drop when Pi ships a browser-safe bus.
- `extensions/coding-tools/web.tsx` — internal bash exit_code diagnostic message drives exitOf and untyped details.patch/details.diff drive Edit. Drop when Pi exports structured bash outcomes and structured diff rows for rendering.
- `extensions/coding-tools/server.ts` — wraps Pi Durable's bash tool; matches its timeout error message so a call that ran past the default limit still gets the tripwire message. 1.12.0 extends that message with the shell's exit code and run time when the shell exited before the deadline. Drop when Pi Durable exports structured timeout details.
- `server/tool-arguments.ts` — ends degenerate tool-call argument streams with an error worded to match pi-ai's retryable error pattern, so the generation retries it; ends a stream silent for the request's `timeoutMs` (pi-ai applies it only until response headers) with an error worded to miss that pattern, so watchdog's one visible retry replaces Pi's silent ones; and appends ` (Anthropic account quota exceeded)` to an Anthropic account-limit 429 (a rejected `anthropic-ratelimit-unified-*-status` header or the `enforced_spend_limit_reached` spend-cap code) because `quota exceeded` is in pi-ai's non-retryable error pattern, so the run fails without a retry or pause. Drop the wording when Pi Durable lets a stream mark its error retryable or non-retryable.
- `.ultimate/skills/measure-switch/copy-paused.ts` — writes a pause.state delta into a scratch database's document_revisions and advances durable_metadata.next_seq, relying on Pi Durable's SQLite schema and chord operation format. Drop when Pi exposes an offline document-update API.
- `extensions/subagents/server.ts` — internal ToolTaskInput.assistant locates the calling assistant for history forks. Drop when ToolExecutionApi exposes the calling assistant entry ID.
- `extensions/automations/providers/codemode.ts` — starts a `ToolTask` with a code-written assistant entry to run the action's codemode script without a model turn. Drop when Pi Durable exposes a way to run a tool call in a conversation without a model turn.
- `lib/skills.ts` — copies AgentSession's unexported _expandSkillCommand block format for /skill:name invocation and for a skill marked `always: true`. Drop when Pi exports the skill command expansion.

Choose the newest release of the Pi packages that was published more than seven days ago; a newer release is not usable yet. On a Pi upgrade, run `rg "Pi upstream:"` and recheck each marked item against the new version; `scripts/pi-upstream.ts` (part of `pnpm check`) checks that every tracked marker matches the installed package version and its path appears in this list, and the backticked path each entry starts with is tracked and contains a marker; backticks later in an entry are prose.
Delete copies and patches that Pi now exports or fixes, then update the remaining markers and this list after verification. Keep only the patches and copies that this repository's code uses; do not add a patch that serves a feature it does not have.

Run a Pi Durable storage check when a release changes the SQLite schema or the stored version of a task, document or entry. Record it in a section named with the release version. When neither changes, keep the latest check. To show that neither changed, record `diff -r` of `dist/storage` between the releases (without `*.map`), the stored versions of tasks, documents and entries, and the SQLite schema version in the task notes.

## Pi Durable 1.6.0 storage check

A disposable SQLite database from Pi 1.5.2 kept its conversation history, Telegram chat binding, and polling checkpoint under Pi 1.6.0. The new version also completed a pending input. Pi 1.5.2 reopened a copy of the upgraded database and read the recovered answer. SQLite `PRAGMA quick_check` passed at each stage.

This test did not need a backup for rollback. It did not test records for tools parked with `sleep` or `wait` in Pi 1.6.0. Keep a pre-upgrade backup for rollback.

## Pi Durable 1.7.0 storage check

1. Use a patched 1.6.0 harness with a faux model and a disposable SQLite database. Complete one turn, set a Telegram chat binding and polling offset, and close the harness with an input placed but not run.
2. Open the same database with a patched 1.7.0 harness. Compare the previous entry records and Telegram state. Complete the pending input once and advance the polling offset. Close the harness and make a SQLite backup.
3. Open the backup with a patched 1.6.0 harness in read-only mode. Compare the history, recovered answer, chat binding, and updated polling offset with the 1.7.0 state.
4. After each stage, use a read-only SQLite connection to run `PRAGMA quick_check`. Compare the schema version and the definitions in `sqlite_schema`.

All records matched the expected state. `PRAGMA quick_check` returned `ok` at all three stages. The schema stayed at version 2, and its definitions did not change.

Separate disposable databases confirmed that a signal-backed `sleep` and a child-task `wait` kept their checkpoints and resumed in both directions. Each harness used the tool return shape for its version. The check did not cover timer wakeups, cancellation, crash recovery, or live Telegram traffic. Keep a pre-upgrade backup for rollback.

## Pi Durable 1.9.0 storage check

1. Use a scratch install of patched 1.7.0 with a faux model and a disposable SQLite database. Complete one turn, set a Telegram chat binding (`telegram.bots`) and a polling offset (`telegram.polls`), write the root `pause.state` document, then hold the scheduler, place an input without running it, and close the harness.
2. Make a SQLite backup of the 1.7.0 database. Open the original with the patched 1.9.0 harness, compare the entries and the Telegram documents with the 1.7.0 state, and complete the pending input once. Advance the polling offset and close the harness. Copy the upgraded database and open the copy with the patched 1.7.0 harness.
3. At each stage, use a read-only SQLite connection to run `PRAGMA quick_check`, read `durable_schema.version`, and compare the `document_revisions` rows.

The schema moved from version 2 to 3, and stored indexed strings became plain text (`"pi.live"` became `pi.live`, and empty keys became empty strings). Every entry and both Telegram documents matched after the upgrade, and the pending input completed once with one answer. The polling offset advanced from 100 to 101. `PRAGMA quick_check` returned `ok` before the upgrade, after the 1.9.0 migration, after the pending input completed, and after close. The patched 1.7.0 harness refused the upgraded copy with `Error: SQLite schema version 3 is newer than supported version 2`, and opened the 1.7.0 backup. Rollback therefore restores the pre-upgrade backup. The check did not cover crash recovery during the migration or live Telegram traffic.

## Pi Durable 1.10.0 storage check

`dist/storage/` is identical between the previous release (1.9) and 1.10.0, so the SQLite schema stays at version 3. `pi.tool` moves from version 4 to 5, and its `migrate` reads older records.

1. Use a scratch install of the patched previous release with a faux model and a disposable SQLite database. Complete one turn, submit a second input whose model response calls a tool that parks on a signal, and close the harness while the `pi.tool` task sleeps. `PRAGMA quick_check` returns `ok`; the `pi.tool` record is version 4 and `sleeping`, and its parent `pi.generation` task is `waiting`.
2. Open the same database with the patched 1.10.0 harness. The five entries and the pending task state match: the `pi.tool` task (version 4) is still `sleeping`, and its parent is `waiting`. Deliver the signal. The pending work completes once: one new `pi.tool-result` entry with the tool output, one new `pi.assistant` entry, one faux model call, and no live task remains. The completed `pi.tool` record is now version 5. `PRAGMA quick_check` returns `ok`, and the schema stays at version 3.
3. Submit one more input under patched 1.10.0 so a new `pi.tool` call parks, and close while its record (version 5) sleeps. Copy the database and open the copy with the patched previous release. The task graph shows that `pi.tool` task as `sleeping` and blocked with `task_too_old`. `PRAGMA quick_check` returns `ok`.

The check did not cover crash recovery during the migration or live traffic from external tools.

## Searching Pi's code

The Pi packages live under `node_modules/@earendil-works/<pkg>` (pnpm symlinks). They ship type declarations and compiled JS, so start in the `.d.ts` files, whose doc comments carry the contracts.

| Package           | Types and compiled JS      | Also                                 |
| ----------------- | -------------------------- | ------------------------------------ |
| `pi-durable`      | `dist/*.d.ts`, `dist/*.js` | `README.md`, `CHANGELOG.md`          |
| `pi-ai`           | `dist/*.d.ts`, `dist/*.js` | `README.md`                          |
| `pi-coding-agent` | `dist/*.d.ts`, `dist/*.js` | `README.md`, `docs/`, `examples/`    |
| `chord`           | `dist/*.d.ts`, `dist/*.js` | `README.md`, `docs/`, `CHANGELOG.md` |
| `pi-schema`       | `dist/*.d.ts`, `dist/*.js` | `README.md`, `CHANGELOG.md`          |
| `pi-codemode`     | `dist/*.d.ts`, `dist/*.js` | `README.md`                          |
| `pi-mcp`          | `dist/*.d.ts`, `dist/*.js` | `README.md`, `CHANGELOG.md`          |

A search from the repository root skips them, because `node_modules` is gitignored and its entries are symlinks. Follow
symlinks, override the ignore files, and skip nested dependencies and source maps:

```bash
rg -L --no-ignore -g '!node_modules' -g '!*.map' -n '<term>' node_modules/@earendil-works
```

Narrow it to one package with `node_modules/@earendil-works/<pkg>`.

## Reference

- Pi Durable README and examples: `node_modules/@earendil-works/pi-durable/README.md`, upstream
  https://github.com/earendil-works/pi/tree/main/packages/durable
- The durable coding agent this host follows: https://github.com/earendil-works/pi/tree/main/packages/coding-agent/src/experimental/durable
