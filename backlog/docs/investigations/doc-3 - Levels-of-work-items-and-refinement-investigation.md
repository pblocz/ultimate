---
id: doc-3
title: 'Levels of work items and refinement: investigation'
type: other
created_date: '2026-12-18T12:12:14Z'
updated_date: '2026-12-18T12:12:19Z'
---
Input for the refinement of ULT-160, "Define the levels of work items and use them in refinement". This document is research. It holds no decision and no scope. The decisions are in the notes of ULT-160.

Source conversation: #296700 (refinement), with three research subagents: #298347 (the project's past research), #298370 (outside sources), #298384 (ledger data). Read on 2026-12-18. The Atlassian and Microsoft pages were also read directly in #296700.

## The question

The user asked for a framework that defines the levels of work items (epic, feature, task, and so on) and uses them in refinement. The user's idea: a refinement starts as a planning step. If it finds the work too big, the task stays high level, the refinement creates the child tasks, and a later refinement refines each child. The user asked for evidence of what works and what does not, from the project's own records and from outside sources, and for the effect on the whole workflow.

## The state of the project on 2026-12-18

- The ledger types are `bug`, `feature`, `enhancement`, `task`, `chore`, `docs`, `spike`, `epic` (`backlog/config.yml`). `epic` is a level. The other types tell the kind of work.
- The board held 185 tasks: 56 `feature`, 19 `task`, 18 `bug`, 10 `enhancement`, 8 `docs`, 5 `chore`, 5 `epic`, 2 `spike`, and 62 with no type.
- The five epics: ULT-34 (14 children, `To refine`), ULT-64 (2 children, Done), ULT-95 (12 children, Done), ULT-116 (6 children, Done), ULT-151 (3 children, `To refine`).
- `extensions/backlog/skills/refine-task/SKILL.md` sizes a task only as `small change` or `one branch`. It has no path to an epic. Work outside the scope becomes a proposed follow-up task.
- The only written rule about levels is in the installation's project instructions (`/workspace/AGENTS.md`): "A parent that groups work has type `epic`."
- The Backlog extension code has no rule for epics. A branch start accepts only `To refine` (refinement) and `To implement` (implementation) (`extensions/backlog/server.ts`, `parseBranchTask`). The `implement` action accepts `To refine`, `To implement` and `In progress`, and relinks the calling branch to the task it names.
- doc-1 (the task template investigation) touches the levels in a few places only: story mapping (activity, task, story), the Jira hierarchy, the Spec Kit layers and the spike. It holds no definition of epic, feature or task.

## The project's own history

### The old sizing and split steps

Before commit `21eb7425a` (2026-12-11), `refine-task` had two steps that the current skill does not have (`git show 21eb7425a^:extensions/backlog/skills/refine-task/SKILL.md`):

- **Step 3, "Lay out the cuts":** "Two or three real cuts, grounded in the code you read. The axes are the components, the risk and the time." It dropped any cut that "leaves the system broken between two tasks".
- **Step 4, "Size the work":** "One branch: one outcome, one component, one set of checks, one implementer in one sitting." "A split: more than one outcome or more than one component." A component was "a unit that has its own owner in the code: an extension folder, `web/`, `server/`, the ledger, a skill."
- **Step 8, the ledger write of a split:** set `type: 'epic'` on the grouping task, create each child with `parent`, name the order of the children in the parent's plan, and copy no dependency or milestone to a child without approval.

### Why they were removed (ULT-83)

