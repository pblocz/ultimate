CLI permissions: command rules with the levels allow, soft and hard for `bash`, `process run` and codemode, from the
user and project settings, optional extensions and built-in defaults, and the `request_permission` tool that asks the
user about a hard command.

## Check

`cli-permissions` is a core extension. When it opens, it reads the rules, the banned patterns and the allowances
document, and registers the check `cli-permissions` in the `coding-tools` guard registry (`ToolGuards` in
`extensions/coding-tools/api.ts`); when it closes, it removes the check. The check applies to every `bash` call and
every `process run` call, also nested in a codemode script. It does not check `read` calls or other tools. The guard
check receives `conversationId` and `callId` with the command, as part of the bash guard call.

The check is synchronous, so the extension reads the settings files when it opens and keeps the rules and allowances in
memory. It exports `reloadOnSettings`, so a change to either settings file reinstalls the extension and reads them
again. The allowances in memory follow the allowances document.

## Settings

Rules come from the `cliPermissions` key of `~/.ultimate/settings.json` and, when the project's setup is trusted,
`<project>/.ultimate/settings.json`. The key has one list for each level:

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

An entry is a pattern string, or an object with `pattern` and an optional `message` string that the refusal adds. A
pattern must not be empty. With no `cliPermissions` key, one built-in hard rule applies: `sudo *` refuses every `sudo`
command. Soft rules are not built in, because they would apply to every Ultimate user; write soft rules in a settings
file. A rule in a settings file with the same pattern wins over a built-in rule, so `"allow": ["sudo *"]` turns the
built-in rule off. The permission card cannot save that pattern: `sudo *` is in the default banned patterns, so the
card offers only "Allow once" and "No" for it.

Both settings files apply together; the key does not replace a whole layer. An invalid value or entry is skipped, and
the other entries still apply. The extension reports one notice for each invalid entry while the server runs, naming
the settings file and the entry.

`cliPermissions.banned` lists the patterns that a permanent rule cannot save. With no key the defaults are `sudo *`,
`sudo bash *`, `sudo bash -c *`, `sudo sh *`, `sudo sh -c *`, `sudo rm *`, `sudo rm -rf *` and `sudo su *`. A project
value replaces the user value, and a user value replaces the defaults. A proposed pattern is banned when it is equal to
or broader than a banned entry, such as `sudo *` or `s* *` against `sudo *`, and a narrower one is not.

## Matching

The guard gives each call as the word lists of its simple commands, one list for each command between operators such as
`&&`, `;` and `|`. The check reads each simple command as follows:

1. Skip leading shell keywords: `do`, `then`, `else`, `elif`, `if`, `while`, `until`, `!`, `{` and `time`, as the long-sleep check skips them.
2. Skip variable assignments (`NAME=value`).
3. Skip the wrappers `env`, `timeout`, `nohup`, `nice`, `time` and `xargs`, with their own options and the operands they take before the wrapped command: `timeout` takes a duration, `xargs` takes its options, and `env` can take assignments.
4. Match the first word of the command by its basename, so `/usr/bin/sudo` matches `sudo`. After `sudo`, skip the options `-n`, `-E`, `-H` and `-S`.

A pattern matches when its literal text matches the words, and `*` matches any characters, including spaces. Words
otherwise match whole: `sudo *` does not match `sudoers`, and `sudo apt-get *` does not match `sudo apt-getx`. A pattern
that ends in ` *` also matches the command when it has no more words: `sudo apt-get *` matches `sudo apt-get`.

## Levels and refusals

For each simple command, the check finds the matching rule that wins. A call with several commands takes its strictest
level: a hard command outranks a soft command, which outranks an allow rule or no matching rule.

- **allow**, or no matching rule: no refusal.
- **soft**: no refusal when `USER_APPROVED=1` stands directly before that simple command as a leading assignment. A
  marker before another command of the same call does not cover it, as in `USER_APPROVED=1 true && sudo y`. Otherwise
  the refusal is:

  ```text
  `<command>` needs the user's request (rule `<pattern>`, soft, <source>). If the user asked for this command, run it again as `USER_APPROVED=1 <command>`. If not, ask the user first.
  ```

- **hard**: refused, also with `USER_APPROVED=1` in front of the command, unless an active allowance of the calling
  conversation covers it. The refusal is:

  ```text
  `<command>` needs the user's permission (rule `<pattern>`, hard, <source>). Call `request_permission` with the command, a pattern that covers it, and the reason. In a subagent, report to your parent instead.
  ```

`<source>` is `project settings`, `user settings`, `built-in rules` or the name of the extension that registered the
rule. `<command>` is the simple command as written, without leading shell keywords. A rule's `message` is added at the
end of its refusal.

## Precedence

The most specific matching pattern wins: the pattern with the most literal characters, not counting `*`. At equal
specificity the source order is project settings, then user settings, then extensions, then built-in rules. The same
pattern at two levels in one source takes the stricter level.

## Permission request

An agent with a hard command calls `request_permission { command, patterns: [{ command, pattern }], reason }`, with one
entry for each hard command of the call and the pattern to remember for it. The tool refuses before any card when an
entry's command is not hard under the current rules, when its pattern does not cover its command, or when the call runs
in a Codemode script. A hard command of the call without an entry stays refused.

