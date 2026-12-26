## Running the server

- `pnpm install`, then `pnpm start` runs the supervisor on Node 26. It owns the single-instance lock and the core process, and it listens on no port. Once the `web` extension of the core listens, the supervisor prints its URL, writes the port into `ultimate.lock`, and opens it as a Chrome app window (`http://ultimate.localhost:<port>`, a tab without a Chrome-family browser); `--no-open` or `ULTIMATE_NO_OPEN=1` disables opening.
- Run `pnpm add -g "$PWD"` once in the clone, then `cd ~/Projects/app && ultimate`. `ultimate [dir] [--host ADDRESS] [--port N] [--no-open]` starts in that project, or opens a window of it when it already runs; `pnpm start` in the clone uses the clone as the project.
- Project config belongs in `<project>/.ultimate/`: extensions, agents, skills, and optional `settings.json` (JSON object; `defaultSurface` selects the preferred surface). Discovery is built-in, user `~/.ultimate/`, then project config; later names win. User config is independent of `ULTIMATE_HOME`.
- Server facets can export `actions`, a map of async `(args, ctx)` functions callable from codemode with `ultimate.action(extension, action, args?)` or from the UI by `POST /api/extensions/:name/actions/:action` with `{ args, conversationId? }`, returning `{ result }`. `ctx` has `host`, optional `conversationId`, `signal`, and `exec(command, args, { cwd?, timeout? })`; exec uses the project cwd, no shell, a 1 MiB output cap and a maximum 30 second timeout.
- `pnpm dev` runs the core standalone; the `restart` tool requires `pnpm start`. It prints `Ultimate: <url>`, or `Ultimate: ready without a web endpoint` when the `web` extension is off.
- The core starts no listener. The optional `web` extension owns the HTTP listener, the browser API and the bundle ([its README](../extensions/web/README.md)); with it off, nothing listens, and other channels use `ChannelHost`.
- The browser gets a production bundle of `web/` and every enabled `web.tsx` (`extensions/web/bundle.ts`), built by `server/web-build.ts` in a child process into `<home>/web/<id>/` and served precompressed; the bundler's memory goes when that child exits. While a page is open, a change to a bundled source rebuilds it about 150 ms later (a build takes about 2 s) and the page reloads onto the new `system.web.id`, resuming its view and drafts (`web/src/sdk/resume.ts`). With no page open a change only marks the bundle stale, and the next page load builds it. A `web.tsx` that does not build is left out: its loader rejects with the build error, so its error card shows while the rest runs, and a notice names the file; any other build failure keeps the previous bundle and raises a notice. In the server process Vite only loads server facets (`ssrLoadModule`) and watches files: no browser dependency optimizing, no HMR socket.
- Call `restart` after editing `server/` or `shared/`, or after a landing that changed `patches/` or `pnpm-lock.yaml`, never for `web/`, `extensions/`, or `agents/`. `POST /api/restart` accepts the same swap; reconnect to events to observe the new generation. The supervisor type-checks and prepares a new child without storage, then waits for the old harness to close before opening the new one and resuming work. Failed checks/preparation keep the old child serving. The old child's web channel releases the port before the new one binds it, so a connection can fail during the handoff; pages reconnect and reload their saved state.
- The supervisor waits up to 60 seconds for each new core to report `prepared`. Set `ULTIMATE_PREPARE_TIMEOUT_MS` to a positive integer in milliseconds to change only this wait.
- A crashed child restarts with backoff. A failed boot counts as a failure, and so does a crash within 60 seconds of `ready`. After three failures in a row the supervisor logs the error (`supervisor.log` and its output), serves nothing, and retries on changes in `server/`, `shared/`, or `extensions/`.
- The server logs each remote origin that an installed extension registers with `host.access.allow` as `Ultimate: <origin> (remote)`, and logs again when it is no longer served; under the supervisor these are core log lines. The interactive dashboard also keeps the current remote origins at its top, with the local URL underneath, and updates them when remote access changes.
- The web channel binds `127.0.0.1` by default. `--host ADDRESS` overrides `ULTIMATE_HOST`; use `0.0.0.0` for all IPv4 interfaces. This changes only the listener, not the access rules. `--port` or `ULTIMATE_PORT` sets the port, otherwise the first core under the supervisor takes the first free port from `4747`. Every later core binds the same address and port. Wildcard addresses keep a loopback URL for the local browser; remote clients use the machine's address.
- `ULTIMATE_HOME` overrides state storage; the default is `<userHome>/.ultimate/projects/<basename>-<sha256(projectRoot) first 8 hex>/`. `ULTIMATE_USER_HOME` selects the Ultimate user home, else the OS home applies. Different projects can run concurrently, each its own dedicated process. Never run two storage owners on the same home. See [Workspace and state paths](#workspace-and-state-paths).
- `ULTIMATE_GENERATION` defaults to `1` and labels the process in system info.
- Pi's models, settings, and auth are shared with `~/.pi/agent`; the `models` extension logs in to providers.
- `pnpm check` checks format/lint/types; `pnpm test` runs the fast in-process tests with temporary homes (about 60 s today), each scripting its model responses on Pi's faux provider (`prepareHarness({ faux })`, test-only); `pnpm test:e2e` runs the `test/e2e` folders, the tests that spawn real supervisors and instances, on a scripted OpenAI-compatible endpoint (`test/e2e/scripted-model.ts`). The core's and integration tests are in `test/`, each extension's in `extensions/<name>/test/`; pass a path to run a part (`pnpm test extensions/<name>/`).
- UI and behaviour are verified on a preview: `instance start` runs a clean Ultimate with every agent on `instance.model` (default the previews family's model, `openai-codex/gpt-6.1-sol`; its own home; provider logins are read from `~/.pi/agent`, never copied). Its user config is a private copy in `<home>/user/.ultimate` (`ULTIMATE_USER_HOME`), taken at start with links resolved: settings, model families, agents, skills, trust, onboarding and secrets, so a preview's clicks never change the real `~/.ultimate`; user `extensions/` stays shared through a link. Seed it by prompting it as a user would, then look at it in a browser (the `verify-ui` skill has the checklist). It spends tokens; stop it when done.
- Restart flows need a supervised scratch server, since a preview runs `server/main.ts` without the
  supervisor and cannot restart. From the checkout under test, with the host's variables cleared (an agent's shell
  inherits the live server's `ULTIMATE_*`), on an empty user home so the real user extensions in `~/.ultimate` do
  not load into it:
  `H=$(mktemp -d); env $(env | grep -o '^ULTIMATE_[A-Z_]*' | sed 's/^/-u /') ULTIMATE_HOME=$H ULTIMATE_USER_HOME=$H/user pnpm start --port 4799 --no-open`.
  The home must be its own: never the project's default home, which is the live server's. Stop it and delete the scratch home when done.
  A state you cannot reach is reported as unverified, never faked by injecting entries.
- `tsconfig.swap.json` is the server-only type-check gate for swaps.
- `tsconfig.json` (server, tests, tooling) references `tsconfig.web.json` (browser: `web/src`, `extensions/**/*.tsx`).
  `pnpm check` type-checks both; with plain `tsc`, run `tsc -b`.
- The standalone server shuts down on SIGINT/SIGTERM; reopening resumes durable work. A supervised core ignores both
  and logs a warning: the supervisor stops it over IPC, so such a signal either reached the whole group while the
  service stops Ultimate, or came from outside (an agent's kill by port or name). Stop Ultimate through the supervisor (`pnpm start`'s process, or its service).
- Closing a server runs the extensions' release callbacks, then closes the Harness before disposing them, so work running at shutdown stays pending and resumes
  on the next open instead of faulting on a disposed extension.

## Environment files

At startup, before extensions load, the server loads `~/.ultimate/env` and, for a trusted project, `<project>/.ultimate/env` into its process environment. Extensions, commands, automations, workspace commands, server-side Git commands, MCP servers, builds and previews inherit the values. After startup, a change to the env files, the secret store or project trust reloads the layer live without a restart. A project root `.env` is not read. The full reference is in [Environment files](settings.md#environment-files).

Both files use Node's `.env` syntax (`util.parseEnv`). A `${NAME}` reference resolves from an earlier key in the same file, then the server environment captured before loading, then the Secrets section of the Settings page. Bare `$NAME` and `${NAME:-x}` stay literal. The user file applies in every project; a trusted project's file overrides it for the same keys, and both override the inherited server environment. An untrusted project's file is ignored without a notice.

Direct `PATH` is blocked. `PATH_PREPEND` and `PATH_APPEND` compose the inherited `PATH` as prepend, inherited, append, with empty segments dropped, and neither key is exported. Blocked keys are direct `PATH`, `HOME`, `SHELL`, `USER`, `LOGNAME`, `PWD`, `OLDPWD`, `SHLVL`, `IFS`, `NODE_ENV`, the core runtime `ULTIMATE_*` names (`ULTIMATE_HOME`, `ULTIMATE_USER_HOME`, `ULTIMATE_PROJECT`, `ULTIMATE_PORT`, `ULTIMATE_HOST`, `ULTIMATE_SUPERVISED`, `ULTIMATE_GENERATION`, `ULTIMATE_PREVIOUS_BUILD`, `ULTIMATE_INSTANCE_OWNER`, `ULTIMATE_NO_OPEN`, `ULTIMATE_PREPARE_TIMEOUT_MS`, `ULTIMATE_PUBLIC_URL`) and `GIT_CONFIG_COUNT`, `GIT_CONFIG_KEY_*`, `GIT_CONFIG_VALUE_*`. A blocked key is dropped with a warning naming the file and key, and its inherited value remains. Extension-owned names such as `ULTIMATE_BASH_TIMEOUT`, `ULTIMATE_CLOUD_*`, `ULTIMATE_PREVIEW_BRANCH` and `ULTIMATE_MODEL` are allowed.

The server watches `~/.ultimate/env`, `<project>/.ultimate/env`, `~/.ultimate/secrets.json` and `~/.ultimate/trust.json`, plus the project `.ultimate` folder when it appears, through the server watcher after startup. A creation, edit, removal or atomic replacement reloads the env layer without a restart: new commands and reads see the updated `process.env`; the reload updates only `process.env`, so values already cached by running code need a restart. The `self.restart` status-line item then shows `env vars changed · restart` (on a phone, `restart` alone) with the environment tooltip; a restart clears it, returning the effective values to boot clears it without a restart, and while `server/` or `shared/` also changed, the existing `core changed · restart` label and core tooltip take precedence. Bursts of events coalesce over a short debounce; an event during a reload runs one follow-up reload with the latest contents, and unrelated file events do not reload. Closing the server stops the env watcher and cancels pending reload work. The controller compares the current effective values of `PATH` and every key the env layer sets with its boot snapshot over the union of boot and current keys, so a key added after boot counts as a change and returning to the boot values clears it.

A reload follows the startup row and file rules: an unreadable env file reports an error naming the file and contributes no entries (its old values are restored or removed), an unresolved reference skips its row with an error while other rows and the other file apply, and a blocked key drops with a warning while its inherited value remains. A key removed, skipped or blocked restores its base server value or leaves `process.env`; removing `PATH_PREPEND` or `PATH_APPEND` restores the base `PATH`. There is no whole-environment rollback. A reload that changes effective values shows the `Environment variables reloaded from the env files` info notice; one that leaves the effective layer equal to the previous applied layer stays silent for success. Identical warnings or errors from consecutive reloads report once. Notices never contain a value. A preview inherits the parent process environment and does not attach the env watcher or apply env files again when `ULTIMATE_INSTANCE_OWNER` is set.

## Workspace and state paths

The workspace argument, user configuration, and runtime state have separate purposes:

| Path               | Selection                                                                          | Contents                                                                                                 |
| ------------------ | ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Workspace          | The existing CLI directory or server option, resolved with `realpath`.             | Shared files and trusted `.ultimate/` settings, extensions, definitions, and skills.                     |
| Ultimate user home | `HostOptions.userHome`, then `ULTIMATE_USER_HOME`, then `homedir()`.               | User `.ultimate/` configuration and resources.                                                           |
| Runtime home       | `HostOptions.home`, then `ULTIMATE_HOME`, then `projectHome(workspace, userHome)`. | SQLite state, locks, traces, indexes, generated web files, and merged skill copies with their manifests. |

`server/project.ts:runtimePaths` resolves relative user and runtime overrides against the launch working directory. The supervisor passes absolute paths to its child before the child changes directory. Direct startup, reset, and restore use the same rules. Empty explicit paths fail before writes.

A runtime home holds one state database, `<home>/state.sqlite`, with the call trace in `<home>/trace.sqlite` beside it. No option selects another database in the same home; see [One state database per project home](architecture/core-and-extensions.md#one-state-database-per-project-home).

Older versions could use the OS home despite `ULTIMATE_USER_HOME`, or resolve relative state beneath the workspace in the child. If either old location differs and contains state, startup and maintenance commands refuse before writes. The error names both paths. Set `ULTIMATE_HOME` to the intended absolute path; nothing moves automatically. An explicit absolute choice also resolves two existing copies.

These paths do not change Pi's credential directory or `HOME`. Reset and restore keep their existing backup location under the OS home's `.ultimate/backups`. Restore reads Ultimate cloud settings and secrets from the selected Ultimate user configuration.

State selection does not grant workspace trust. Discovery and model-preset scope rules stay unchanged, including linked-worktree sharing.

The installed application remains writable by its runtime user. Extension and web edits retain live reloads, and core edits retain the existing restart rules. A working directory is not a filesystem sandbox. In a container, edits to unmounted application files survive process restarts but not container recreation. Mounted workspace and state files persist.

## Starting fresh

`pnpm reset [dir] [--dry-run] [--yes]` starts a project's Ultimate from an empty state. It deletes nothing: `state.sqlite`, `trace.sqlite`, parked `state.stale-*` databases (each with its
`-wal`/`-shm`), `conversations.json`,
`previews.json` and `supervisor.log` move to
`~/.ultimate/backups/reset-<time>/<home>/`, and it prints that folder and the `mv` that restores it.

- Stop Ultimate first (`systemctl --user stop ultimate`); it refuses while the
  home's `ultimate.lock` or `storage.lock` is held, and holds both while it moves files.
- Kept: settings, secrets, logins, `project.json`, the lander checkout, worktrees and `ultimate/*` branches. It lists
  worktrees with uncommitted changes and branches not merged into the project's HEAD.
- It journals its progress in `<home>/reset.json`: an interrupted reset finishes into the same backup when run again,
  and `ultimate` refuses to start while the journal exists. `pnpm restore` uses the same journal
  (`extensions/cloud/README.md`).

`pnpm restore [name|key]` is its counterpart for cloud backups: it moves the same files into
`~/.ultimate/backups/restore-<time>/<home>/` and installs a backup in their place (see "Cloud backups" in
`extensions/cloud/README.md`).
