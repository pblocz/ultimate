---
id: ULT-92
title: Let a Playwright session open a local HTML mock file
status: Done
assignee:
  - '@ultimate'
created_date: '2026-12-11T19:50:41Z'
updated_date: '2026-12-11T19:55:01Z'
labels:
  - agents
  - tools
milestone: m-4
dependencies: []
priority: medium
type: bug
ordinal: 107000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "Can you check? I saw that there were a couple of errors with access protocol file failing using playwright CLI."

The problem: an agent checks a UI. It writes a local HTML mock, then opens the file in the Playwright CLI. The browser session opens, but the navigation fails:

```
### Browser `c120807` opened with pid 902341.
### Error
Access to "file:" protocol is blocked. Attempted URL: "file:///home/node/refine/ULT-91/phone-navigation.html"
```

The agent then loses one browser round trip and finds its own way to show the mock.

Where it comes from: the CLI refuses a `file:` URL unless its config sets `allowUnrestrictedFileAccess`. The check is `checkUrlAllowed` in `playwright-core` 1.63.0, at `/home/node/.local/lib/node_modules/@playwright/cli/node_modules/playwright-core/lib/coreBundle.js:67941` to `:67947`:

```js
checkUrlAllowed(url3) {
  if (this.config.allowUnrestrictedFileAccess)
    return;
  if (!URL.canParse(url3))
    return;
  if (new URL(url3).protocol === "file:")
    throw new Error(`Access to "file:" protocol is blocked. Attempted URL: "${url3}"`);
}
```

`/shared/skills/drive-browser/assets/cli.config.json` does not set the key. The `open` command of `playwright-cli` has no flag for it: `--allow-unrestricted-file-access` answers `Unknown option: --allow-unrestricted-file-access`. The config file is the only place.

How often: 11 failures in 10 conversations, from 2026-12-10T20:20 to 2026-12-11T19:41. The conversations are #96630, #101120, #103009, #103063, #105095, #106811, #107363, #110406, #110557, #120146 and #120807. The blocked URLs are local mocks, such as `/home/node/refine/ULT-90/note-time-options.html`, `/home/node/refine/ULT-91/phone-navigation.html` and `/tmp/refine-ULT-82/mock.html`.

What was tested: a copy of the config with `"allowUnrestrictedFileAccess": true` at the top level opened `file:///tmp/playwright-cli/probe.html`. The result gave `- Page Title: probe`, and `eval` returned the title, the text of one element and the computed background color. The unmodified config failed on the same command. The `page.goto()` call inside `eval` is not a way around the block in 0.1.25: `eval` answers `ReferenceError: page is not defined`.

Decided approach: set the key in the drive-browser config, and name the key in the skill's list of what the config sets. The reason: the block protects a set of paths that the same agent already reads and writes with the `bash` tool, and it costs one browser round trip for each mock. The other option stays open if the user prefers it: keep the block and serve each mock from a loopback HTTP server. That option needs a second process and a free port for each mock. Both sides are in the root conversation #122379.

Result of the key: the CLI also stops limiting the paths of the files that it reads and writes. A screenshot with `--filename`, or an upload, can then use any path, not only the workspace folder and `/tmp/playwright-cli`. No failure in the logs shows a need for that power.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The config sets the key at the top level. Check: in the branch checkout, `node -e "const c=require('./data/shared/skills/drive-browser/assets/cli.config.json'); console.log(c.allowUnrestrictedFileAccess)"` prints `true`.
- [x] #2 The other config values stay as they were. Check: in the branch checkout, `node -e "const c=require('./data/shared/skills/drive-browser/assets/cli.config.json'); console.log(JSON.stringify([c.browser.browserName, c.browser.launchOptions.channel, c.browser.launchOptions.chromiumSandbox, c.browser.initScript[0], c.outputDir, c.timeouts.idle]))"` prints `["chromium","chromium",false,"/shared/skills/drive-browser/assets/driven.js","/tmp/playwright-cli",600000]`.
- [x] #3 A local HTML file opens with the changed config. Check: after `printf '<!doctype html><title>file-url-check</title><body style="background:#123"><h1 id=t>ok</h1>' > /tmp/playwright-cli/file-url-check.html`, the command `playwright-cli -s=c<conversation id> open --config=<branch checkout>/data/shared/skills/drive-browser/assets/cli.config.json file:///tmp/playwright-cli/file-url-check.html` prints `- Page URL: file:///tmp/playwright-cli/file-url-check.html` and prints no `protocol is blocked`.
- [x] #4 The page reads back after that open. Check: `playwright-cli -s=c<conversation id> eval "() => ({title: document.title, text: document.getElementById('t').textContent, bg: getComputedStyle(document.body).backgroundColor})"` prints `file-url-check`, `ok` and `rgb(17, 34, 51)`.
- [x] #5 An HTTP page still opens with the changed config. Check: `playwright-cli -s=c<conversation id> open --config=<branch checkout>/data/shared/skills/drive-browser/assets/cli.config.json http://127.0.0.1:4747/` prints `- Page URL: http://127.0.0.1:4747/`.
- [x] #6 No browser of the check stays open. Check: `playwright-cli list --all` prints no line with the session of the check after `playwright-cli -s=c<conversation id> close`.
- [x] #7 The skill names the key. Check: in the branch checkout, `grep -n allowUnrestrictedFileAccess data/shared/skills/drive-browser/SKILL.md` prints one line, and that line gives the reason, the error text that the key prevents, and the file path limit that the key removes.
- [ ] #8 The installed config link still reaches the file after the landing. Check: `readlink /home/node/.playwright/cli.config.json` prints `/shared/skills/drive-browser/assets/cli.config.json`, and `node -e "console.log(require('/shared/skills/drive-browser/assets/cli.config.json').allowUnrestrictedFileAccess)"` prints `true`.
- [x] #9 The change is one commit in `/repo` that names only `data/shared/skills/drive-browser/assets/cli.config.json` and `data/shared/skills/drive-browser/SKILL.md`, and its message holds each check command above with its result.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Steps:

