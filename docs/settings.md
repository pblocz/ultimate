## Discovery and settings

Discovery is clone built-ins, then user packages and `~/.ultimate/extensions/`, then project packages and
`<project>/.ultimate/extensions/`; later names replace earlier ones. `packages` in user and project settings lists
local folders, npm packages and Git repositories; Ultimate installs the missing ones at start and when the list
changes. See [where extensions live](extensions/places.md#packages).
Enabled extensions may ship `agents/` definitions, loaded as built-ins before user and project definitions or overlays.
Disabling the extension removes its definitions too.
Skills use [Agent Skills](https://agentskills.io) folders with a `SKILL.md`, as Pi loads them.
They load from enabled extensions' `skills/<name>/` folders, then the shown conversation's folder's `.pi/skills/`,
then `~/.ultimate/skills/`, and finally the trusted project's `.agents/skills/` and `.ultimate/skills/`.
A later skill replaces an earlier skill with the same name. An exception is a folder with the skill's name and
`SKILL.append.md` or `SKILL.prepend.md`, and no `SKILL.md`: it extends the earlier skill as an overlay.
Extension skills follow discovery order: built-in, user, project; names sort within each source.
Facet load priority does not change this order.
The installed application's top-level `skills/` folder no longer loads.
Disabling or removing an extension removes its skills from subsequent discovery, not from existing history. Every agent's
system prompt lists each skill's name, description and path after the project context, and the agent reads `SKILL.md`
when a task matches. `disable-model-invocation: true` leaves a skill out of that list. The persona editor's **Skills** field
can narrow the list. The expanded Agent card shows the listed skills. The user runs one with
`/skill:name request` in the composer or ⌘K → Run a skill: the server sends the skill's body in Pi's `<skill>` block
ahead of the request. The Info tab lists the skills of the shown conversation's folder, with their scope (`extension`,
`user`, or `project`), owner, overrides, overlay count and Pi's load warnings, and so does ⌘K → Run a skill; a read of a
`SKILL.md` shows as `skill <name>` in the transcript. Personal instructions load from `~/.ultimate/AGENTS.md`
(or `CLAUDE.md`) ahead of the project's, and the Info tab's Context files section lists the files the shown
conversation reads: the user's, the project's, then those of the folder it works in.
Pi's own `~/.pi/agent/skills/` and `~/.pi/agent/AGENTS.md` and the shared `~/.agents/skills/` are not read: they belong to other agents, so link a skill into `~/.ultimate/skills/` to use it here.

A folder in a later scope with an earlier skill's name and `SKILL.append.md` or `SKILL.prepend.md`, and no `SKILL.md`,
is an overlay: it extends the earlier skill instead of replacing it. The marker files are body text only, and other files
in the folder are ignored. The merged text is the base frontmatter, then the prepended text from each overlay in layer
order, then the base body, then the appended text in layer order; a blank line separates the parts. The base
`SKILL.md` keeps its frontmatter settings (`name`, `description`, `always`, `disable-model-invocation`). With at least
one overlay, `projectSkills()` writes a copy of the base skill folder under the runtime home's `skills/` folder, keyed
by its sources: a folder named after the skill with a `SKILL.md` holding the merged text and every supporting file of
the base, and a manifest beside it naming its source files. The skill's path, the system
prompt and `/skill:name` point to that copy, so relative references resolve in it; neither source folder changes. A
change to the base, to an overlay, or the removal of an overlay updates or removes the copy on the next load, with no
restart.

A marker file in a folder that also has `SKILL.md` has no effect and warns `<file name> is ignored: the folder has
SKILL.md`, with the marker file's path. An overlay extends only a `SKILL.md` folder skill; a loose `.md` skill file in a
layer root is not extended and gives the orphan warning. An overlay with no earlier skill of its name warns `An overlay
needs an earlier skill named <name>`, with the overlay folder's path. Warnings name the source files, not the merged copy. A skill row
keeps the base `SKILL.md` path, lists the marker file paths in `overlays` and shows `· overlays one` or `· overlays N`.
A later full `SKILL.md` replaces an overlaid skill and drops its overlays, with no warning.

`always: true` in a `SKILL.md` frontmatter sends the skill's whole body in the system prompt from the first turn. No
task has to match, and nobody types `/skill:`. The body takes context in every prompt of every conversation that lists
the skill, so mark short skills only. A missing mark or `always: false` keeps the skill on demand, and `/skill:name`
still expands for any skill.

An always skill is left out of the on-demand list, because its text is already present, and its body loads even for an
agent with no file reader tool. A skill in the working directory's `.pi/skills` lists and answers `/skill:` without
project trust, as before. Its `always` body requires trust for the project that owns the working directory. An
`always` body includes overlay text only from layers trusted for bodies: an untrusted `.pi/skills` overlay stays out of
the `always` body until trust, while the merged skill still lists and answers `/skill:` with its text. A base skill in
an untrusted `.pi/skills` has no `always` body at all.

The winner of an override decides: a later skill of the same name replaces the mark with its own. An overlay keeps the
base skill's frontmatter. The persona's
**Skills** field narrows the always bodies as it narrows the list, so an agent whose field omits the skill gets no body.
`disable-model-invocation: true` blocks automatic use, but `/skill:name` still works. The Info tab warns if a file sets
both flags to `true`.

The conversation header shows the skills that the recorded prompt contains. The `skills` section includes the body in
its token estimate. A mark takes effect on the next request. It does not require a restart.

In this container, built-in skills live below `/opt/ultimate/extensions/<owner>/skills/`.
Personal skills live in `data/.ultimate/skills/`, mounted at `/home/node/.ultimate/skills/`.
Workspace skills live in `data/workspace/.ultimate/skills/`, mounted at `/workspace/.ultimate/skills/`.
These are separate folders; the loader does not copy files between them. It writes merged skill copies only under the
runtime home's `skills/` folder.
The existing bundled skills belong to `backlog`, `coding-workflow`, `lineage`, `messages` and `self`, and follow those
extensions' enabled state.

Built-ins are on by default, including `web` (the browser channel and its loopback listener; off, nothing listens), `messages` (durable agent messages and @ultimate's messages to you), `questions` (answer cards for @ultimate's questions to the user), `lineage` (branches and notes between conversations), and `memory` (the project memory, its `memory` and `remember` tools, `forget`, the Memory surface and the landing distillation). The ones that need something of their own ship installed but off (`defaultOff` in `shared/extension-api.ts`): `cloud` (backups; your own backup Worker), `sounds` (notification sounds), `push`, `telegram` (messages through a Telegram bot), and `wire` (keeps each conversation's raw model requests and responses on disk; System's Wire tab). `memory` wants `subagents` and needs `conversations`; `lineage` and `workspaces` want `memory`, so `extensions.disable: ["memory"]` removes the memory tools, action, surface, landing distillation and compaction brief, while branches and landings keep working with no missing provider. The `recall` extension no longer exists. Settings that still name `recall` in `extensions.enable` or `extensions.disable` produce the unknown-extension notice. The **Extensions** section of the Settings page turns them on in user settings (`⌘K` → **Extensions…**). Settings layer defaults, `~/.ultimate/settings.json`, then `<project>/.ultimate/settings.json`:
`extensions.enable` and `extensions.disable` are name arrays, later layers win, and changes apply live without a
restart. User/project extension folders are on by default too; `disable` turns off any extension outside the core
tier, while a core-tier name (`subagents`, `messages`, `conversations`, …) is ignored with a notice. Unknown names
produce a notice. `onboarding` is a built-in outside the core tier and on by default: the Extensions switch or
`extensions.disable: ["onboarding"]` turns the first run off, with no Get ready dialog, no ⌘K **Get ready…** command
and no `status` or `firstRunDone` action. To skip only the automatic dialog on a machine whose user knows Ultimate,
set `"onboarding": false` in `~/.ultimate/settings.json` (the host reads this setting only from the user settings):
the first run does not open, while ⌘K
**Get ready…** and the Settings page's **Extensions** section stay available. The status line's **project setup**
reminder follows the project decision alone, so an undecided project shows it whatever these settings say.
Model families (⌘K Model families…, which
opens the Settings page at **Agents & model families**; `extensions/models/README.md`) are kept per project in `~/.ultimate/model-families.json`, with the most recently saved
ones as the start for projects without their own; a user's `.ultimate/settings.json` `modelFamilies` supplies defaults
below the recent and project layers. The project's `.ultimate/settings.json` `modelFamilies` is the team's default: it applies over that start, and a person's own families for the project apply over it. `summaryModel` (`"provider/id[:thinking]"`; project over user; a value that does not parse is ignored in its layer with one notice; without a valid value, the
summaries family's model, by default the tiny family's `openai-codex/gpt-6-luna:low`)
pins the model for automatic titles, summaries, reply summaries and feature labels. Set it in either file or with
the "Summary model…" command, and it applies to the next request. `instance.model`
(`"provider/id"`, project over user, default the previews family's model, the fast family's `openai-codex/gpt-6.1-sol`; `null` turns it off) is the one model every
agent in a preview (`instance start`) runs on; see `extensions/instance/README.md`.
`defaultDestination` supplies a fallback for background work that has no recipient. Set it in `~/.ultimate/settings.json` or in a trusted project's `.ultimate/settings.json`. The trusted project value takes precedence.

