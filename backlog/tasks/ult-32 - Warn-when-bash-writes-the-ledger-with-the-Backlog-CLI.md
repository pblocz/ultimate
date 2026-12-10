---
id: ULT-32
title: Warn when bash writes the ledger with the Backlog CLI
status: To refine
assignee: []
created_date: '2026-12-06T13:11:26Z'
updated_date: '2026-12-09T19:41:43Z'
labels:
  - backlog
  - agents
milestone: m-0
dependencies:
  - ULT-31
priority: medium
type: feature
ordinal: 32000
complexity: 3
effort: 3
uncertainty: 3
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "Add a warning guard on the backlog cli tool. Rather than direct block, as it might be an operation is needed, we should detect it and write a warning pointing to using the extension tool. An option even stronger might be reject the first call, give the warning, but let the agent continue if it needs to". A write through bash bypasses the extension, so nothing commits the ledger, which is the goal of ULT-10. The log shows 42 such writes after the tool existed and 10 after ULT-10 landed, the last ones in this conversation. project-git already instruments bash for git, through the coding-tools.bash point, so the same point can detect a backlog write. The guard must still allow reads, --help, a fixture ledger under /tmp, and the CLI that the extension runs itself.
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
## Triage 2026-12-09, checked at f5dc8737

Origin: #17103, "3. Add a warning guard on the backlog cli tool. Rather than direct block, as it might be an operation is needed, we should detect it and write a warning pointing to using the extension tool. An option even stronger might be reject the first call, give the warning, but let the agent continue if it needs to", and "To be clear, backlog CLI in bash is an issue, as it goes against the goal of the extension." Created in e04fea332. Siblings: ULT-30 and ULT-31, from the same message.

Record: type feature; no criteria and no plan; no open points in the task.

Estimate: complexity 3, effort 3, uncertainty 3; likely split.
- Two owner folders certainly: `extensions/coding-tools` (the `coding-tools.bash` point in `api.ts` and the bash tool in `server.ts`) and `extensions/project-git` (the only provider of the point). A third, `extensions/backlog`, enters if the warning text and the ledger skill change too.

Claims tested:
- "project-git already instruments bash for git, through the coding-tools.bash point": holds. Evidence: `grep -rn 'implement(BashInstrumentation' extensions/` returns `extensions/project-git/server.ts:14`, and `extensions/coding-tools/api.ts:21` defines the point.
- "A write through bash bypasses the extension, so nothing commits the ledger": holds. Evidence: `grep -n 'git(' extensions/project-git/bash.ts` returns only line 91, a `git log` read; `finish` only emits `Committed` events (`bash.ts:127-145`), so no commit is made.
- "the same point can detect a backlog write": holds. Evidence: `prepare(execution)` receives the whole `BashExecution`, `command` included (`extensions/coding-tools/api.ts:15`; a `BashExecution` of `{ command, cwd, env, inheritEnv }` is built at `extensions/project-git/test/e2e/commit-trailer.test.ts:29`).
- "The guard must still allow the CLI that the extension runs itself": holds. Evidence: `extensions/backlog/server.ts:236` runs the CLI with `source.run('backlog', args, cwd)`, not through the bash tool.
- "The log shows 42 such writes after the tool existed and 10 after ULT-10 landed": not tested. It needs the transcript audit that the origin conversation ran; no command in the checkout reproduces the count.
- Title: 4, the title claims less than the description, which also holds rejecting the first call and the list of calls to allow.

Paths checked: `extensions/coding-tools/api.ts`, `extensions/coding-tools/server.ts`, `extensions/coding-tools/README.md`, `extensions/project-git/bash.ts`, `extensions/project-git/server.ts`, `extensions/project-git/test/e2e/commit-trailer.test.ts`, `extensions/backlog/server.ts`, `extensions/backlog/skills/ledger/SKILL.md`, `server/extensions.ts`.

Context:
- Today: the `coding-tools.bash` point lets its one provider name an unsafe command for an interruptible call, prepare each execution (command, cwd, env) and finish after it; the command's result is returned unchanged and a provider failure is only logged (`extensions/coding-tools/server.ts:180-203`, `extensions/coding-tools/README.md`). `grep -rn -i warn extensions/coding-tools/server.ts extensions/coding-tools/README.md` returns nothing, so no warning reaches the agent today.
- The provider table holds one value per API name: `implement` sets it by name (`server/extensions.ts:511-514`), so a second provider of `coding-tools.bash` replaces project-git's, not joins it.
- The description already limits the guard: it must allow reads, `--help`, a fixture ledger under `/tmp`, and the extension's own CLI. `extensions/backlog/skills/ledger/SKILL.md:23` keeps the CLI allowed, "If a write is not supported, check the project instructions before you use the CLI."
- ULT-31 (To refine) is the recorded dependency and is not Done: 0/0 criteria checked. The ledger skill it means to move is already at `extensions/backlog/skills/ledger/SKILL.md`, and `ls /workspace/.ultimate/skills/ledger` fails, so no project copy overrides it.
- related: ULT-10 (Done), the same goal, that no ledger write stays uncommitted; this task names it.
- related: ULT-22 (To refine), a check around a ledger write in the same two extensions; different outcome, prose findings.
- Milestone: m-0 fits, because ULT-30 and ULT-31 came from the same message and ULT-10 is the goal it names, all owned by the backlog extension.

Questions for the user:
- Does the guard write the warning and let the call run, or reject the first call with the warning and let the agent continue? The description holds both options now, and only the user chose the stronger one conditionally ("might be").

Not checked: the 42 and 10 counts, because they need the transcript audit that the origin conversation ran. No run of a real bash call with the guard, because no test in the checkout runs the `backlog` CLI through the `bash` tool; the tests call the CLI through `exec` or `run` (`extensions/backlog/test/e2e/tool-writes.test.ts:13`).
<!-- SECTION:NOTES:END -->
