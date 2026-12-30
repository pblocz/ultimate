CLI permissions: command rules with the levels allow, soft and hard for `bash`, `process run` and codemode, from the user and project settings, optional extensions and built-in defaults.

## Check

`cli-permissions` is a core extension. When it opens, it reads the rules and registers the check `cli-permissions` in the `coding-tools` guard registry (`ToolGuards` in `extensions/coding-tools/api.ts`); when it closes, it removes the check. The check applies to every `bash` call and every `process run` call, also nested in a codemode script. It does not check `read` calls or other tools. The guard check receives `conversationId` and `callId` with the command, as part of the bash guard call.

The check is synchronous, so the extension reads the rules of the settings files when it opens and keeps them in memory. It exports `reloadOnSettings`, so a change to either settings file reinstalls the extension and reads them again.

## Settings

Rules come from the `cliPermissions` key of `~/.ultimate/settings.json` and, when the project's setup is trusted, `<project>/.ultimate/settings.json`. The key has one list for each level:

```json
{
  "cliPermissions": {
    "allow": ["sudo systemctl status *"],
    "soft": ["sudo ln -sf * /usr/local/bin/*"],
    "hard": ["npm publish *", { "pattern": "pip install *", "message": "Use uv instead of pip." }]
  }
}
```

An entry is a pattern string, or an object with `pattern` and an optional `message` string that the refusal adds. A pattern must not be empty. The default is no rules, so nothing is refused.

Both settings files apply together; the key does not replace a whole layer. An invalid value or entry is skipped, and the other entries still apply. The extension reports one notice for each invalid entry while the server runs, naming the settings file and the entry.

## Matching

The guard gives each call as the word lists of its simple commands, one list for each command between operators such as `&&`, `;` and `|`. The check reads each simple command as follows:

1. Skip leading shell keywords: `do`, `then`, `else`, `elif`, `if`, `while`, `until`, `!`, `{` and `time`, as the long-sleep check skips them.
2. Skip variable assignments (`NAME=value`).
3. Skip the wrappers `env`, `timeout`, `nohup`, `nice`, `time` and `xargs`, with their own options and the operands they take before the wrapped command: `timeout` takes a duration, `xargs` takes its options, and `env` can take assignments.
4. Match the first word of the command by its basename, so `/usr/bin/sudo` matches `sudo`. After `sudo`, skip the options `-n`, `-E`, `-H` and `-S`.

A pattern matches when its literal text matches the words, and `*` matches any characters, including spaces. Words otherwise match whole: `sudo *` does not match `sudoers`, and `sudo apt-get *` does not match `sudo apt-getx`. A pattern that ends in ` *` also matches the command when it has no more words: `sudo apt-get *` matches `sudo apt-get`.

## Levels and refusals

For each simple command, the check finds the matching rule that wins. A call with several commands takes its strictest level: a hard command outranks a soft command, which outranks an allow rule or no matching rule.

- **allow**, or no matching rule: no refusal.
- **soft**: no refusal when `USER_APPROVED=1` stands directly before that simple command as a leading assignment. A marker before another command of the same call does not cover it, as in `USER_APPROVED=1 true && sudo y`. Otherwise the refusal is:

  ```text
  `<command>` needs the user's request (rule `<pattern>`, soft, <source>). If the user asked for this command, run it again as `USER_APPROVED=1 <command>`. If not, ask the user first.
  ```

- **hard**: always refused, also with `USER_APPROVED=1` in front of the command. The refusal is:

  ```text
  `<command>` needs the user's permission (rule `<pattern>`, hard, <source>). Ask the user. Do not run it in another way.
  ```

`<source>` is `project settings`, `user settings` or the name of the extension that registered the rule. `<command>` is the simple command as written, without leading shell keywords. A rule's `message` is added at the end of its refusal.

## Precedence

The most specific matching pattern wins: the pattern with the most literal characters, not counting `*`. At equal specificity the source order is project settings, then user settings, then extensions, then built-in rules. The same pattern at two levels in one source takes the stricter level.

## Extension rules

Optional extensions add soft or hard rules through the kind registry `cli-permissions.rules` (`CliPermissionRules` in `api.ts`). An extension `need`s it, calls `register(name, rules)` in `host.onOpen` and calls the returned remover in `host.onClose`. `name` is the source that a refusal shows, and it must be unique while registered. A rule has a `pattern`, a `level` of `soft` or `hard`, and an optional `message`. Registering an allow rule throws: allow rules come only from the user's settings, so an extension cannot switch off a rule.

The registry keeps its entries in a host resource, as the guard registry does. A reinstall of `cli-permissions` keeps the rules of other extensions, and a server release empties the registry, after which each extension registers again in its next `host.onOpen`.

## Non-goals

- No permission request tool, allowances or banned patterns: ULT-208.2 adds them.
- No built-in rules: ULT-208.3 adds the default sudo rules.
- No Settings section: ULT-208.4 adds it.
- No check of `read` calls or other tools.
- No match inside a script file, `bash -c "..."`, `eval`, `$(...)`, or inside a wrapper's own string argument such as `env -S`.
- The check is not a security boundary against a hostile agent; the container is that boundary. It does not change the sudoers file, the `Dockerfile` or the entrypoint.
