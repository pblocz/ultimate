---
id: ULT-60
title: Decide how agents drive the browser for testing
status: To refine
assignee: []
created_date: '2026-12-07T02:53:12Z'
updated_date: '2026-12-09T20:01:01Z'
labels:
  - agents
  - tools
dependencies: []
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

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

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
<!-- SECTION:NOTES:END -->