The tool posts one card through the shared park helper (`MessagesApi.park` in `messages`). The card shows in the asking
conversation's transcript, as the `ask_user` card does, and in the Inbox. Its Markdown text holds the
command, the reason, each proposed pattern and the rule that made the command hard. It has one choice question for each
entry:

- **Normal entry:** `Allow once`, `Allow the pattern for 1 hour`, `Always allow the pattern`, `Add the pattern as a soft
  rule` and `No`.
- **Banned pattern:** only `Allow once` and `No`.
- **Saved rule would not apply** (for example `npm publish *` or `npm *` against hard `npm publish *`): `Allow once`,
  `Allow the pattern for 1 hour` and `No`; the result tells the agent that a narrower pattern can be saved.

The card waits 24 hours by default and resumes after a restart through the park helper. In a subagent the card fails
with the `messages` refusal, which tells the subagent to report to its parent.

The answers work as follows:

- **Allow once:** the exact command, in the asking conversation, until one call uses it or one hour passes. An unused
  allowance ends after one hour. The first call that uses it records its call id; a replay of that same call id passes
  again, and other calls are refused.
- **Allow the pattern for 1 hour:** each matching command, in the asking conversation, until one hour passes. Another
  conversation is not covered.
- **Always allow the pattern / Add the pattern as a soft rule:** the pattern is added once to `cliPermissions.allow` or
  `cliPermissions.soft` with `updateSettings`, in `<project>/.ultimate/settings.json` when the project's setup is
  trusted, otherwise in `~/.ultimate/settings.json`. The settings reload applies it.
- **No, Dismiss, a timeout, a skipped or unmatched answer, or typed text:** the command stays refused. Typed text goes
  with the note. A timeout closes the card with `MessagesApi.dismiss`, so a late click cannot look effective.

The tool returns each entry's outcome and the user's note. The answers map by option label; a typed answer that is not
one of the offered labels counts as `No`.

Allowances live in one project-level document on conversation 1 (`cli-permissions.allowances`): the conversation, the
pattern or exact command, the end time, and for `Allow once` the call id that used it. The check reads the allowances
from memory; an `Allow once` use is recorded in memory first and the document is written after it.

## Extension rules

Optional extensions add soft or hard rules through the kind registry `cli-permissions.rules` (`CliPermissionRules` in
`api.ts`). An extension `need`s it, calls `register(name, rules)` in `host.onOpen` and calls the returned remover in
`host.onClose`. `name` is the source that a refusal shows, and it must be unique while registered. A rule has a
`pattern`, a `level` of `soft` or `hard`, and an optional `message`. Registering an allow rule throws: allow rules come
only from the user's settings, so an extension cannot switch off a rule.

The registry keeps its entries in a host resource, as the guard registry does. A reinstall of `cli-permissions` keeps
the rules of other extensions, and a server release empties the registry, after which each extension registers again in
its next `host.onOpen`.

## Settings section

The Settings page has the **CLI permissions** section (`web.tsx`, provider of the `settings.section` point in
`extensions/settings/ui.tsx`). It shows:

- **Active allowances**: only the active 1-hour (`pattern`) allowances that have not expired, each with the
  conversation reference (`ConversationRef` from `conversations`), the minutes left rounded up, an **End** button and
  the pattern under it. A click on the conversation opens it in the Agent surface. With none it shows `No active
  allowances.`. The list reads the allowances document on conversation 1 live, so an allowance appears and ends
  without a reload, and the minutes left and the summary update each minute.
- **Rules**: the rules by source in the groups Project (only when the project's setup is trusted), User, Extensions
  with the extension name on each row, and Built-in. Each row has its level tag and pattern; a rule's message shows
  under it. An empty group does not show, and invalid entries do not show.
- **Banned patterns**: the active patterns, and whether they come from the defaults, the user file or the project
  file.

The closed row shows `<n> rules · <m> active allowances`, with `1 active allowance` for one. **End** removes the
allowance at once, with no confirm step.

`refs.ts` defines the actions `list` and `end` and the document `AllowancesRef` that the section reads:

- `list` takes no arguments and returns the rules of each source with level, pattern, message and extension name, the
  banned patterns with their source, the two settings file paths and the trust flag. It reads the settings files again
  with the deduplication that the check uses, so it reports no second notice for an invalid entry. It is open to
  agents.
- `end { conversation, value }` removes that 1-hour pattern allowance from the allowance memory that the check reads
  and from the allowances document, and returns `{ ended }`. `ended` is false when the allowance was not there. It is a
  user-only action (`userActions`).

The section reads `list` again when `cli-permissions` reloads its settings, when the project decision changes and when
an extension is enabled or disabled.

## Non-goals

- No built-in soft rules.
- Do not let the user edit the pattern on the card: the note asks the agent for another pattern.
- Do not share an allowance between conversations, and do not add other durations.
- No check of `read` calls or other tools.
- No match inside a script file, `bash -c "..."`, `eval`, `$(...)`, or inside a wrapper's own string argument such as `env -S`.
- The check is not a security boundary against a hostile agent; the container is that boundary. It does not change the sudoers file, the `Dockerfile` or the entrypoint.
