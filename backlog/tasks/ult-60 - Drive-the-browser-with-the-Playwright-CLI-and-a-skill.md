---
id: ULT-60
title: Drive the browser with the Playwright CLI and a skill
status: Done
assignee: []
created_date: '2026-12-07T02:53:12Z'
updated_date: '2026-12-11T01:48:40Z'
labels:
  - agents
  - tools
milestone: m-4
dependencies: []
type: enhancement
ordinal: 71000
complexity: 4
effort: 3
uncertainty: 4
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "I want to explore the best option to let agents drive the browser for testing. There is already a browser extension, and agents have used Playwright CLI."

What exists: the `browser` extension at `/opt/ultimate/extensions/browser` provides the `screenshot` and `browser` tools, and it is disabled in `/home/node/.ultimate/settings.json`. `playwright-core` is installed in `/opt/ultimate/node_modules`, and Chromium is in `~/.cache/ms-playwright`. In #43965 a scout found that agents drive a UI preview by starting a stand-alone server from the branch worktree with a Playwright script.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 `verify-ui` names no browser tool, tool argument, CLI or skill. Check: grep -niE '`screenshot`|`browser`|screenshot \{|browser \{|omit `url`|width: ?390|playwright|drive-browser' extensions/self/skills/verify-ui/SKILL.md prints nothing.
- [x] #2 `verify-ui` documents the page hook. Check: grep -c finds each of ultimate.driven, window.ultimate.send and window.ultimate.until in the file at least once.
- [x] #3 `verify-ui` keeps every item of "What to check". Check: the diff of the file keeps every state, the neighbours, the four transcript checks, no new console errors, and the line on unverified results.
- [x] #4 `docs/running.md` names no browser tool. Check: grep -n "screenshot or browser" docs/running.md prints nothing.
- [x] #5 The `browser` extension is unchanged. Check: git diff --stat <base> -- extensions/browser prints nothing.
- [x] #6 `pnpm check` passes. Check: pnpm check exits 0 in the worktree.
- [x] #7 The script installs `@playwright/cli` 0.1.25. Check: after bash /shared/startup/70-install-playwright-cli.sh, npm ls -g --prefix ~/.local @playwright/cli shows @playwright/cli@0.1.25, and command -v playwright-cli prints /usr/local/bin/playwright-cli.
- [x] #8 The script is safe to run again. Check: a second run exits 0 and its output reports nothing installed.
- [x] #9 The script links the config. Check: readlink ~/.playwright/cli.config.json prints /shared/skills/drive-browser/assets/cli.config.json.
- [x] #10 The config holds the agreed values. Check: jq -c '[.browser.browserName, .browser.launchOptions.channel, .browser.launchOptions.chromiumSandbox, .browser.initScript[0], .outputDir, .timeouts.idle]' on the file prints ["chromium","chromium",false,"/shared/skills/drive-browser/assets/driven.js","/tmp/playwright-cli",600000].
- [x] #11 The idle timeout ends a session. Check, once: a session opened with a copy of the config with timeouts.idle 5000 is gone from playwright-cli list --all after 10 s.
- [x] #12 The startup README lists the script. Check: grep -n 70-install-playwright-cli.sh /repo/data/shared/startup/README.md prints one line.
- [x] #13 `drive-browser` passes the skill-creator validator. Check: ~/.local/venvs/ddgs/bin/python /home/node/.ultimate/skills/skill-creator/scripts/quick_validate.py /shared/skills/drive-browser prints "Skill is valid!".
- [x] #14 `drive-browser` points to the shipped skill and copies none of it. Check: ls /shared/skills/drive-browser lists only SKILL.md and assets, and SKILL.md names playwright-cli --help or the shipped SKILL.md path.
- [x] #15 The skill's commands drive the host UI at 390 px. Check: following SKILL.md in a session -s=c<conversation id>: open http://127.0.0.1:4747/, resize 390 844, screenshot to a file, and read shows the phone layout.
- [x] #16 The page hook works through the CLI. Check: eval "() => typeof window.ultimate" on the host UI prints "object".
- [x] #17 The CLI leaves no files in the working folder. Check: after criterion 15, run from the worktree, git status --porcelain prints nothing.
- [x] #18 No browser stays open after close. Check: after -s=c<id> close, playwright-cli list --all shows no session c<id>.
- [x] #19 One eval iteration of `drive-browser`. Check: per skill-creator, in /home/node/.ultimate/skills-workspace/drive-browser-workspace/, two read-only prompts run with the skill and with a baseline agent told not to read it; the report gives PASS or FAIL with evidence for each assertion, and the user gave feedback in the branch.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Checks pass
- [x] #2 Docs updated
- [x] #3 Final summary written
- [x] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
### Problem

