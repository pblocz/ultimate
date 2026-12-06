---
id: ULT-20
title: Integrate Plannotator plan review with the plan extension
status: To refine
assignee: []
created_date: '2026-12-05T23:45:52Z'
updated_date: '2026-12-06T16:29:32Z'
labels:
  - spike
  - tooling
dependencies: []
priority: medium
ordinal: 20000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "create another task for plannotator integration".

Plannotator (plannotator.ai, github.com/backnotprop/plannotator, MIT / Apache-2.0 as published) is a local browser review surface for coding agents. It opens an agent's plan, lets a person comment on exact text, mark text for removal, edit the Markdown, and then either send structured feedback for a revision or approve. It also reviews code diffs. Its published docs list a Pi extension ("Use Plannotator with Pi", updated 2026-10-05): install the extension, review plans without making the agent wait, plus code review, document annotation and last-message review.

Ultimate runs on Pi, so the question is what integration means here. Today Ultimate has its own plan surface: `extensions/plan` (`server.ts`, `body.tsx`, `progress.tsx`, `ui.tsx`, `web.tsx`, `refs.ts`) tracks steps and progress, and design plans sit as Markdown in `/repo/plans`. Review feedback reaches a branch through a message.

Open questions for the research:
- Does the Plannotator Pi extension install into the Pi runtime Ultimate ships, and does it work when the plan lives in the `plan` extension rather than in a Pi plan file?
- Does an approval from Plannotator have to land as a message to the branch, a plan step, or a workspace submit gate?
- Does a second review surface duplicate the plan panel enough to be worth it, and what does it add (line-exact comments, editing, code review)?
- Licence and dependency cost: Plannotator runs locally, so check what it installs and which port it binds.

Suggested first slice: a spike that installs the extension against a disposable instance and records what it can read and return. No production change in the spike.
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
ULT-34.3 (refinement skill) ends with an approval ask; Plannotator may later give a better approval surface (#17425).
<!-- SECTION:NOTES:END -->