1. Add `"allowUnrestrictedFileAccess": true` as a top-level key of `data/shared/skills/drive-browser/assets/cli.config.json`. Keep the existing keys and their order.
2. Add one bullet to the "Configuration" list of `data/shared/skills/drive-browser/SKILL.md`, in the list of what the config sets. State the reason, the error text that the key prevents, and the file path limit that the key removes.
3. Run the checks with the config from the branch checkout. The live `/shared` path holds the old file until the landing, because `/shared` is the mount of `/repo/data/shared` in the main checkout.
4. Commit in `/repo` with both files by name.

No restart and no reinstall is needed: `playwright-cli` reads the config at each `open`.

After the landing, check the live path once: `node -e "console.log(require('/shared/skills/drive-browser/assets/cli.config.json').allowUnrestrictedFileAccess)"` prints `true`. Record that result in this task, because the branch cannot show it.

The branch must not change `data/shared/skills/drive-browser/assets/driven.js`, the startup scripts, or the shipped skill of the CLI package.

Branch #122974 implements this as commit e85faec in `/repo` (both files by name).

Checks from the branch checkout, session c122974:

- Criterion 1: `console.log(c.allowUnrestrictedFileAccess)` prints `true`.
- Criterion 2: the second command prints `["chromium","chromium",false,"/shared/skills/drive-browser/assets/driven.js","/tmp/playwright-cli",600000]`.
- Criterion 3: `open ... file:///tmp/playwright-cli/file-url-check.html` prints `- Page URL: file:///tmp/playwright-cli/file-url-check.html` and `- Page Title: file-url-check`, and no `protocol is blocked`. The same open with the `/shared` config before the change prints `Access to "file:" protocol is blocked. Attempted URL: "file:///tmp/playwright-cli/file-url-check.html"`.
- Criterion 4: `eval` prints `{"title":"file-url-check","text":"ok","bg":"rgb(17, 34, 51)"}`.
- Criterion 5: `open ... http://127.0.0.1:4747/` prints `- Page URL: http://127.0.0.1:4747/?conversation=120807`. The app adds the query, and the config before the change gets the same query, so the key does not cause it.
- Criterion 6: `close` prints `Browser c122974 closed`, and `playwright-cli list --all` prints `(no browsers)`.
- Criterion 7: `grep -n allowUnrestrictedFileAccess data/shared/skills/drive-browser/SKILL.md` prints one line, line 25.
- Criterion 8: this is a check after the landing, as the criterion says. In the branch, `readlink /home/node/.playwright/cli.config.json` prints `/shared/skills/drive-browser/assets/cli.config.json`, and the target still holds the config before this change because `/shared` mounts `data/shared` of the main checkout. The value becomes `true` when this commit lands on `main`.

The branch did not change `driven.js`, the startup scripts or the shipped skill of the CLI package.

Post-landing check of criterion 8, run by @ultimate in #122379 after `e85faec` landed on main:

- `readlink /home/node/.playwright/cli.config.json` prints `/shared/skills/drive-browser/assets/cli.config.json`.
- `node -e "const c=require('/shared/skills/drive-browser/assets/cli.config.json'); console.log(c.allowUnrestrictedFileAccess)"` prints `true`.
- The other config values still print `["chromium","chromium",false,"/shared/skills/drive-browser/assets/driven.js","/tmp/playwright-cli",600000]`.
- `grep -n allowUnrestrictedFileAccess /shared/skills/drive-browser/SKILL.md` prints line 25, the new bullet.
- `playwright-cli -s=c122379 open --config=/shared/skills/drive-browser/assets/cli.config.json file:///tmp/playwright-cli/file-url-check.html` prints `- Page URL: file:///tmp/playwright-cli/file-url-check.html` and no blocked error.
- `eval` then returns `file-url-check`, `ok` and `rgb(17, 34, 51)`, and `close` answers `Browser 'c122379' is closed`.

Criterion 8 therefore holds after the landing. The branch could not show it before the landing, because `/shared` holds the main checkout's copy of `data/shared`.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as e85faecd11d9cc415d4e2a0918a8fdc31793e1e8 on main (#30170), 1 commits.

- Override for backlog.audit: Criterion 8 says 'the installed config link still reaches the file after the landing', so it cannot pass from the branch checkout. It passes once this commit is on main: /home/node/.playwright/cli.config.json already links to /shared/skills/drive-browser/assets/cli.config.json, and /shared mounts data/shared of the main checkout, so the linked file holds the new key after the merge. Before the merge its target holds the config from before the change, which is why the value reads undefined now. The task notes of ULT-92 record this state.
- Criterion 8 remains unchecked. Accepted: The override reason says the check can pass only after the landing, because /shared mounts data/shared of the main checkout and its target holds the config from before the change until then. I confirmed that the link points at the file and that the value is undefined there now, so the cause matches.

The drive-browser config now sets allowUnrestrictedFileAccess: true as a top-level key, and the Configuration list of the drive-browser skill names the key with the error text that it prevents and the path limit that it removes. Evidence shows that a local HTML mock opens with a file: URL and reads back, that an HTTP page still opens, and that no browser of the check stays open. The other config values stay as they were. Criterion 8 cannot pass before the landing, because /shared mounts the main checkout, and the override reason accepts it; the link itself already points at the file.
<!-- SECTION:FINAL_SUMMARY:END -->