```json
{
  "defaultDestination": { "kind": "conversation", "address": "@neutral" }
}
```

Use the name of an existing resident definition, a conversation ID such as `12`, or `"#12"`. This setting does not select a model or change a conversation's persona. Without the setting, `supercoordinator` supplies its standing coordinator when enabled. An invalid setting reports a notice without falling back to another recipient. An automation that already has its recipients keeps them when the default changes.

`commitTrailers` (`true` or `false`; on unless `false`) removes the `Ultimate-Conversation` trailer from the commits Ultimate adds: commits made through the `bash` tool and the lander's merge commits. Set it in `~/.ultimate/settings.json` or in a trusted project's `.ultimate/settings.json`; the trusted project value overrides the user value. A value that is not a boolean is ignored in its layer, with one notice. The commit events, the Git state chip and the Git panel stay on. The settings files are read on each `bash` call and each landing, so a change needs no restart.

```json
{
  "commitTrailers": false
}
```

`webSearch.providers` lists the web search providers that `web_search` and `web_extract` try in order when a call omits `provider`. A call that names `provider` runs only that provider and overrides `webSearch.providers`, even when the list does not name it. `webSearch.searxng.url` sets the SearXNG base URL. Both keys apply without a restart, with the trusted project value over the user value. An invalid value in a layer is ignored with one notice, and the other layer or default applies. `webSearch.providers` defaults to `["searxng", "readability"]`; both IDs are built in. When `webSearch.searxng.url` is unset in both settings layers, the SearXNG provider reads `SEARXNG_BASE_URL`.

