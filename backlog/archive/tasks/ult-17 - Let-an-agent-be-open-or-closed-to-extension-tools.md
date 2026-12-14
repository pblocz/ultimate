---
id: ULT-17
title: Let an agent be open or closed to extension tools
status: To implement
assignee: []
created_date: '2026-12-05T22:57:49Z'
updated_date: '2026-12-14T12:30:40Z'
labels:
  - spike
milestone: m-4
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

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A definition that lists tools and carries no `open` offers exactly those tools, plus the grants it has today, and it does not receive a marked tool that it does not list. Check: the selector's fast test and `pnpm test --run test/ultimate.test.ts`.
- [ ] #2 An open definition offers its list plus the parent's marked tools: an unlisted marked tool is offered, an unlisted unmarked tool is not, an explicitly listed unmarked tool is, and a grant is kept. Check: the selector's fast test.
- [ ] #3 `denyTools` removes a marked tool from an open definition. Check: the selector's fast test.
- [ ] #4 A definition with no tools list still inherits every tool, with or without `open`, and its tool set does not change. Check: the selector's fast test.
- [ ] #5 The `backlog` tool carries the mark, and the standing `@ultimate` offers `backlog` although its file does not list it and no overlay applies. Check: `pnpm test --run test/ultimate.test.ts`, with `backlog` named as an expected tool.
- [ ] #6 A definition save that does not carry `open` keeps the value the file holds, and a reread shows the definition still open. Check: `pnpm test --run extensions/subagents/test/`.
- [ ] #7 `docs/subagents.md` and the subagents README document `open` beside `tools` and `denyTools`, including that it has no effect without a list; `extensions/README.md` tells an author who adds a tool what to decide and how to mark it. Check: read the three documents.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
### Problem

An extension can register a tool that its intended agent never receives, and nothing shows the gap.

The Backlog extension writes and commits the ledger through a `backlog` tool. The shipped `@ultimate` definition names its tools one by one, and `backlog` was not in that list, so the agent used the shell command instead and its ledger write got no commit. A user overlay now names the tool. Every later extension tool needs the same edit in every definition that should receive it, and a definition gives no sign that it expects extension tools at all.

**Why:** the user: agents should say whether they take tools from extensions, instead of every definition being a fixed list that a person must extend by hand. Success: an extension adds a tool, marks it, and the agents that accept extension tools receive it without an edit to their definition.

### Outcome

Every tool can say that agents may receive it automatically, and every agent definition can say whether it is open to those tools or closed. `@ultimate` is open and receives the `backlog` tool without naming it.

### Approach

A tool registration gains one optional field that marks the tool as automatic. A definition gains one optional field, `open`, that makes it an open agent. Closed is the default for a definition that lists its tools, so nothing that exists today changes.

The selector in `lib/agents.ts` that standing agents, subagents and personas already use decides the offered tools: for an open definition, its own list plus the parent's tools that carry the mark; for a closed one, its list as today. The existing rules stay, and in their order: `denyTools` removes any tool, a caller's exclusions still apply, and the grants that add `agent_message` still work. A definition with no tools list already receives every tool, so `open` changes nothing there; the docs say so.

The field needs a place in the type, because extensions call Pi's `defineTool` directly. The Backlog tool passes the field, and the type accepts it, so an extension marks its own tool where it creates it.

`open` is part of the definition file that the Agents panel writes. The panel shows no control for it yet, so its save keeps the value that the file already holds.

Docs: `docs/subagents.md` and the subagents README document `open` beside `tools` and `denyTools`, including that it has no effect without a list. The extension guide, `extensions/README.md`, tells an author who adds a tool to decide whether agents may receive it automatically, and to mark the ones they should.

```mermaid
flowchart LR
  ext["extension registers a tool"] -- "automatic mark" --> sel["shared selector"]
  def["agent definition: open or closed"] --> sel
  sel -- "offered tools" --> who["standing agent, subagent, persona"]
```

### Scope

**Size:** small change: `lib/`, one shipped definition, the Backlog tool, two documents and tests.

**Non-goals:**
- Do not mark any other extension's tools, and do not change any other shipped definition. The flag exists for them; this task proves it on one tool.
- Do not remove the existing grants or their order against `denyTools`.
- Do not make the branch start apply a coordinator definition's tool list. No shipped coordinator sets a list, so nobody sees the gap. ULT-123 owns it.
- Do not add a control for `open` to the Agents panel. A save from the panel must not drop the value. ULT-122 owns the switch.
- Do not edit the user's overlay at `~/.ultimate/agents/ultimate.md`, which names `backlog`, `ddgs_search` and `ddgs_extract`. Its `backlog` entry becomes redundant, and the user can remove it there.
- Do not change a conversation that is already configured: it keeps the tools it stored until it is configured again.
- Do not change what `deferred` means, or which tools a definition that names a deferred tool receives.

