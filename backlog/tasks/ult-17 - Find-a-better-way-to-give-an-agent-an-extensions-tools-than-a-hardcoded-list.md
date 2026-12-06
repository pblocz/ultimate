---
id: ULT-17
title: Find a better way to give an agent an extension's tools than a hardcoded list
status: To refine
assignee: []
created_date: '2026-12-05T22:57:49Z'
updated_date: '2026-12-06T16:29:32Z'
labels:
  - spike
dependencies: []
priority: medium
ordinal: 17000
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