```json
{
  "webSearch": {
    "providers": ["searxng", "readability"],
    "searxng": { "url": "http://searxng:8080" }
  }
}
```

`extensions/web-search/README.md` describes the tools and the provider registry.

`cliPermissions` sets command rules for `bash` and `process run`, with one list for each level: `allow` runs the command, `soft` refuses it until the agent runs it again with `USER_APPROVED=1` directly before that command, and `hard` refuses it and tells the agent to call `request_permission`. An entry is a pattern string, or an object with `pattern` and an optional `message` string that the refusal adds. A pattern is a command pattern where `*` matches any characters. Built-in rules hold one hard rule, `sudo *`, so an unknown `sudo` command is refused by default. The permission card cannot save `"allow": ["sudo *"]`, because `sudo *` is in the default banned patterns; write `"allow": ["sudo *"]` in a settings file to turn the built-in rule off. A rule in a settings file at the same pattern wins over a built-in rule. The user settings file and the trusted project settings file apply together: the rules merge by precedence, where the most specific pattern wins and at equal specificity the project value wins over the user value, and the same pattern at two levels in one file takes the stricter level. An invalid entry is skipped with one notice naming the file and the entry, and the other entries still apply. `cli-permissions` exports `reloadOnSettings`, so a change applies without a restart. The **CLI permissions** section of the Settings page shows the rules, the banned patterns and the active 1-hour allowances.

`cliPermissions.banned` lists the patterns that a permanent rule cannot save, with the defaults `sudo *`, `sudo bash *`, `sudo bash -c *`, `sudo sh *`, `sudo sh -c *`, `sudo rm *`, `sudo rm -rf *` and `sudo su *`. A proposed pattern is banned when it is equal to or broader than an entry. A project value replaces the user value, and a user value replaces the defaults. An invalid value is ignored in its layer with one notice, and the other layer or the defaults apply.

