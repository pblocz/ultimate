---
name: drive-browser
description: >
  Drive a headless Chromium from bash with the Playwright CLI (`playwright-cli`): open a page, click, fill,
  resize to a phone width, take a screenshot and look at it, run JavaScript in the page, then close the browser.
  Use when a task needs a real browser: to look at a web page or a UI change, to check the Ultimate UI on the
  host or on a preview, or to do a manual task on a website. Use it whenever an agent is about to write its own
  Playwright script for such a check. Holds the rules for this container (config, session name, clean-up, output
  files) and points to the CLI's own help for every command. Do NOT use to write or run Playwright tests in a
  repository (use the project's test commands), or to fetch the text of a page (use ddgs_extract).
---

# Drive a browser with playwright-cli

`playwright-cli` keeps one browser per named session in a background daemon. Each command is one bash call. The daemon outlives the bash call, so the browser stays open until `close` or until the idle timeout.

## Configuration

- `/shared/startup/70-install-playwright-cli.sh` installs `playwright-cli` and its Chromium at each container start.
- The config is `/opt/ultimate/extensions/browser/skills/drive-browser/assets/cli.config.json`. The startup script also links it as `~/.playwright/cli.config.json`. It sets:
  - Chromium with `channel: chromium` and no sandbox, because the container has no Google Chrome and no sandbox support.
  - `assets/driven.js` as an init script on every page (see "The Ultimate page hook").
  - `/tmp/playwright-cli` as the output folder, so files stay out of every checkout.
  - An idle timeout of 10 minutes: a session with no command for 10 minutes closes itself.
  - `allowUnrestrictedFileAccess: true`, so `open` accepts a local HTML mock with a `file:` URL. Without the key the command fails with `Access to "file:" protocol is blocked. Attempted URL: "<url>"`. Only the config file sets the key; `open` has no flag for it. The key also removes the limit on the paths that a command reads and writes, such as a `--filename` screenshot or an upload.

## Critical rules

1. Name the session after the conversation: `-s=c<conversation id>`. The id is in your prompt ("You are conversation #id"). Put the same `-s=` option on every command, because a command without it goes to the `default` session that other agents share.
2. Pass `--config=/opt/ultimate/extensions/browser/skills/drive-browser/assets/cli.config.json` on `open`. Without it, a folder with its own `.playwright/cli.config.json` changes the browser.
3. Run every command of a session from the same folder. The CLI keeps sessions per workspace folder: every folder under `/home/node` (every worktree) shares one, and a folder outside it, such as `/workspace`, has its own. A command from another workspace does not find the session.
4. Close the session when the check ends, and after an error: `playwright-cli -s=c<id> close`. The idle timeout is only a safety net.
5. Save files only to `/tmp/playwright-cli`. Omit `--filename`, or give an absolute path in that folder. A relative `--filename` writes into the current folder, which is often your checkout.

## Quick commands

```bash
S=-s=c94382   # your conversation id
playwright-cli $S open --config=/opt/ultimate/extensions/browser/skills/drive-browser/assets/cli.config.json http://127.0.0.1:4747/
playwright-cli $S resize 390 844                       # phone width
playwright-cli $S screenshot --filename=/tmp/playwright-cli/c94382-phone.png
playwright-cli $S snapshot                             # element refs (e15) for click, fill, hover
playwright-cli $S click e15
playwright-cli $S eval "document.title"
playwright-cli $S console                              # console messages
playwright-cli $S close
```

To see a screenshot, read the PNG file with the `read` tool. The command output gives the path of every saved file.

## The Ultimate page hook

`assets/driven.js` sets the sessionStorage key `ultimate.driven` to `1` before each page loads. An Ultimate page with that key installs `window.ultimate`. On other sites the key does nothing. Call the hook with an async function in `eval`, which returns the resolved value:

```bash
playwright-cli $S eval "async () => { await window.ultimate.send('hello'); await window.ultimate.until('idle'); return (await window.ultimate.state()).entries }"
```

For a check of the Ultimate UI, read the `verify-ui` skill. It has the checklist and the full description of the hook.

## Clean-up commands

These commands also stop the browsers of other agents. Use them only to clean up, for example when `close` cannot stop a session.

- `playwright-cli list --all` shows the sessions of every workspace.
- `playwright-cli close-all` closes every session in the workspace of the current folder. Under `/home/node`, that includes the sessions of every agent that works in a worktree.
- `playwright-cli kill-all` kills every `playwright-cli` browser in the container, the browsers of every agent included.

## Other commands

This skill holds only the rules for this container. For every other command, use the CLI's own reference:

- `playwright-cli --help` lists the commands. `playwright-cli --help <command>` gives the options of one command.
- `~/.local/lib/node_modules/@playwright/cli/skills/playwright-cli/SKILL.md` is the skill that ships with the CLI, with its `references/` folder (sessions, network mocks, storage, tracing, video).

## Error handling

| Problem                                                                        | Solution                                                                                                           |
| ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| `playwright-cli: command not found`                                            | Run `bash /shared/startup/70-install-playwright-cli.sh`.                                                           |
| `Chromium distribution 'chrome' is not found` or `Chromium sandboxing failed!` | The config did not apply. Close the session and open it again with `--config`.                                     |
| A command says the session is not open                                         | The idle timeout closed it, or the command ran from another workspace folder. Run `list --all`, then `open` again. |
| A bash call reports "interrupted"                                              | The browser can still be open. Run `list --all` before you open it again.                                          |
| A command hangs on a page that never settles                                   | Close the session. Open it again and wait on a page state with `eval`, not on a fixed time.                        |
