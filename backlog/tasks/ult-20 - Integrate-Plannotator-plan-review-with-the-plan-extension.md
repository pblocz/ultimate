---
id: ULT-20
title: Integrate Plannotator plan review with the plan extension
status: To refine
assignee: []
created_date: '2026-12-05T23:45:52Z'
updated_date: '2026-12-09T19:33:39Z'
labels:
  - spike
  - tooling
dependencies: []
priority: medium
ordinal: 20000
complexity: 3
effort: 3
uncertainty: 4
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

## Triage 2026-12-09, checked at bc94304c

Origin: #10778, "create another task for plannotator integration". Created in 2e9bdfd2e. Siblings: ULT-19.

Record: type none; no criteria and no plan; 4 open points in the task.

Estimate: complexity 3, effort 3, uncertainty 4; size: report.
- The report covers six files of `extensions/plan`, and four open points need the user or an experiment.

Claims tested:
- "Integrate Plannotator plan review" (no integration today): holds. Evidence: `grep -rniI plannotator --exclude-dir=node_modules --exclude-dir=.git .` prints only the ULT-20 and ULT-34.3 task files.
- "Ultimate runs on Pi": holds. Evidence: `grep -n "pi-" package.json` prints `@earendil-works/pi-durable` and five more Pi packages at 1.7.0.
- "`extensions/plan` (`server.ts`, `body.tsx`, `progress.tsx`, `ui.tsx`, `web.tsx`, `refs.ts`)": holds. Evidence: `git ls-files extensions/plan` prints all six, plus `README.md` and three test files.
- "design plans sit as Markdown in `/repo/plans`": holds. Evidence: `ls /repo/plans | wc -l` prints 31, all `.md`.
- "Its published docs list a Pi extension": holds. Evidence: `curl -sS -o /dev/null -w '%{http_code}' https://docs.plannotator.ai/open-source/agents/pi` prints 200, and the page is titled "Use Plannotator with Pi".
- "MIT / Apache-2.0 as published": false for the MIT part. Evidence: `curl -sS https://api.github.com/repos/backnotprop/plannotator` prints `"key": "apache-2.0"` and `"spdx_id": "Apache-2.0"` only.
- "updated 2026-10-05": not tested. Evidence: the fetched page shows no update date. A test needs the last commit date of the docs source for that page.
- Title: the title claims more than the description shows, because it says "Integrate" while the first slice is a spike with no production change.

Paths checked: `extensions/plan`, `extensions/plan/server.ts`, `extensions/plan/refs.ts`.

Context:
- Today: `extensions/plan/server.ts:147` and `:188` define a tool named `plan`; the extension keeps epics and tasks in the durable document `ultimate.plan` and shows them in a panel drawn by `web.tsx`.
- The docs of the Plannotator Pi extension say it "provides Pi's plan tool and slash commands", so the two tools use the same name `plan` (`https://docs.plannotator.ai/open-source/agents/pi`).
- The same page has a section "Hand an approved plan to another extension", which sets `executionMode` in the Pi config. It bears on the first and second open questions.
- "Review feedback reaches a branch through a message": `grep -rn "agent_message" extensions/coding-workflow/skills/coding-review/SKILL.md` prints nothing, and `coding-review/SKILL.md:14` says the reviewers report and the coordinator merges the reports.
- ULT-34.3 (Done) tells what it expects: "- ULT-20 (Plannotator plan review) may later give a better approval surface." It gives no work to this task.
- The task note cites #17425. The origin message is in #10778.
- related: ULT-34.3, the approval ask at the end of a refinement.
- related: ULT-22, which read `extensions/plan/server.ts` as an input to its design; different outcome.
- Milestone: none; m-4 fits, because ULT-49 and ULT-66 in it are spikes on a tool that waits for a person's answer.

Suggestions:
- milestone: m-4 "Improvements to tools", because ULT-49 and ULT-66 are spikes about a tool that waits for a person, the same subject as this spike on a review surface (labels `spike`, `tools` against this task's `spike`, `tooling`).
- type: `spike`, because the task delivers a report and says "No production change in the spike".

Questions for the user:
- Is a second review surface beside the plan panel acceptable, or must a review stay in the plan panel? The facts do not settle it, and the answer decides whether the spike tests a replacement or an addition.
- Does the spike install the extension in the running Pi runtime? That write can land under `/opt/ultimate` or outside `/home/node`, which a container recreate removes.

Not checked: the docs update date; whether the Plannotator Pi extension installs into the Pi runtime that Ultimate ships; which port Plannotator binds; the install run itself, because no disposable instance was started.
<!-- SECTION:NOTES:END -->
