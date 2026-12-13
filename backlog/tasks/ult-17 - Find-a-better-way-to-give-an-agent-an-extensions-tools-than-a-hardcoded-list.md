---
id: ULT-17
title: Find a better way to give an agent an extension's tools than a hardcoded list
status: To refine
assignee: []
created_date: '2026-12-05T22:57:49Z'
updated_date: '2026-12-13T20:40:49Z'
labels:
  - spike
dependencies: []
priority: medium
ordinal: 17000
complexity: 4
effort: 3
uncertainty: 4
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user: "add a task to see a better way of handling extension tooling rather than a hardcoded list and needing to change its definition".

Today an extension registers a tool, and an agent definition reaches it only when its frontmatter `tools` list names it. Nothing connects the two, and nothing warns when the connection is missing: the tool is simply absent for that agent.

That is what happened with the backlog extension. Its landing made the extension the only writer of the ledger, through a `backlog` tool (create, edit, close), and no definition in /opt/ultimate/extensions/*/agents/ or in the user's agents folder named that tool. @ultimate has an explicit `tools` list, so @ultimate could not call it and wrote the ledger with the Backlog CLI in bash, which commits nothing. The repair was a one-line edit to a user overlay (`addTools: [backlog]`), and every future tool needs the same line in every definition that writes.

Explore the options and recommend one: derive an agent's tools from the extensions that are enabled; let a definition name extensions rather than tools; let an extension declare which agents receive its tool; or keep the list and add a check that reports a tool no agent can reach. Report the tradeoffs, especially for denyTools, overlays and the built-in profiles that must not gain a tool.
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
## Triage 2026-12-09, checked at 98fac845

Origin: #9847, "add it to the list, that we should already have in our user agents, and add a task to see a better way of handling extension tooling rather than a hardcoded list and needing to change its definition". Created in d74a1b6ce. Siblings: none.

Record: type none, label `spike`; no criteria and no plan; no open points.

Estimate: complexity 4, effort 3, uncertainty 4; size: report.
- The report covers `lib/agents.ts`, `docs/subagents.md`, `extensions/subagents/` (README and server), `extensions/setup/server.ts` and `extensions/agent/`: three or more owner folders. The points that wait for the user are the option to recommend and the tradeoff for `denyTools` and the built-in profiles.

Claims tested:
- "an agent definition reaches it only when its frontmatter `tools` list names it": false. Evidence: `for f in /opt/ultimate/extensions/*/agents/*.md .ultimate/agents/*.md /home/node/.ultimate/agents/*.md; do ...` prints `NO-tools-list` for `coding-workflow/agents/coordinator.md`, `coding-workflow/agents/designer.md`, `coding-workflow/agents/worker.md`, `.ultimate/agents/coordinator.md` and both user agents files, so those definitions inherit every tool. Also `npx vitest run test/agent-message-grant.test.ts` passes, and its case at `test/agent-message-grant.test.ts:48` expects `tools({ denyTools: ['agent_message'] })` to equal all four parent tools. `lib/agents.ts:247` offers a tool when `!definition?.tools` too, and `addTools` and `grantTools` add names (`lib/agents.ts:244`).
- "nothing warns when the connection is missing": holds. Evidence: `grep -rn 'unknown tool' lib/ server/ extensions/subagents/server.ts` finds no check, and `docs/subagents.md:10` says "unknown tool names are silently ignored".
- "no definition in /opt/ultimate/extensions/*/agents/ or in the user's agents folder named that tool": false today. Evidence: `grep -rn 'backlog' /opt/ultimate/extensions/*/agents/*.md` finds two prose lines only, and `head -4 /home/node/.ultimate/agents/ultimate.md` prints `addTools: [ddgs_search, ddgs_extract, backlog]`.
- Other claims: 2 not checked, the four options and "the only writer of the ledger" (see `Not checked`).
- Title: the title claims more than the code shows, because it calls the current way "a hardcoded list" while `tools` is optional and absent in six of the sixteen definition files checked.

Paths checked: `lib/agents.ts`, `test/agent-message-grant.test.ts`, `docs/subagents.md`, `extensions/subagents/README.md`, `extensions/subagents/server.ts`, `extensions/setup/server.ts`, `extensions/backlog/agents/landing-audit.md`, `extensions/backlog/agents/refinement-review.md`.

Context:
- Today: `definitionAgent` (`lib/agents.ts:217`) builds the tool list from the parent and offers a tool when the definition has no `tools` list, or names it in `tools` or `addTools`, or is granted it (`lib/agents.ts:241-247`); `denyTools` and `excludeTools` remove any tool (`lib/agents.ts:231`). Nothing reports a tool name that no agent reaches.
- The backlog extension's own agents `landing-audit.md` and `refinement-review.md` have `tools: [read, bash]`, so the extension's `backlog` tool is absent for them; `landing-audit.md:19` tells them to use `backlog task view` in bash.
- Decided: the repair was a one-line addition of `backlog` to the `addTools` overlay in `/home/node/.ultimate/agents/ultimate.md` (description).
- related: ULT-34.12, shared `lib/agents.ts`, different outcome (a definition's model family in the Start branch dialog).
- related: ULT-34.13, shared `extensions/subagents`, different outcome (the family color and the thinking icon in that dialog).
- Milestone: none; m-4 "Improvements to tools" fits, because ULT-49, ULT-66 and ULT-72 are open tasks about how an agent tool behaves.

Suggestions:
- milestone: m-4 "Improvements to tools", because the task is about how an agent reaches a tool, and that milestone holds the open tasks about agent tools.

Questions for the user:
- Which built-in profiles must not gain a tool? The description names them as a tradeoff but names none, and the check shows six definition files with no `tools` list, so the answer decides which of the four options is safe.
- Must the backlog extension's own agents (`tools: [read, bash]`) get the `backlog` tool? They reach the ledger with the CLI today, and this decides whether a warning is enough for them.

Not checked: how each of the four options keeps `denyTools` and the profiles that restrict a tool; the backlog extension's write path; the tool registration on the running host. No repro of an unreachable tool was run, because it needs the UI.

Refinement decision from the user in #117460, answer to question 1685: “So here you are focusing a lot on the supercoordinator, but this applies to any standing agent and any agent in general. We should have a way of deciding if an agent is a closed agent, an open agent, and if extensions can apply to them or not.” Scope is a general tool policy for agent definitions, not a special rule for @ultimate. The exact open and closed behavior and how extensions contribute remain open.

Refinement decision from the user in #117460, answer to question 2145: give each tool a flag for automatic availability, and give agent definitions an open or closed setting. A closed agent uses its fixed list. An open agent uses its list plus eligible tools whose flag enables automatic availability. `denyTools` removes tools the open agent does not want. This is an agent definition rule, not a special rule for the standing agent. Existing workflow grants, defaults for definitions with no new setting, and the exact scope of updates to running conversations still need to be addressed.
<!-- SECTION:NOTES:END -->