On a permission card, "Always allow the pattern" adds the pattern to `cliPermissions.allow`, and "Add the pattern as a soft rule" adds it to `cliPermissions.soft`. The extension writes the rule to `<project>/.ultimate/settings.json` when the project's setup is trusted, otherwise to `~/.ultimate/settings.json`. A pattern that is already in the list is not added again.

```json
{
  "cliPermissions": {
    "allow": ["sudo systemctl status *"],
    "soft": ["sudo ln -sf * /usr/local/bin/*"],
    "hard": ["npm publish *", { "pattern": "pip install *", "message": "Use uv instead of pip." }],
    "banned": ["sudo *", "sudo rm -rf *"]
  }
}
```

`extensions/cli-permissions/README.md` describes the matching rules, the refusal texts, the precedence, the permission card, the allowances, the CLI permissions Settings section and the rules registry for extensions.

`traceRetention` sets the call trace limits in `<home>/trace.sqlite`: an object with optional `rows` and `days` fields. `rows` limits the number of rows kept (default 200,000), and `days` limits the row age in days (default 7). Both fields must be positive safe integers. Set it in `~/.ultimate/settings.json` or in a trusted project's `.ultimate/settings.json`; a valid trusted project value replaces the user value as a whole, and a field the winning object omits keeps its default. A value that is not an object with only `rows` and `days` is rejected in its layer with one notice, and the other layer or the defaults apply. The harness reads the setting when it prepares the harness, so a change, or a project that becomes trusted, applies at the next start.

```json
{
  "traceRetention": { "rows": 1500000, "days": 30 }
}
```

`remoteProjects` adds remote projects to the projects rail, the phone's Projects column and the picker. It is a flat object from project name to URL, for example `{"assist": "https://host:8443"}`, and is empty by default. Each value must be an `http:` or `https:` URL and is normalized to its origin; an entry with a blank name or another value is skipped with one notice naming its value. The `projects` extension reads the user settings file on each poll, so a change applies without restart. Only `~/.ultimate/settings.json` is read: a repository must not choose network destinations. [Projects](../extensions/projects/README.md) describes the remote rows.