Agents have no approved way to look at a web page. The `browser` extension (`screenshot`, `browser` tools) is disabled in the user settings (`/home/node/.ultimate/settings.json`, `extensions.disable`). Enabling it would give both tools, and their schemas, to every agent definition without a `tools` list, coordinators included. So agents write their own `playwright-core` scripts in `/tmp` for each UI check (#4251, #43965). The built-in skill `verify-ui` (`extensions/self/skills/verify-ui/SKILL.md`) tells agents to use `screenshot` and `browser` "only if offered", and no agent is offered them.

**Why:** the user's words: "the best way is just provide a CLI with maybe a skill ... because that's what provides the most flexibility rather than having this extension and the tools because that seems to be very constraining." The user wants agents to see the UI to validate a feature now, and later to drive a browser for a manual task. Not every agent needs the browser: "a coordinator won't really need those tools".

### Outcome

An agent that needs a browser loads the user skill `drive-browser` and drives Chromium with `@playwright/cli`, and `verify-ui` describes the UI check workflow without naming a tool.

### Approach

- `@playwright/cli` 0.1.25 (npm, the `playwright-cli` command, from Microsoft) is a CLI for coding agents. It keeps a browser daemon per named session; a headless session ends after `timeouts.idle` without a command. It depends on Playwright `1.66.0-alpha-2026-11-18` and needs that version's Chromium.
- Refinement facts, measured with the same CLI inside `playwright-core` 1.63.0: `open`, `snapshot`, `screenshot` worked on `http://127.0.0.1:4747/` at 390 x 844 with `"channel": "chromium"` and `"chromiumSandbox": false`. Without `channel` the CLI looked for Google Chrome at `/opt/google/chrome/chrome` and failed. With the sandbox on, the launch failed with "Chromium sandboxing failed!". The daemon had parent PID 1 and its own session, so it outlives the `bash` call and a host restart. A `bash` call is not replay-safe, so an interrupted CLI call reports "interrupted" (`docs/durability.md`).
- A new startup script `data/shared/startup/70-install-playwright-cli.sh` in `/repo`, safe to run again, with the version in the script:
  1. installs `@playwright/cli@0.1.25` with `npm install --global --prefix "$HOME/.local"` when the installed version differs, and links the command with `sudo ln -sf` into `/usr/local/bin/playwright-cli` at each start, like `40-install-backlog.sh` (the server `PATH` has no `~/.local/bin`; `/usr/local` is owned by root and lost on a recreate; `~/.local` is in the home volume);
  2. installs its Chromium (`playwright-cli install-browser chromium`) when it is missing, and the system libraries with `sudo` when `ldd` reports a missing one, like `50-browser-libs.sh`;
  3. links `~/.playwright/cli.config.json` (the CLI's global defaults) to `/shared/skills/drive-browser/assets/cli.config.json`.
- A new user skill `drive-browser` in `data/shared/skills/` of `/repo` (mounted at `/shared/skills/`, linked from `~/.ultimate/skills`) follows the `skill-creator` layout (`/home/node/.ultimate/skills/skill-creator/SKILL.md`): `SKILL.md` plus `assets/cli.config.json` and `assets/driven.js`. It holds only our rules: `--config` with the absolute path of `assets/cli.config.json` on `open`; a session per conversation (`-s=c<conversation id>`; every agent's prompt says "You are conversation #id"); `-s=c<id> close` when the check ends and after an error, as the default; `close-all` and `kill-all` documented for cleanup only, with their effect (`kill-all` stops every CLI browser in the container; `close-all` stops every session in the CLI workspace, which `~/.playwright` makes shared by every folder under `/home/node`); `read` of a saved PNG to see it; `resize` for a phone width; the page hook through `eval`. For every other command it points to `playwright-cli --help` and the shipped `playwright-cli` skill at `~/.local/lib/node_modules/@playwright/cli/skills/playwright-cli/SKILL.md`.
- `assets/cli.config.json`: `browser.browserName` `chromium`, `browser.launchOptions.channel` `chromium`, `browser.launchOptions.chromiumSandbox` `false`, `browser.initScript` an array with the absolute path of `assets/driven.js` (the CLI calls `initScript.map`), `outputDir` `/tmp/playwright-cli`, `timeouts.idle` `600000`. Paths are absolute, because the CLI resolves a relative path against the folder of the config file, and the link puts that folder at `~/.playwright`.
- `assets/driven.js` sets sessionStorage `ultimate.driven` to `1` on every page, so an Ultimate page installs `window.ultimate` (`web/src/sdk/client.ts:64`, `web/src/sdk/test-hook.ts`). On another site the key does nothing. Every automated browser already gets a detached UI state (`navigator.webdriver`, `web/src/sdk/client.ts:54`), so a driven page does not move the user's tabs.
- `verify-ui` becomes tool-agnostic. It keeps "Where to look" and "What to check", with plain words instead of "omit `url`" and "`width: 390`". Its description, intro and "How" name no tool, no CLI and no skill. "How" keeps the Ultimate-specific steps as page facts: mark the page with sessionStorage `ultimate.driven` before load, then use `window.ultimate.send` and `window.ultimate.until` (`'idle'`, `'quiet'`, `{entry}`, `{event, where}`), `window.ultimate.api`, `?conversation=<id>`, scoped selectors, and section titles matched with `startsWith`.
- `docs/running.md` line 19: "look with screenshot or browser (the `verify-ui` skill has the checklist)" becomes a tool-agnostic sentence that points to `verify-ui`.

### Scope

**Size:** one branch: two files in `/repo/src` (the `self` extension's `verify-ui` skill and `docs/running.md`) and five files in `/repo` (the user skill, a startup script and its README row). No product code.

**Non-goals:**
- Do not change, remove, or enable the `browser` extension. It is an upstream extension that other installs use.
- Do not change the user settings, and do not enable the `instance` extension.
- Do not add a dependency to `/repo/src` (`package.json`, `pnpm-lock.yaml`). `@playwright/cli` lives only in the home volume.
- Do not add an extension or code to manage CLI sessions. The idle timeout and the skill rules manage them.
- Do not make `verify-ui` name a browser tool, a CLI, or the `drive-browser` skill.
- Do not change the Dockerfile or a Compose file.
- Do not copy the shipped CLI command reference into `drive-browser`.

**Files:**
- `/repo/src`, `extensions/self/skills/verify-ui/SKILL.md`: tool-agnostic description, intro and "How" with the page hook; plain words in "Where to look" and "What to check".
- `/repo/src`, `docs/running.md`: line 19, tool-agnostic.
- `/repo`, `data/shared/skills/drive-browser/SKILL.md`: the new user skill.
- `/repo`, `data/shared/skills/drive-browser/assets/cli.config.json`: the reference config.
- `/repo`, `data/shared/skills/drive-browser/assets/driven.js`: the `ultimate.driven` marker script.
- `/repo`, `data/shared/startup/70-install-playwright-cli.sh`: installs `@playwright/cli` 0.1.25 and its Chromium, and links the config.
- `/repo`, `data/shared/startup/README.md`: one row for the new script.
- `/repo`, `src`: the submodule pointer, in a separate commit after the `/repo/src` change lands (`/workspace/AGENTS.md`).

**Related tasks:**
- ULT-17 "Find a better way to give an agent an extension's tools than a hardcoded list": the same concern of which agent gets which tool; this task avoids tools for the browser.

### Decisions

1. Route: agents drive the browser with the Playwright CLI and a skill. Rejected: enabling the `browser` extension, because its tools and schemas reach every agent without a `tools` list, coordinators included. [user, #89943]
2. CLI sessions: the config's idle timeout and the skill rules manage them, with no new code. Rejected: a small extension that names and closes sessions. [user, #89943]
3. CLI build: `@playwright/cli` 0.1.25, pinned, installed into the home volume. It replaces the first answer, the CLI inside `playwright-core` 1.63.0, because that build has no idle timeout. Cost accepted: an alpha Playwright dependency and a second Chromium. [user, #89943]
4. Skill placement: `verify-ui` stays built-in and becomes generic, with no pointer to the CLI skill; the CLI skill is a user skill in `/shared/skills`. [user, #89943]
5. Page hook: `verify-ui` documents `window.ultimate` (`send`, `until`) and the `ultimate.driven` marker, tool-agnostic. [user, #89943]
6. Config: the reference config lives in the skill's `assets/`. The startup script links `~/.playwright/cli.config.json` to it, and the skill also passes `--config` with its absolute path. [user, #89943]
7. Skill name: `drive-browser`. [user, #89943]
8. Config values: idle timeout 10 minutes, output folder `/tmp/playwright-cli`, the `ultimate.driven` marker on every page. [user, #89943]
9. Startup: one script, `70-install-playwright-cli.sh`, for the install, the Chromium and the link. [user, #89943]
10. `drive-browser` holds only our rules and points to the shipped `playwright-cli` skill and `--help`. [user, #89943]
11. `docs/running.md` line 19 becomes tool-agnostic. [user, #89943]
12. Cut: one task for both repositories. [user, #89943]
13. Milestone `m-4`; title "Drive the browser with the Playwright CLI and a skill"; type `enhancement`. [user, #89943]
14. Clean-up: `drive-browser` shows both: the default `-s=c<id> close`, and `close-all` and `kill-all` for cleanup, with their effect on other agents' browsers. [user, #89943]
15. Eval iteration: folder `/home/node/.ultimate/skills-workspace/drive-browser-workspace/` (ignored by `/repo/.gitignore` line 25; `/repo/docs/skills-and-extensions.md` keeps eval output outside every `skills/` folder); two read-only prompts on the host UI that never send a prompt; the baseline agent is told not to read `drive-browser`; the implementer shows the user the prompts first and the results after, and asks for feedback in the branch. [user, #89943]
16. If `@playwright/cli` needs a config value other than the agreed ones (for example `channel`), the implementer asks the user first. [user, #89943]
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## Triage 2026-12-09, checked at 1a8ae574

Origin: #43823, "No, for now what I want you to do is to add a task to decide on how to let agents drive the browser for testing. There is already a browser extension, and agents have used Playwright CLI, but I want to explore what's the best option for me.", and "Okay, can you check the first few messages on the branch? For some reason it I see that a lot of tools failed. What is the reason for that?". Created in 8c321b742. Siblings: ULT-62.

Record: type none; no acceptance criteria and no plan, the 4 Definition of Done items are unchecked; no open points in the task.

Estimate: complexity 4, effort 3, uncertainty 4; size: report.
- The report covers `extensions/browser` (server.ts, README.md, web.tsx), `package.json`, the coding-workflow `verify-ui` skill, and the user settings and agent definitions in `~/.ultimate`: three or more owner folders. Effort is for the report only, with no test change. Uncertainty: two points that need the user, and one false claim (the Playwright CLI is not installed).

Claims tested:
- "agents have used Playwright CLI": false today. Evidence: `npx --no-install playwright --version` prints `npx canceled due to missing packages and no YES option: ["playwright@1.65.2"]`; `grep -n playwright package.json` prints only `"playwright-core": "1.63.0"`, whose bin is `playwright-core` (`npx --no-install playwright-core --version` prints `Version 1.63.0`).
- "There is already a browser extension": holds. Evidence: `git ls-files extensions/browser` lists `server.ts`, `web.tsx`, `README.md` and 4 test files, and `diff -r /opt/ultimate/extensions/browser extensions/browser` prints nothing.
- "provides the `screenshot` and `browser` tools": holds. Evidence: `extensions/browser/server.ts:189` and `:212` name the two tools.
- "it is disabled in `/home/node/.ultimate/settings.json`": holds. Evidence: `"browser"` is line 5 of that file, inside `extensions.disable`.
- "`playwright-core` is installed in `/opt/ultimate/node_modules`": holds. Evidence: `ls -d /opt/ultimate/node_modules/playwright-core` prints the path, version 1.63.0; `node_modules/playwright-core` exists in the checkout too.
- "Chromium is in `~/.cache/ms-playwright`": holds. Evidence: `ls /home/node/.cache/ms-playwright/chromium-1243/chrome-linux64/chrome` prints the executable, and `playwrightChromiums` reads `chromium-*/chrome-linux64/chrome` (`extensions/browser/server.ts:38-56`).
- "In #43965 a scout found that agents drive a UI preview by starting a stand-alone server from the branch worktree with a Playwright script": holds. Evidence: `ultimate.entries(43965)` entry 44637, the scout report, prints "The one supported route is a stand-alone server from the branch worktree, plus a small Playwright script".
- Title: the title and the description agree; both name a decision about how agents drive the browser for testing.

Paths checked: `extensions/browser`, `extensions/self/skills/verify-ui/SKILL.md`, `package.json`.

Context:
- Today: `extensions/browser` provides `screenshot` and `browser`, which drive a headless Chromium through `playwright-core` and resolve the binary from `~/.cache/ms-playwright/chromium-*/chrome-linux64/chrome` (`extensions/browser/server.ts:38-56`). The extension is disabled host-wide in the user settings, so no conversation has the two tools; `verify-ui` tells an agent to "use `screenshot` or `browser` only if offered". No agent definition names the two tools (`grep -rn "^tools:" extensions/*/agents/*.md /home/node/.ultimate/agents/*.md`).
- The description cites #43965 for the Playwright route; the task itself was created in #43823, entry 44952. The same conversation created ULT-62 in another commit.
- related: ULT-17, the same mechanism, an agent reaches an extension's tool only when its definition names it, with the different outcome of a general mechanism.
- Milestone: none; m-4 "Improvements to tools" fits, because ULT-49, ULT-66 and ULT-72 are tasks about how an agent's tools behave.

Suggestions:
- milestone: m-4 "Improvements to tools", because its tasks are about how an agent's tools behave.
- type: spike, because the task delivers a decision between routes and no code, and its labels are `agents` and `tools`.

Questions for the user:
- Which route is the answer: turn the `browser` extension on and give `screenshot` and `browser` to the agents that check a UI, or keep the stand-alone server and a Playwright script as the route? The code shows the two tools exist and that nothing has them, so the facts do not choose.
- Should the `browser` extension be on for every project, or only where a UI is checked, because the disable sits in the user settings and applies host-wide?

Not checked: the two tools were not run, because the extension is disabled in the user settings and no conversation has them. The stand-alone server route from #43965 was not run, because it needs a scratch project, a free port and a Playwright script. The past use of the Playwright CLI was not searched in the conversation history. Whether Chromium starts in this container, with its sandbox, was not tested.

Approved by the user on 2026-12-10 in #89943.
Rejected: an epic with two child tasks, one per repository: the user chose one task for both parts; a /repo-only child has no /repo/src submit for the landing gate to audit.
Rejected: a task that also removes the browser extension: the user did not ask for it, and other installs use the upstream extension.
Rejected: the CLI inside playwright-core 1.63.0: it has no idle timeout, so a forgotten browser daemon stays until a recreate.

Criterion 19 evidence, #94382, 2026-12-10: one eval iteration in /home/node/.ultimate/skills-workspace/drive-browser-workspace/ (evals.json, iteration-1/<eval>/<run>/grading.json and notes.md). The user approved the two read-only prompts before the runs (message 1523). With the skill: phone-layout 6/6 PASS (#95061), page-hook-state 7/7 PASS (#95086). Baseline, told not to read the skill: phone-layout 4/6 (#95114), page-hook-state 4/7 (#95100); both FAIL on "uses playwright-cli, no own script" and "session c<id>", and the page-hook baseline FAILs "window.ultimate without a manual sessionStorage step". Before landing, ~/.playwright/cli.config.json pointed to /tmp/ult60/cli.config.json (worktree driven.js) for the runs, then back to the /shared path. User feedback in the branch (message 1529): "Looks good, submit the branch".

Fix after landing, 2026-12-11: a CLI page moved the user's tabs. The plan claimed that `navigator.webdriver` detaches every automated browser. It does not hold for this route: `@playwright/cli` adds `--disable-blink-features=AutomationControlled` to Chromium (`node_modules/playwright-core/lib/coreBundle.js:75324`), which makes `navigator.webdriver` false. Measured: playwright-core 1.63 prints true; the same launch with that flag prints false; a CLI session prints false. Two conversations then wrote `shell.conversation` in the durable `ultimate.ui` document (seq 285875 to 285882, conversations #103063, #103757, #103009) while they drove the host. `assets/driven.js` now also sets `ultimate.detached`, and `verify-ui` says when a page needs that mark. Check: the CLI page loaded on `http://127.0.0.1:4747/?conversation=1` reported `driven=1`, `detached=1`, `webdriver=false`, no POST to `/api/ui`, and `shell.conversation` stayed at #103757.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed. `/repo` `3b39e0b` and `/repo/src` `625f29d94` add the `drive-browser` user skill with its config and marker, the `70-install-playwright-cli.sh` startup script, `verify-ui` with no tool name, and a tool-agnostic `docs/running.md`.

Follow-up on 2026-12-11: the CLI's Chromium reports `navigator.webdriver` as false because the CLI adds `--disable-blink-features=AutomationControlled`. Driven pages therefore wrote `shell.conversation` and moved the user's tabs. `assets/driven.js` now also sets `ultimate.detached` (`be5ce0f`), and `verify-ui` says when a page needs that mark (`a9abece1`).

Checks at close: `vp check` passes (format, lint, types), and so do `node scripts/deps.ts` and `node scripts/pi-upstream.ts`. The `pnpm check` wrapper aborts on a modules purge without a TTY, before it runs any of the three. The skill validator prints "Skill is valid!". A second run of the startup script reports every item already installed. A CLI session at 390 x 844 showed the phone layout of the host, reported `detached=1` and `webdriver=false`, recorded no POST to `/api/ui`, left no file in a checkout, and `close` left no session. Eval iteration of 2026-12-10: with the skill, phone-layout 6/6 and page-hook-state 7/7; baseline 4/6 and 4/7.
<!-- SECTION:FINAL_SUMMARY:END -->
