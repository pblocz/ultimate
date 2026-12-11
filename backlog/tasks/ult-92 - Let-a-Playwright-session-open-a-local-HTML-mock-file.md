---
id: ULT-92
title: Let a Playwright session open a local HTML mock file
status: To refine
assignee: []
created_date: '2026-12-11T19:50:41Z'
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

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->