Compaction thresholds come from Pi's settings (`~/.pi/agent/settings.json`, then `<project>/.pi/settings.json`,
key `compaction`: `enabled`, `reserveTokens`, `keepRecentTokens`) over Pi Durable's defaults (reserve 16k, keep 20k,
background compaction 32k below the blocking threshold), which suit a ~200k window. `server/harness.ts`
(`compactionProfile`) sets values by each model's context window: windows of 500k and of 1M or more keep more
recent context and start compacting in the background earlier. `compaction.modelOverrides` in those settings files, keyed by exact `"provider/modelId"` (fields
`reserveTokens`, `keepRecentTokens`, `backgroundTokens`, `enabled`), replaces them field by field. Pi's settings files
are read when the server starts.
`ULTIMATE_USER_HOME` selects Ultimate's user configuration; it does not redirect Pi credentials or change `HOME`.
`ULTIMATE_HOME` selects runtime state without changing configuration scopes or trust. Relative overrides resolve against
the launch directory; startup and maintenance commands share these rules. See [Workspace and state paths](running.md#workspace-and-state-paths).
A project's `isolates.worktree` sets its checkouts' `setup` commands and, optionally, where they live (`path`) and
how they are made and removed (`add`, `remove`); see `extensions/workspaces/README.md`.

A project's `folders` names the folders a branch can work in besides the project (`branch { path }`), and the settings of
a repository other than the project's. Each key is a folder: relative to the project root, absolute, or `~/`. Each entry
holds only `isolates` and `lander`, which replace the project's for that repository's checkouts and lander; `{}` gives
it no setup, no checks and no push. A folder outside the project root needs an entry for any branch; another repository
inside it (a submodule) needs one to be isolated and to land. An entry names a repository by its top folder; an entry
below a repository's top, or in the project's own repository, gives no settings. The project's settings guide every branch: a folder's own `.ultimate/`
is never read. The composer's Branch mode lists the project root and the `folders` keys that resolve to existing folders.
The file preview resolves a relative path against the first folder in order that holds a file: the conversation's
folder, the project root, then these listed folders in setting order. The preview needs that order because a message
can name a path of a configured folder outside the workspace. The Files panel offers these listed folders as roots of
its tree, after the conversation's folder and the project root.

```json
{
  "folders": {
    "src": {
      "isolates": { "worktree": { "setup": ["pnpm install --frozen-lockfile --prefer-offline"] } },
      "lander": {
        "checks": [{ "command": "pnpm check", "timeout": 120 }],
        "push": "origin",
        "queue": true
      }
    },
    "~/notes": {}
  }
}
```

`lander.checks` and `lander.push` are optional. `lander.queue` is on unless it is `false`, and it decides what a
commit that arrives on the target during the checks costs. On, the lander throws the attempt away and starts again on the
new tip, so every check runs again. Off, the lander merges the arrived commits into the merge it checked and lands that,
so no check runs again; a commit that conflicts with the submission leaves the target where it was.

This repository's `.ultimate/settings.json` holds its isolate setup,
lander checks and preview model.

A project can name the app it installs as and give it its own icons. `app.name` (a string, for example
`"Ultimate - my-app"`) is the web manifest's `name` and `short_name` and the page's home-screen title; the browser tab
still says `Ultimate`. `app.icon` is a string, the PNG's path inside the project. The extension resizes it for the
192×192 and 512×512 `any` manifest icons, the 512×512 maskable fallback, the 32×32 favicon and the 180×180 apple-touch
icon. `app.iconMaskable` is a string, the PNG's path inside the project for the 512×512 manifest icon with
`"purpose": "maskable"`; when it is unset or unusable, the maskable icon uses `app.icon`. Both paths are validated
inside the project, also through a link. A key is unset or unusable on its own: an absent or blank name, and an
absent, missing, non-PNG, undecodable or outside-the-project icon each keep the stock value, while the other keys
still apply. A usable `app.iconMaskable` without a usable `app.icon` keeps all icons stock. All keys go through the
gated `host.projectSettings()`, so they apply only once the project is chosen. Chrome reads them at install and at its
daily manifest update check, so a change reaches an installation that already exists only after that check and the
person's acceptance. `extensions/web/README.md` holds the details.

A project's `.ultimate/` applies only once it is chosen: its `extensions/`, the project `extensions` settings layer,
`agents/`, and `skills/` load only when the project decision is local. Decisions are kept per project path with Pi's
`ProjectTrustStore` in `~/.ultimate/trust.json`. The installation's project identity module (below) chooses that path; with
`project-git`'s module, a linked git worktree shares its main checkout's. Undecided behaves like global and is reported in system info
(`project.decision`). Every `.ultimate/settings.json` key (`defaultSurface`, `isolates`, …) goes through the gated
`host.projectSettings()`; the `extensions` extension reads the file only to show what choosing the project would bring. The
`extensions` extension asks once and its Extensions section changes the choice live. Resources you add to a
project's `.ultimate/` stay unloaded until that project is local; tests seed the decision in their temporary home.

## Environment files

At server start, before extensions load, Ultimate merges the user env file `~/.ultimate/env` and, for a trusted project, `<project>/.ultimate/env` into the server process environment. Every extension, command, automation, workspace command, server-side Git command, MCP server, build and preview inherits `process.env`, so they see the values. After startup, the server reloads the env files live when they change, without a restart. A project root `.env` is not read. The user path uses Ultimate's user home (`ULTIMATE_USER_HOME`, else the OS home), not `ULTIMATE_HOME`.

Both files use Node's `.env` syntax, parsed with `util.parseEnv`: comments, blank lines, `export`, single and double quotes, escapes and multiline quoted values. Lines that do not parse are ignored, and a duplicate key takes its last value. Node's parser does no expansion. Each value resolves `${NAME}` only, in the file's key order: from an earlier key in the same file, then from the server environment captured before loading, then from the Secrets section of the Settings page. Bare `$NAME` and `${NAME:-x}` stay literal. Text inserted by a reference is literal and is not expanded again. A self-reference does not resolve from its own file; it uses the server environment or the Secrets section of the Settings page, else the entry is skipped.

The user file applies in every project. A trusted project's file overrides the user file for the same keys, and both override the inherited server environment. The base environment keys are never deleted. An untrusted project's env file is ignored without a notice.

A blocked key is dropped with a warning that names the file and the key, and its inherited server value remains. The blocked keys are direct `PATH`, `HOME`, `SHELL`, `USER`, `LOGNAME`, `PWD`, `OLDPWD`, `SHLVL`, `IFS`, `NODE_ENV`, the core runtime names `ULTIMATE_HOME`, `ULTIMATE_USER_HOME`, `ULTIMATE_PROJECT`, `ULTIMATE_PORT`, `ULTIMATE_HOST`, `ULTIMATE_SUPERVISED`, `ULTIMATE_GENERATION`, `ULTIMATE_PREVIOUS_BUILD`, `ULTIMATE_INSTANCE_OWNER`, `ULTIMATE_NO_OPEN`, `ULTIMATE_PREPARE_TIMEOUT_MS`, `ULTIMATE_PUBLIC_URL`, and `GIT_CONFIG_COUNT`, `GIT_CONFIG_KEY_*`, `GIT_CONFIG_VALUE_*`. Extension-owned names stay allowed, including `ULTIMATE_BASH_TIMEOUT`, `ULTIMATE_CLOUD_*`, `ULTIMATE_PREVIEW_BRANCH` and `ULTIMATE_MODEL`.

Direct `PATH` is blocked. `PATH_PREPEND` and `PATH_APPEND` compose the effective `PATH`, split on `:` with empty segments dropped, as the prepend entries, the inherited `PATH`, then the append entries. Neither key is exported. If neither key has an entry, `PATH` stays unchanged.

An env file that cannot be read contributes no entries and reports an error that names the file. An entry whose `${NAME}` resolves nowhere is skipped with an error that names the file and the reference, and the other entries and the other file still apply. A disabled secret in the Secrets section resolves nowhere, so a reload after the user disables it removes the key from `process.env`. Notices never include a value, including a secret from the Secrets section of the Settings page.

The optional `env` extension (on by default) adds the **Environment variables** section to the Settings page (`⌘K` → Open settings). It lists both env files as key/value rows in two groups: **User environment** (`~/.ultimate/env`, `every project`) and **Project environment** (`<project>/.ultimate/env`, `trusted`). While the project's setup is not trusted, the Project group is hidden and one muted line names its path and has **Open Extensions**, which opens the Extensions section; no project rows are read. Rows show each `parseEnv` value as written, including `${NAME}` (no secret state and no resolution), in file order; a duplicate key shows once at its last assignment with the last value. **Add** and **Edit** write through the user-only `set` action: they create the `.ultimate` folder and file when missing, replace only the key's last assignment as a whole (including a quoted value that spans lines), keep an `export ` prefix, comments, blank lines and every other line unchanged, append a new key at the end, and quote a value that needs it so the loader reads it back unchanged. **Delete** removes every assignment of the key through the user-only `delete` action and keeps the other lines. `set` refuses a blocked key with `PATH is blocked; use PATH_PREPEND or PATH_APPEND` for `PATH` and `<KEY> is blocked; the loader ignores it` for another blocked key; an existing blocked row stays listed and can be deleted. Both actions validate the layer and key (`Layer must be user or project`, the form's key message) and, for `set`, that the value is a string; a project-layer call while the project's setup is not trusted fails with `This project's setup is not trusted` and leaves the file unchanged. A save writes atomically at the watched path, so the existing reload applies it to `process.env` without a restart; values already read and cached need a restart as above. The actions are user-only because agents already edit the env files directly as their instructions say. `extensions/env/README.md` describes the section's controls and errors.

After startup, the server watches `~/.ultimate/env`, `<project>/.ultimate/env`, `~/.ultimate/secrets.json` (the secret store behind the Secrets section of the Settings page) and `~/.ultimate/trust.json` (project trust), plus the project `.ultimate` folder when it appears. Creating, editing, removing or atomically replacing one of these files reloads the env layer and updates `process.env` without a restart. The server coalesces a burst of events over a short debounce, runs one follow-up reload when an event arrives during an active reload, and ignores unrelated file events. A release and reopen of the server harness keeps `process.env` unchanged while the process stays alive; closing the server stops the env watcher and cancels pending reload work.

Each reload uses the same syntax, precedence, trust check, blocklist and failure rules as startup. It rebuilds the layer from the base server environment captured before startup loading and applies only the keys the env layer owns: a key removed, skipped or blocked restores its base server value or leaves `process.env`, and keys the env files never set stay untouched. `PATH` is recomputed from the base `PATH` with the current `PATH_PREPEND` and `PATH_APPEND`; removing both keys restores the base `PATH`. An unresolved `${NAME}` skips only its row with an error, an unreadable env file contributes no entries with an error and drops its old values, and a blocked key drops with a warning while keeping its base value. There is no whole-environment rollback.

A reload whose effective values change reports one `info` notice, `Environment variables reloaded from the env files`, which the notices system shows as a toast and an Inbox item. A reload whose resulting effective layer equals the previous applied layer, such as a touch, a comment or a whitespace edit, reports no success notice. A warning or error that repeats on consecutive reloads reports once; after its condition clears and returns, it reports again. Notices never include a key or a value.

A preview inherits its parent's process environment and does not apply env files again or attach the env watcher: when `ULTIMATE_INSTANCE_OWNER` is set, the loader, watcher and reload requests do nothing.

New commands, tools, automations and readers that read `process.env` see the new values immediately. The reload updates only `process.env`, so values already read and cached by code or an extension in the running process keep the old value until a restart. The controller keeps the boot-time effective values of `PATH` and every key the env layer set, and compares them with the current effective values over the union of boot and current keys, so a key added after boot counts as a change. When these values differ, the `self.restart` status-line item shows `env vars changed · restart` with the environment tooltip (on a phone, `restart` alone); a restart clears the warning, and returning to the boot values clears it without a restart. When `coreStale` is also true, the existing `core changed · restart` label and core tooltip take precedence and the environment warning shows only after core is no longer stale. The server publishes the condition as `process.envChanged` in system info.

## Settings layers

Most settings that both the user and a project can set use the layered read in `lib/settings.ts` (`readLayeredSetting`). This is the default way to implement a setting that the user sets and a project overrides. The helper reads the trusted project's `.ultimate/settings.json` first, then `~/.ultimate/settings.json`. A valid project value applies over a valid user value. A value that the key's own parse function rejects counts as unset in its layer: the helper reports one notice for that layer and value while the server runs, then reads the next layer. When neither layer has a valid value, the key uses its default. Each extension keeps its own parse function. A key that needs another behavior can use another pattern, and the helper has two options: `stopAtRejected` stops at the layer that sets the key, so the user value does not apply (`defaultDestination` uses it, so an invalid value never routes work to another recipient), and `quiet` reports no notice when the caller reports the error instead (`instance.model` throws its own error).

Other settings patterns in use today:

- Merge the layers by a rule: `extensions.enable` and `extensions.disable` with `packages`, `mcpServers`, and `modelFamilies` combine the layers with their own rules; `cliPermissions` combines the rules of both files by pattern precedence, and `cliPermissions.banned` uses the layered read, where the project value replaces the user value and the user value replaces the defaults.
- Read one layer only: user only: `onboarding`, `watchdog`, `cloud`, `telegram.allow`, `remoteProjects` (a repository must not choose network destinations); project only: `app`, `backlog`, `isolates`, `lander`, `folders`, `trackedRepos`.
- Keep the setting in another file: Pi's `compaction` settings in `~/.pi/agent/settings.json` and `<project>/.pi/settings.json`, and `~/.ultimate/model-families.json` for `modelFamilies`.

## Project identity

`ultimate-startup.json` at the installation root names an optional project identity module:

```json
{ "projectIdentity": "extensions/project-git/worktree-identity.ts" }
```

The host loads the module once at startup, before trust. Its default export takes the project root's canonical path
and returns the canonical directory that keys project trust and saved presets. It returns a key, not a decision.
Project files never choose the module: the path must resolve inside the installation, also through symlinks. A
configured module that does not load, or a result that is not a canonical directory, fails startup or the decision
read with a clear error. Without the file, or without `projectIdentity`, the key is the project root itself.

The module is startup policy, so `extensions.disable` does not affect it. A change takes effect at the next start.
`project-git`'s module maps a registered linked worktree to its main checkout and returns every other directory as it
is.