**Files:**
- `lib/agents.ts`: parse `open`, select the offered tools for an open definition, and serialize the field.
- `lib/`: the type that carries the automatic mark on a tool.
- `extensions/backlog/server.ts`: the tool carries the mark.
- `extensions/supercoordinator/agents/ultimate.md`: `open: true`.
- `extensions/subagents/server.ts` and `refs.ts`: a save that does not carry `open` keeps the value in the file.
- `extensions/subagents/README.md`: the frontmatter reference.
- `docs/subagents.md`, `extensions/README.md`: the field, and what an author decides when adding a tool.
- `test/`: the selector tests, and the standing agent's tool assertion in `test/ultimate.test.ts`.

**Related tasks:**
- ULT-30, Extend the backlog tool with the read actions: adds read actions to the same tool, so it touches the same file without an order requirement.
- ULT-32, Warn when bash writes the ledger with the Backlog CLI: the guard that this task makes unnecessary for `@ultimate`, but still useful for other agents.

### Decisions

1. A tool carries a mark and an agent definition is open or closed: the user's design. An open agent receives its own list plus the tools that carry the mark, and `denyTools` still removes any tool. [user]
2. Closed is the default for a definition that lists its tools, which keeps today's behaviour for every existing definition. [user]
3. This change marks the `backlog` tool only and makes the shipped `@ultimate` definition open. [user]
4. The docs cover the extension side and the subagents side, so an author who adds a tool knows what to decide. [user]
5. The branch fix and the Agents panel switch are separate tasks, because the reported gap needs neither. [user]

### Choices I made

- The definition field is `open`, a boolean, and its absence is closed: one word that reads as the user's own term.
- `open` changes nothing for a definition with no `tools` list, and there is no parse error for that case: such a definition already receives every tool, and a rule against it would add a condition without a difference.
- The automatic mark is a field on the tool registration, so each extension states it where it creates the tool, and the shared selector reads it from the parent's tools.
- A marked tool obeys the same load rules as a listed one, deferred tools included. This task marks no deferred tool.
- The panel's save keeps the current `open` value when the request does not carry it, in the way the save already keeps `skills`, so no UI work is needed here.
- The task joins the existing milestone m-4, Improvements to tools.
<!-- SECTION:PLAN:END -->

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

Approved by the user on 2026-12-14 in #117460.

Refinement decisions in the user's words (#117460):
- Answer to question 2145: “we are saying that we are going to add an attribute to each tool, that is if it's automatically available to agents or not, then we also are going to add an attribute to agents, that is if it's a closed or open agent, where a closed agent has a fix list of tools and then an open agent has any tool that is on its list plus any tool that is added as as that has this that attribute for providing it. And then agents will also have like an open agent will also have this deny tool to remove any tool that it does that it doesn't explicitly want.” Answer to 1685: the rule applies to any standing agent and any agent in general, not to @ultimate.
- The change marks the `backlog` tool only (answer 1a to question 2175).
- The Agents panel switch and the question whether the branch start applies the definition's tools list are follow-up tasks, agreed through an independent review the user accepted (#207312).

Rejected: Let @ultimate opt in to each extension by name: still needs one edit per extension, and the user asked for a rule that holds for any agent.
Rejected: Keep the lists and report a missing expected tool: detection cannot know which agent should receive a tool, and other agents that inherit tools hide the gap.
Rejected: Let @ultimate inherit every enabled tool: the standing definition would gain every specialist tool by default.
Rejected: Default an explicit-list definition to open: every existing listed agent, such as scout and the landing audit, would gain marked tools without an edit.
Rejected: Fail to parse `open: false` with no tools list: such a definition already receives every tool, so the rule would add a condition without a difference.
Rejected: Mark the ddgs tools in this task: they belong to a user extension outside this repository.

Follow-up tasks: ULT-122 (switch in the Agents panel, depends on this task) and ULT-123 (branch start applies the coordinator's tools list). Both in m-4.

Title changed from "Find a better way to give an agent an extension's tools than a hardcoded list" to the recorded title, because the task now implements the approved design. Reported to the user.

User decision in #207312 (answer to message 2243): replaced by ULT-124, "Let @ultimate inherit every tool and deny only the workflow tools". The `@ultimate` definition drops its `tools` list and uses `denyTools` for `workspace`, `conclude` and `subagent`. The tool mark and the `open` field are not built. Archived at the user's request.
<!-- SECTION:NOTES:END -->
