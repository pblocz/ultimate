Manage user-global secrets through metadata-only server actions, shared by every Ultimate project.

Values live in `~/.ultimate/secrets.json`, plaintext at 0600 in a 0700 directory, like Pi's `auth.json`. This is not a vault: the agent's shell runs as the same user and can access the file. Prompt guidance prevents accidental reading, not malicious access. Never include values in conversations, notices, documents, or logs.

The Secrets section of the Settings page (`⌘K` → **Secrets…**) uses `list`, `set { name, value }`, `delete { name }`, and the user-only `redact { name, redacted }` and `disable { name, disabled }`. Rotation means setting the same name again and keeps the `redacted` and `disabled` settings; deletion removes the entry and its fields. Results contain metadata only. Writes use atomic rename under a pid-owned lock shared across processes. Unsafe file permissions are refused; fix them with `chmod 600 ~/.ultimate/secrets.json`.

Other server facets import `readSecret(userHome, name)` from `lib/secrets.ts`. A user-only action of another extension that takes a secret from its own card writes it through `SecretsApi.set` (`api.ts`); never from an agent tool. `SecretsApi.set` refuses a disabled secret with an error that names it and keeps the stored value (see [Disabling a secret](#disabling-a-secret)). Declare required names through the server facet's `secrets` export. The store is independent of project state and `ULTIMATE_HOME`.

## Redaction

Every tool result passes through the `secrets` `afterTool` hook before Pi Durable commits it. The hook replaces each stored value in `output` text, `structuredOutput`, `details` and diagnostic messages with `[secret NAME]`; image parts stay unchanged. The call trace also replaces stored values in the error text it stores for a failed tool call, for an error result and for a thrown error.

The matcher replaces four forms of a stored value: the raw value, standard base64, base64url and the URL-encoded value. Every stored value whose `redacted` field is not `false` is replaced, whatever its length, also while the secret is disabled. A new or replaced secret applies to the next tool call with no restart and no wait.

An extension that shows or stores output outside a tool result calls `secretMatcher` from `lib/secrets.ts` on that output. `processes` does this for process output: the `status` and `output` actions, the running details of a `wait` call and the stored `processes.ended` entry hold `[secret NAME]` in place of a stored value (ULT-206.6). The `output.log` file on disk keeps the text the process printed.

Each entry in `~/.ultimate/secrets.json` may hold an optional `redacted` field. Its default is `true`; only `redacted: false` turns the redaction off for that secret. A missing field, `true`, or any other value means redacted, so an invalid value fails safe and is not refused. The setting affects the redaction of tool results, the call trace and process output: `readSecret` returns the value whatever the `redacted` field says. `redact { name, redacted }` writes `redacted: false` when off and removes the field when on, keeps the value and `updatedAt`, and fails for a name that is not stored. Delete removes the entry with its field, so a secret added again is redacted again. `list` returns `redacted` for each stored secret: `false` when off, `true` when the field is missing. The action is in `userActions` (`server.ts`), so only the user can change the field.

When `~/.ultimate/secrets.json` cannot be read, the result stays unchanged and the host reports a notice that names the problem. Work continues with no redaction.

Non-goals: the redaction does not change the live output that the `bash` card streams while a tool runs; the process card and the Tasks panel show redacted output while a process runs. It does not change model provider logins in `~/.ultimate/pi/agent/auth.json`, plain values in env files that do not come from the Secrets section, user messages, assistant text, inbound agent messages or notes. It does not find a value inside a larger encoded block, such as the base64 of `user:password`, or in a JSON-escaped form of a value that holds `"` or `\`.

## Disabling a secret

Each entry may also hold an optional `disabled` field. A missing field or `false` means enabled; any other value disables the secret, so an invalid value fails safe and is not refused. The value stays in the store. While a secret is disabled, every consumer reads it as missing:

- `readSecret` returns nothing, so extensions such as MCP, Telegram, push and cloud get no value;
- `${NAME}` in an env file does not resolve, and the env reload removes the key from `process.env`;
- `secretMetadata` leaves it out, so the setup check, the cloud join state and `untilSecretSet` notices see it as missing;
- an automation command that names it gets an empty value.

The redaction still covers a disabled value. A process or connection that already read the value, such as a running Telegram bot, a connected MCP server or a running bash process, keeps it until it restarts. There is no timer: the user disables and enables a secret by hand.

`disable { name, disabled }` writes `disabled: true` when off and removes the field when on, keeps the value and `updatedAt`, and fails for a name that is not stored. The action is in `userActions`, so an agent cannot enable a secret. The user's `set` (Replace) keeps a disabled secret disabled; `SecretsApi.set`, the write service for other extensions, refuses it, so push cannot replace a disabled VAPID key. Delete removes the entry with its field. `list` reads every stored secret through `storedSecrets` and returns `disabled` for each: `true` when disabled, `false` otherwise.

## Refusing calls against the store

`secrets` registers the check `secrets.store` in the `coding-tools` guard registry when it opens and removes it when it closes. It refuses a `bash` command, a `process run` command or a `read` call against `~/.ultimate/secrets.json`, also inside codemode. The refusal message names the Secrets section of the Settings page and the `${NAME}` reference in an env file, and tells the user which commands still work.

A Bash command is refused when one of its simple commands has a word that contains `.ultimate/secrets.json`, with `~`, `$HOME` or an absolute path, also inside quotes. The check allows the command when its first word, after any `NAME=value` words, is `chmod`, `ls` or `stat`, because the store's own error asks the user to run `chmod 600 ~/.ultimate/secrets.json`. A `read` is refused when the path, with `~` expanded and resolved against the call's working folder, is `<user home>/.ultimate/secrets.json`. Refusals are hard: every matching call is refused.

Non-goals: the check does not refuse whole-environment dumps (`env`, `printenv`, `export -p`, `declare -x`, `set`) or `/proc/<pid>/environ`, because the redaction already hides stored values. It does not guard `write` or `edit`, Pi's `auth.json`, `curl -v` or `set -x`. It reads words, not the meaning of a program, so it does not find the store behind a variable, a relative `secrets.json` after `cd ~/.ultimate`, or a read inside a script file.

## UI

The **Secrets** section of the Settings page (palette: `Secrets…`) lists every secret an enabled extension declares and every stored one, and adds your own. Its row reads `N set · M missing` (`none needed` with none listed; a declared secret supplied through a provider login counts as set). It reads `list` when it opens, after each save, switch change or delete, and when the enabled extensions change in system info.

- **Rows:** the name, the description, `needed by <extensions>` (or that no enabled extension needs it), a "Get a key" link for a declared `url`, and the status: `set · 5m ago` from `updatedAt`, `via <provider>`, or `missing`. A stored secret also shows two switches on the right of the action line, both on by default. "Enabled" turns the secret off for every consumer; while it is off, the name and the status dot are muted and a `disabled` marker in the warning color stands before `set · <time>`. "Redact value" controls the redaction of that value in tool results, the call trace and process output. When it is off, a `not redacted` marker in the warning color stands before `set · <time>`. A `missing` row, a `via <provider>` row and the "Add a secret" form show no switch. A click on a switch calls `disable` or `redact` at once, and a failure shows inline in the row.
- **Add or Replace:** a password field with a show toggle, Save and Cancel (Enter and Escape). The value lives only in that component's state, goes to `set`, and is cleared after the save; nothing reads it back. There is no `<form>` and the field is a one-time code, so browsers do not offer to save it as a password.
- **Add a secret:** the button beside the storage note, for a name no extension declares (a token your own scripts read). The same form with a name field first, upper-cased as you type and checked inline against `set`'s rule (`^[A-Z][A-Z0-9_]*$`); a name already listed points to its Replace. Saved, it lists like any stored secret.
- **Delete:** asks first, with focus on Cancel.
- **Errors:** inline, with the action's message.

While an enabled extension lacks a secret it declares, the `setup` status-line item warns, with an Add button that opens the section at it.

Other facets open the section at a row with `events.emit('secrets:open', { name })` from `@/sdk`, as setup's Add key does. Each save, switch change and delete emits `secrets:changed`.