- A review of 25 refinement sessions from 6 to 10 December counted "505 question cards, median 20 per session, maximum 49". 57% of the cards got the recommended option with no note. Sessions took "1 to 12 hours". Finished tasks had "430 to 3,000 words of plan and 10 to 44 criteria" (ULT-83 description; #96219, entry 96443).
- 19 of the 505 cards were about cuts (#96219, entry 96376).
- The user: "On the split, I think we should remove that question... most of the times was a useless question. The scope was clear, it was clear the size" (#96219, entry 99618).
- The decision recorded in ULT-83: "No routine question about a split or about how the work goes into the ledger. Most earlier refinements had a clear scope and size." Out-of-scope work became "a follow-up task in its own question".
- Rejected in ULT-83: "two levels of refinement (light and full)".
- The test runs of the new skill asked 4 and 2 questions (ULT-34.9 in #96667, ULT-82 in #96630), then 2 and 1 after annotated examples were added. Limits: the agent played the user, and "No test used a split" (#96219, entry 99271; #99351 finding 4).

### Proposals that came before

- An Opus review of the new skill (#99351, finding 4) proposed: "the approval card approves the epic plan and the list of children, each with a title, an outcome and an order. This session refines the first child. The other children go into the first status with the user's words." The user chose the follow-up task approach at that time (#96219, entry 99618).
- The same review found that "The size rule conflicts with the examples and with INVEST" and proposed: "Split only when the parts can land and work alone" (#99351, finding 5).
- On ULT-57, the user asked about "going from high level to low level" (#40229, entry 40606). doc-1 found "no level above the task".

### A split with its rejected options (ULT-64)

The refinement in #48318 split ULT-64 into ULT-64.1 and ULT-64.2. Rejected options:

- One task: it "holds two outcomes in five components".
- Three tasks: one of them "alone changes nothing visible".
- The second task first: "a branch with no starter would land with no way to ask the user".

## Ledger data: size against trouble

Method (#298384): for the Done tasks with acceptance criteria, the subagent counted the criteria, the owner folders named in the Files list (distinct `extensions/<name>` or top-level folders, a heuristic), and the landing audit rounds. A round is a `Landing audit #` comment or a conversation titled "ULT-n · audit of #m". Audit comments start with ULT-106 (2026-12-13). 88 of 126 tasks had audit data.

Mean audit rounds by group:

| Group | Mean rounds |
|---|---|
| 8 or fewer criteria | 1.7 |
| 9 to 14 criteria | 2.2 |
| 15 or more criteria | 3.3 |
| 2 or fewer owner folders | 1.7 |
| 3 to 6 owner folders | 2.1 |
| 7 or more owner folders | 3.7 |

Spearman rank correlation: 0.20 against criteria, 0.44 against owner folders.

The 15 tasks with the most criteria:

| Task | Criteria | Owners | Rounds | Blocks |
|---|---|---|---|---|
| ULT-34.7 | 44 | 3 | none (built the gate) | – |
| ULT-151.1 | 33 | 3 | 2 | 0 |
| ULT-34.6 | 30 | 2 | none (built the gate) | – |
| ULT-116.3 | 27 | 13 | 3 | 3 |
| ULT-34.5 | 25 | 2 | none (built the gate) | – |
| ULT-46 | 24 | 4 | none | – |
| ULT-34.13 | 22 | 2 | 1 | 0 |
| ULT-109 | 21 | 8 | none | – |
| ULT-95.4 | 21 | 18 | 14 | unknown |
| ULT-158 | 20 | 9 | 3 | 1 |
| ULT-34.10 | 20 | 1 | none | – |
| ULT-116.6 | 19 | 14 | 1 | 0 |
| ULT-60 | 19 | 5 | 2 | unknown |
| ULT-64.2 | 19 | 4 | none | – |
| ULT-95.9 | 19 | 14 | 6 | unknown |

Findings:

- Most blocks were bookkeeping failures: an extra file outside the Files list (ULT-95.10, 95.5, 116.3, 147, 158), a review range that did not end at the submitted tip (ULT-116.3 three times, 153, 95.5), and stale screenshots (ULT-95.5, 142, 150). ULT-34.14 found extra-file blocks in 11 of 26 audited tasks.
- The clearest failure from size is ULT-95.4 (21 criteria, 18 owner folders): 14 audit conversations, then "go and land this manually" (#156910, entry 173863). After the landing, the host failed with "Document 30 (ultimate.automations) requires migration from version 3" (entry 174196), and a fix followed.
- ULT-95.10 had 12 audit records in one afternoon and landed with criteria 14 and 15 unchecked.
- Reopened tasks: ULT-25 (criteria grew from 8 to 12), ULT-63, ULT-150 (8 to 13 after its first close).
- Context: across 46 implementation conversations, only ULT-95.4, 128 and 80 compacted once. No branch ran out of context.

What the data does not support:

- That a fixed count of criteria predicts failure. ULT-34.7 (44 criteria) and ULT-151.1 (33) landed clean.
- That large tasks run out of context.
- That an epic left in `To refine` breaks a tool.
- Block rates before 2026-12-13, because those audits have no comments.

## Ledger data: the epics

| Epic | How it was split | How the children were refined | What happened |
|---|---|---|---|
| ULT-34 | By hand in the research conversation #17425; 34.1 to 34.8 created with "Known scope" and no criteria; 4 children added later | Each in its own branch later (for example 34.5 in #39555, 34.6 in #46709) | The plan's order did not hold. ULT-34.8 collected scope from ULT-43, ULT-50 and ULT-34.7 ("ULT-34.8 owns it") and was never refined. The epic stays `To refine` with 13 of 14 children Done. |
| ULT-64 | In a refinement (#48318), approved by the user | Both children approved in the same session as the epic | Both landed within 1.5 hours. The epic closed 31 minutes after the second child. The cleanest epic. |
| ULT-95 | By the user, by hand, in #124345; 11 children with no criteria | Each in its own conversation (for example #130409, #154234) | The 11-step order mostly held. ULT-95.7 closed before its recorded dependency ULT-95.10. ULT-107 was added later. A planned cleanup task was never filed. Closed by hand 1.5 days after the last child. |
| ULT-116 | In the research conversation #189577; 6 children | 116.1 written directly by user choice; the others each refined separately | A dependency was added during refinement. A follow-up was folded into a sibling. Closed by hand 9.5 hours after the last child. |
| ULT-151 | Findings recorded as 26 decisions in the epic's notes; 3 children | 151.1 refined; it grew to 33 criteria | 151.2 and 151.3 are unrefined. |

Proposed follow-ups and splits:

- Done: ULT-74 (split from ULT-33), 66, 87, 113, 129, 34.11, 64.1 and 64.2.
- Left in `To refine`: ULT-59, 61, 22, 117, 34.8.
- Folded or rejected: the ULT-116.3 follow-up went into ULT-116.4; the user rejected the follow-ups in ULT-151.1 and ULT-95.6 and chose one branch.

## Outside sources

[E] marks evidence (data or a measured result). [P] marks practice guidance.

### Levels in the main frameworks

- **Jira** [P]: stories fit a one- or two-week sprint; epics take "a month or a quarter"; initiatives group epics over several quarters. "Not every user story needs to be part of an epic; some stories are small enough to stand alone." https://www.atlassian.com/agile/project-management/epics-stories-themes
- **Jira hierarchy** [P]: by default Epic is level 1, Story level 0, subtask level -1; paid plans add levels above Epic only. https://support.atlassian.com/jira-software-cloud/docs/configure-custom-hierarchy-levels-in-advanced-roadmaps/ (read from a search snippet)
- **Azure Boards** [P]: backlog items finish within a sprint; a feature "typically includes several user stories... and might take one or more sprints"; an epic "might span several sprints or even releases". One purpose of the levels is to "minimize size variability of your deliverables by breaking down a large feature into smaller backlog items". Bugs can sit at the level of a story or of a task. https://learn.microsoft.com/en-us/azure/devops/boards/backlogs/define-features-epics
- **SAFe** [P]: an epic needs a business case, an MVP and approval; business and enabler epics are two kinds at the same level. https://framework.scaledagile.com/epic. A feature fits one Program Increment, "generally under 2 months"; a capability is a feature that spans several release trains. https://framework.scaledagile.com/features-and-capabilities
- **Scrum** [P]: one level, the Product Backlog Item. Refinement is "breaking down and further defining... into smaller more precise items", and it is ongoing. https://scrumguides.org/scrum-guide.html
- **Shape Up** [P]: the appetite is the time the team wants to spend, not an estimate. A scope is a part "built, integrated, and finished independently". Scopes are found during the build, not planned up front. https://basecamp.com/shapeup/3.4-chapter-13 and https://basecamp.com/shapeup/2.1-chapter-07

In all five frameworks, an item moves down a level when it is too big for the next time box (sprint, increment or cycle).

### Progressive refinement

- **Rolling wave planning (PMBOK)** [P]: plan near-term work in detail and later work at a higher level. https://pmstudycircle.com/rolling-wave-planning/ (secondary)
- **DEEP backlog** [P]: higher-priority items carry more detail; a long, detailed backlog is "a disguised requirements specification". https://www.romanpichler.com/blog/make-the-product-backlog-deep/
- **Splitting by Cynefin domain** [P]: in complex work, "don't try to find all the stories"; build one or two to learn. https://www.humanizingwork.com/the-humanizing-work-guide-to-splitting-user-stories/
- **Definition of Ready** [P]: Mike Cohn recommends against strict rules, which turn it into a stage gate; a size limit is acceptable. https://www.mountaingoatsoftware.com/blog/the-dangers-of-a-definition-of-ready
- **Spec Kit** [P]: code generation starts when the specification is "stable enough", not "complete". https://github.com/github/spec-kit/blob/main/spec-driven.md

### Splitting

- **INVEST** [P]: a good story is Independent, Negotiable, Valuable, Estimable, Small and Testable. "A story split by layer is not valuable." https://xp123.com/invest-in-good-stories-and-smart-tasks/
- **Splitting patterns** [P]: workflow steps, operations, rule variations, data variations, entry methods, major effort, simple and complex, deferred performance, and the spike. Choose the split that lets you throw a piece away. https://www.humanizingwork.com/the-humanizing-work-guide-to-splitting-user-stories/
- **Spike** [P]: a last resort; its acceptance criteria are the questions it must answer (same page). doc-1 also covers the spike.
- **Signals that an item is too big:** the story grows during discussion [P] (Humanizing Work); a scope stays stuck on the hill chart [P] (https://basecamp.com/shapeup/3.4-chapter-13); the task would take a human more than three hours, or the agent hits session limits again and again [P] (https://docs.devin.ai/essential-guidelines/when-to-use-devin); the agent tries to "one-shot" the work and runs out of context [E, qualitative] (https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents).

### Task size and AI coding agents

- **METR time horizon** [E]: in the March 2025 data, models succeeded on almost all tasks under 4 minutes and on under 10% of tasks over about 4 hours. The 50% horizon doubled about every 7 months. https://metr.org/blog/2025-03-19-measuring-ai-ability-to-complete-long-tasks/. Later data: GPT-5 had a 50% horizon of about 2 h 17 min; METR's tasks are well specified and need little context. https://metr.org/time-horizons/
- **Tests passed is not mergeable** [E]: on 18 real issues (mean 1.3 human-hours), Claude 3.7 Sonnet passed the maintainers' tests 38% of the time. None of the 15 reviewed pull requests could merge as-is; they needed about 42 minutes of fixes, and 26 minutes even when the tests passed. https://metr.org/blog/2025-08-12-research-update-towards-reconciling-slowdown-with-time-horizons/
- **SWE-bench Verified** [E]: 38.3% of the original samples had underspecified problem statements. https://openai.com/index/introducing-swe-bench-verified/
- **SWE-Bench Pro** [E]: 1,865 tasks of hours to days across several files; top models score about 23%, against over 70% on Verified. https://arxiv.org/abs/2509.16941
- **Anthropic, long-running harness** [E, qualitative]: the agent did too much at once and declared victory early. "Work on only one feature at a time... turned out to be critical." Each session must end in a state that could merge. https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents
- **Anthropic, building effective agents** [P]: use orchestrator and workers when "you can't predict the subtasks needed"; add complexity only when it improves the result. https://www.anthropic.com/engineering/building-effective-agents
- **Devin** [P]: keep sessions small and split large work into "focused sessions that build on each other". https://docs.devin.ai/essential-guidelines/when-to-use-devin
- **Kiro** [P]: requirements, design and tasks files; a parent task completes when its subtasks complete; many small feature specs, not one spec for the whole codebase. https://kiro.dev/docs/specs/ and https://kiro.dev/docs/specs/best-practices/

Sources from the earlier research in #17425 (entry 17848):

- **EPIC** (arXiv 2610.07534): agents "fill gaps with assumptions, overlook bundled requirements, and declare incomplete work finished".
- **FeatBench** (arXiv 2509.22237): agents implement more than the request asks for; the best model resolved 29.94% of tasks.
- **Google, small changes**: "100 lines is usually a reasonable size... 1000 lines is usually too large." https://google.github.io/eng-practices/review/developer/small-cls.html
- **Co-Coder** (arXiv 2606.00953): split on dependencies, not on files: "File lists are the wrong seam".

### Failure modes of hierarchies

- **Big, stale backlogs** [P]: Shape Up calls backlogs "a big weight". https://basecamp.com/shapeup/2.1-chapter-07
- **Children planned up front go stale** [P]: to-do lists "grow as the team makes progress". https://basecamp.com/shapeup/3.4-chapter-13
- **Tools expect stale parents** [P]: Azure gives a sample query for "features... active for more than 90 days with no child items updated in the last 30 days". (Azure page above)
- **Epics that never close** [secondary, anecdotal]: https://www.scrum.org/forum/scrum-forum/69606/endless-epics
- **Level mixed with kind** [P]: SAFe's "enabler" is a kind at every level, and Azure's "Value Area" field is a kind, separate from the level. (SAFe and Azure pages above)
- **Review is the new bottleneck** [P]: teams that let AI write stories see "a lot of half-reviewed work slipping through". https://www.humanizingwork.com/ai-is-making-us-rethink-sprint-length-story-count-and-team-size/

## What the evidence supports

1. Every framework defines a level by its time box. In this project, the time box is one implementation branch with one landing.
2. Agent success falls steeply with task length, and passing tests do not make a change mergeable. Small units are the main lever. [E]
3. In this ledger, the count of owner folders follows audit trouble more than the count of criteria. The clear rise starts at seven or more owner folders.
4. A routine split question did not work here: it was rarely useful and the user removed it.
5. Children refined one at a time, close to their work, worked for ULT-95 and ULT-116. Approving the first child with the epic worked best (ULT-64). Outside guidance agrees on late refinement, but no source measures it.
6. Children with no outcome and no owner stalled and collected deferred scope (ULT-34.8, ULT-151.2, ULT-151.3).
7. An epic needs upkeep: its order drifted and its close came late or not at all.
8. Kind and level are separate axes in SAFe and Azure Boards. The ledger's `feature` is a kind, while in Azure Boards "feature" is a level.

## Open questions the sources do not settle

- How much rework comes from children refined up front, compared with children refined just before their work. No source gives data.
- Whether the agent task-length results carry over to work in a mature repository with project rules. METR's tasks need little context.
- The right size of one branch in files or owner folders. The sources give hours of human time or "XS, S, M".
- Whether a fixed list of children helps an agent (Anthropic's feature list) or hurts it (Shape Up's discovered scopes).
- When an epic closes if new children keep appearing. No source gives a rule.
- Whether an agent splits better than a person, or makes more items than the person can review.

## Sources

1. Epics, stories, and initiatives, Atlassian. https://www.atlassian.com/agile/project-management/epics-stories-themes
2. Configure custom hierarchy levels, Atlassian Support. https://support.atlassian.com/jira-software-cloud/docs/configure-custom-hierarchy-levels-in-advanced-roadmaps/
3. Define features and epics, Microsoft Learn. https://learn.microsoft.com/en-us/azure/devops/boards/backlogs/define-features-epics
4. Epic, Scaled Agile Framework. https://framework.scaledagile.com/epic
5. Features and Capabilities, Scaled Agile Framework. https://framework.scaledagile.com/features-and-capabilities
6. The Scrum Guide. https://scrumguides.org/scrum-guide.html
7. Shape Up, chapters 7 and 13, Basecamp. https://basecamp.com/shapeup/2.1-chapter-07 and https://basecamp.com/shapeup/3.4-chapter-13
8. Rolling wave planning (secondary, quotes PMBOK). https://pmstudycircle.com/rolling-wave-planning/
9. Make the product backlog DEEP, Roman Pichler. https://www.romanpichler.com/blog/make-the-product-backlog-deep/
10. The Humanizing Work guide to splitting user stories. https://www.humanizingwork.com/the-humanizing-work-guide-to-splitting-user-stories/
11. The dangers of a Definition of Ready, Mike Cohn. https://www.mountaingoatsoftware.com/blog/the-dangers-of-a-definition-of-ready
12. Spec-driven development, GitHub Spec Kit. https://github.com/github/spec-kit/blob/main/spec-driven.md
13. INVEST in good stories, and SMART tasks, Bill Wake. https://xp123.com/invest-in-good-stories-and-smart-tasks/
14. When to use Devin, Cognition. https://docs.devin.ai/essential-guidelines/when-to-use-devin
15. Effective harnesses for long-running agents, Anthropic. https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents
16. Building effective agents, Anthropic. https://www.anthropic.com/engineering/building-effective-agents
17. Measuring AI ability to complete long tasks, METR. https://metr.org/blog/2025-03-19-measuring-ai-ability-to-complete-long-tasks/
18. Time horizons, METR. https://metr.org/time-horizons/
19. Research update: reconciling slowdown with time horizons, METR. https://metr.org/blog/2025-08-12-research-update-towards-reconciling-slowdown-with-time-horizons/
20. Introducing SWE-bench Verified, OpenAI. https://openai.com/index/introducing-swe-bench-verified/
21. SWE-Bench Pro, arXiv 2509.16941. https://arxiv.org/abs/2509.16941
22. Kiro specs and best practices. https://kiro.dev/docs/specs/ and https://kiro.dev/docs/specs/best-practices/
23. Endless epics, Scrum.org forum (anecdotal). https://www.scrum.org/forum/scrum-forum/69606/endless-epics
24. AI is making us rethink sprint length, story count and team size, Humanizing Work. https://www.humanizingwork.com/ai-is-making-us-rethink-sprint-length-story-count-and-team-size/
25. EPIC, arXiv 2610.07534; FeatBench, arXiv 2509.22237; Co-Coder, arXiv 2606.00953 (cited from #17425, entry 17848).
26. Small CLs, Google engineering practices. https://google.github.io/eng-practices/review/developer/small-cls.html
27. doc-1, Task template quality: investigation (`backlog/docs/investigations/`).
