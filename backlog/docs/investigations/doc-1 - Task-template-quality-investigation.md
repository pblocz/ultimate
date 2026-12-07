---
id: doc-1
title: 'Task template quality: investigation'
type: other
created_date: '2026-12-07T02:08:36Z'
updated_date: '2026-12-07T02:08:40Z'
---

Input for the refinement of the task that asks for a better ready task template. This document is research. It holds no decision and no scope. Refinement reads it, reads the sources it needs, and then decides the scope with the user.

Source conversation: #40229. Read on 2026-12-07.

## The question

The parts of a ready task live in two places: the template `extensions/backlog/skills/refine-task/assets/ready-task.md`, and Step 5 of the skill `extensions/backlog/skills/refine-task/SKILL.md`. ULT-34 decision 5 states the same Definition of Ready.

The user asked two questions. First: does that set of parts match what the software development sources say a good task holds? Second: does it match what the AI agent sources say an agent needs to build the task well? The user suspected two gaps: the problem, and the path from the high level to the low level.

## The template as it is today

The template holds these parts, in field order:

1. **Why**: the user's reason, in their words, and what success looks like to them.
2. **Outcome**: one sentence. What is true when the work lands.
3. **Size**: one branch, or a split, with the files and the components in plain words.
4. **Non-goals**: "Do not" commands. The change that a reader might expect, and the result that would make the work a failure.
5. **Decisions**: numbered, one closed question each, marked `user`, with the task or the conversation where the user closed it.
6. **Files**: one line per file or folder that the work may change, and what changes there.
7. **Boundary**: a small mermaid diagram, only when the work touches more than one component.
8. **Acceptance criteria**: one requirement each, with the check that proves it.

The skill adds these rules: one name for each thing; one requirement in each criterion; a check gives the same answer each time it runs; copy a configured value exactly; a person checks the whole task in two minutes.

## Method

Two passes on 2026-12-07, with web search and page extraction. Each source below was read, not recalled. Pass 1 covers software development practice. Pass 2 covers AI agent practice. Each part is reported as the source states it.

Two sources are secondary summaries and are marked as such. Every claim about a vendor's practice comes from the vendor page where one was reachable.

---

# Pass 1: software development sources

## Definition of Ready (Microsoft, Code With Engineering Playbook)

URL: https://microsoft.github.io/code-with-engineering-playbook/agile-development/team-agreements/definition-of-ready/

The Definition of Ready is the team agreement about how complete a story must be before the team can commit to it. The page lists these checklist items:

- The description holds the details, including the input values that the work needs.
- The acceptance criteria are clear and complete.
- The story addresses the business need.
- The acceptance criteria are measurable.
- The story is small enough for a short time, and large enough to give value.
- The story is not blocked: not by unfinished work, and not by a deliverable from another team.

Two rules on the page matter for a template:

- The checklist must hold items that apply broadly. An item that fits one story in fifty is overhead in the rest.
- Update the checklist when the team keeps finding the same missing information.

## INVEST in Good Stories, and SMART Tasks (Bill Wake, xp123, 2003)

URL: https://xp123.com/invest-in-good-stories-and-smart-tasks/

A good story is:

- **Independent**: it does not overlap another story, and the team can schedule it in any order.
- **Negotiable**: the story captures the essence, not the detail. The detail is co-created, but the story still gets notes as it goes.
- **Valuable**: the value goes to the customer. A story split by layer is not valuable. A split goes vertically through the layers.
- **Estimable**: the team can size it.
- **Small**: it fits a short time.
- **Testable**: a test can confirm it.

The article also repeats Ron Jeffries' three components of a story: **Card** (the medium), **Conversation** (the discussion around it), **Confirmation** (the tests that verify it). The card is not the whole story.

The article pairs INVEST with **SMART** for tasks. That is the only source in this pass that treats a task, as distinct from a story, as its own artifact with its own qualities.

## Shape Up, "Writing the Pitch" (Basecamp, Ryan Singer)

URL: https://basecamp.com/shapeup/1.5-chapter-06

A pitch has five ingredients:

- **Problem**: the raw idea, a use case, or something seen that motivates the work.
- **Appetite**: how much time the team wants to spend, and how that constrains the solution.
- **Solution**: the core elements, in a form that a reader understands at once.
- **Rabbit holes**: the details of the solution that are worth calling out to avoid trouble.
- **No-gos**: what is excluded on purpose, to fit the appetite or to make the problem tractable.

The page states the reason for the problem part: "It's critical to always present both a problem and a solution together." A solution without a problem gives no test of fitness. It also states the best form of a problem: "The best problem definition consists of a single specific story that shows why the status quo doesn't work."

The appetite part is the one thing in this pass that bounds the work by time, not only by scope.

## Working Backwards PR/FAQ (Amazon)

Primary resource: https://workingbackwards.com/resources/working-backwards-pr-faq/
Guide used: https://www.koji.so/docs/working-backwards-pr-faq-guide (secondary summary of the method)

Amazon writes a press release and a FAQ before any code. The press release answers three questions: who is the customer, what problem this solves, and why the solution is remarkable. Its usual parts are: a headline, a subheading that names the customer and the benefit, the customer problem, the solution, a quote from a leader, a description of how the product works, a quote from a customer, and a call to action. The FAQ holds the open questions and the risks.

Two rules travel to a task: the problem comes before the solution, and the document names the person the work serves.

## Design Docs at Google (Malte Ubl)

URL: https://www.industrialempathy.com/posts/design-docs-at-google/

The parts:

- **Context and scope**: the objective background facts. The page asks for a section "entirely focused on objective background facts".
- **Goals and non-goals**: a short list. A non-goal is not a negated goal. It is something that could reasonably be a goal and is chosen not to be one.
- **The actual design**: an overview first, then the details. The system context diagram, the API sketch and the data storage notes belong here.
- **Alternatives considered**: the designs that would also have reached the goal, with the trade-offs of each. The page calls this "one of the most important ones", because it shows why the selected design is best.
- **Cross-cutting concerns**: security, privacy, observability. The page says a team should standardize its own list.

## Spec Kit (GitHub)

Templates read: `templates/spec-template.md`, `templates/plan-template.md`, `templates/tasks-template.md` at https://github.com/github/spec-kit

Spec Kit splits one feature into three layers.

- **Spec**: user scenarios, each with a priority, a reason for the priority and an independent test; acceptance scenarios in Given/When/Then form; edge cases; functional requirements numbered `FR-001`, `FR-002`; requirements that are unclear marked `[NEEDS CLARIFICATION]`; key entities; measurable success criteria numbered `SC-001`.
- **Plan**: the technical context (language, dependencies, storage, testing, target platform, performance goals, constraints, scale), a check against the project constitution, and the project structure.
- **Tasks**: phases, the story each task serves, exact file paths, a `[P]` mark for work that can run in parallel, and the dependencies between phases.

Three mechanisms are worth naming:

- The `[NEEDS CLARIFICATION]` marker keeps an open question visible in the artifact instead of in a chat.
- The success criteria are measurable and separate from the acceptance criteria.
- A task names the file paths and its place in the order.

## Story mapping (Jeff Patton)

URL: https://jpattonassociates.com/story-mapping/

A story map holds a backbone of high level activities in narrative order, the tasks under them, and the stories under the tasks. A release cuts across the map. The hierarchy is explicit: an activity, a task and a story are three different levels, and a reader can see where one work item sits.

## Architecture Decision Records (Michael Nygard, adr.github.io)

URL: https://adr.github.io/

The common record holds a title, a status, the context, the decision and the consequences. The parts that travel to a task: a decision records the context that made it necessary, and the consequences that follow from it.

## Spike (timeboxed investigation)

URLs: https://www.wrike.com/agile-guide/faq/what-is-a-spike-story-in-agile/ and https://www.geeksforgeeks.org/software-engineering/what-is-a-spike-in-agile/ (both secondary)

A spike is a timeboxed investigation that answers one question, so that the team can size or design the real work. It produces knowledge, not shippable behaviour. A task that holds an open question is often a wrong task: the spike is the task that closes the question first.

---

# Pass 2: AI agent sources

## Claude Code best practices (Anthropic)

URL: https://www.anthropic.com/engineering/claude-code-best-practices

The page names four reasons a session goes wrong, and one setup step for each.

1. **The agent builds something different from what you had in mind, or it rediscovers the same fact in every session.** Fix: tell the agent what it cannot see. "Only write down what Claude can't find by reading the repo, or what it would otherwise spend time rediscovering every session." The test before writing anything down: could it find this by reading the code, and would it actually go and look? If both are yes, leave it out.
2. **The agent says it is done and it is not.** Fix: give it a check to run. "Claude stops when the work looks done. If it has nothing to run that tells it whether the work actually is done, 'looks done' is all it has to go on." The check can be a test file, a build exit code, a linter, a script that diffs against a fixture, or a screenshot next to a mockup. The page also says to ask the agent for evidence.
3. **The agent does something that must never happen, or skips a step that must always happen.** Fix: enforce it. "A prompt alone can't guarantee either of those." A rule that cannot have an exception belongs in a hook or a permission, not in a sentence.
4. **The work costs more than it is worth.** Fix: change a default.

The page also gives the shape of a specific prompt. Name the file, describe the symptom, and say what "fixed" looks like. Its example turns "fix the login bug" into a prompt that names `src/auth/`, asks for a failing test that reproduces the bug, then asks for the fix. A preference between two reasonable approaches is exactly the kind of information the code does not hold, so the task must state it.

## Effective context engineering for AI agents (Anthropic)

URL: https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents

Context is a finite resource that degrades as it fills. The aim is the smallest set of high signal tokens that still produces the wanted behaviour. For a task this means: give paths and pointers, and let the agent read the code, instead of pasting architecture into the task.

## AGENTS.md

URL: https://agents.md/

AGENTS.md is a predictable place for the instructions a coding agent needs: the build steps, the test commands and the conventions that a human README does not hold. The pattern matters for a task template because the environment facts live in one agreed place, and the task can point at it instead of repeating it.

## Kiro specs and EARS notation

URLs: https://kiro.dev/docs/specs/feature-specs/ and https://kiro.dev/docs/specs/

One feature becomes three files: `requirements.md` ("What should this do?"), `design.md` ("How will we build it?") and `tasks.md` ("In what steps?"). The requirements use EARS:

```
WHEN <condition or event>
THE SYSTEM SHALL <expected behaviour>
```

The page gives the four benefits it claims: clarity, testability (a requirement translates directly to a test case), traceability, and completeness. The task list is executed by the agent, and independent tasks run in parallel waves.

EARS itself is documented at https://en.wikipedia.org/wiki/Easy_Approach_to_Requirements_Syntax. Its five requirement types are ubiquitous, event driven, state driven, unwanted behaviour, and optional feature. The Wikipedia article states that EARS has become a favoured syntax for spec driven development because a large language model can parse its constrained natural language.

The reason this matters for a task template: a criterion that is written in a fixed syntax is machine checkable, and a criterion in free prose is not.

## Agent task specification

URLs: https://www.datamin.org/wiki/task-specification and https://weaveos.com/glossary/agent-task-specification (both secondary, glossary pages)

A task specification records the intended outcome, the relevant inputs, the constraints, the authority and the completion conditions for one delegated workflow.

The parts that travel to a template:

- Natural language leaves assumptions out, and an agent will choose a convenient interpretation and act on it. The task makes the important assumptions explicit, and leaves the low consequence choices open.
- Separate success from permitted means. The specification connects a consequential action to its approval condition.
- Provide an escalation route when the constraints conflict or the evidence is insufficient.
- Track changes to the task, so another agent or a person can continue without an outdated summary.

The page states that its structure is an editorial adaptation of requirements management concepts, not a standard.

## Agentic Behavior Engineering (Microsoft Learn)

URL: https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/agentic-behavior-engineering

The key artifact is a **behavior contract** for one bounded situation. It specifies:

- the situation, the actors and the scope where the contract applies;
- the acceptable outcomes and the required characteristics of the result;
- the prohibited conclusions, disclosures, actions and side effects;
- the evidence required before the agent concludes or acts;
- the behaviour when the evidence is insufficient or a dependency fails;
- the escalation, approval and stop conditions.

The page states the principle: "make software obligations explicit". The contract also makes the security and responsible AI requirements explicit, and defines them at design time so that verification can use them.

This is the strongest agent source in this pass. Five of its six parts have no equivalent in the current template.

## Subagent delegation and context isolation

URLs: https://www.langchain.com/blog/organizing-context-in-a-multi-agent-harness and https://vikasgoyal.github.io/agentic/patterns/context-isolation/

A subagent starts with a fresh context. A parent hands it a brief that is self contained: what to find, where to look, and what to return. The subagent reports a distilled result, not its working trace. The consequence for a task template: the task must stand alone, because the implementer may never see the conversation that wrote it.

---

# The two passes compared

## Where both passes agree

An agreement between the two passes is a stronger signal than either pass alone.

| Part | Pass 1 form | Pass 2 form |
|---|---|---|
| A check that proves the work | "Measurable acceptance criteria" (Definition of Ready), "Testable" (INVEST) | "A check that comes back pass or fail". Without it, "looks done" is all the agent has |
| A boundary on what may change | Scope in the design doc | The paths the run may change, which limits the damage |
| Non-goals | No-gos (Shape Up), non-goals (Google) | Prohibited actions (behavior contract), rules the harness enforces |
| A small unit | Small and not blocked (Definition of Ready, INVEST) | One task fits one context and ends in one check |
| The order | Dependencies and release slices (Definition of Ready, story mapping, Spec Kit) | Waves of independent tasks, because the agent runs them in sequence |
| One name for each thing | Traceability (EARS, Spec Kit `FR-001`) | A machine-checkable criterion needs stable names |

## What only pass 2 adds

1. **The evidence the run must return**: the command output, the test result, the screenshot, the diff. The behavior contract calls it the evidence required before the agent concludes. The Claude Code page says to ask for it.
2. **The permitted means**: the files, the commands, whether a new library is allowed, whether the run may push. Success and permitted means are separate.
3. **The stop and ask conditions**: what ends autonomy. A missing decision, a conflict between constraints, a failed dependency, a change outside the file list.
4. **The environment facts**: the command that runs the check, the variables the tests need. The agent cannot get these from the code.
5. **Just in time context**: pointers to paths and docs, not pasted architecture.
6. **A report contract**: what the implementer returns when it finishes.

There is also one rule that runs against the instinct to write a long task: write down only what the agent cannot get by reading the repository.

## What only pass 1 adds

1. **The problem**: the status quo, the person it affects, one specific case, the evidence.
2. **The context and the facts**: the objective background that the goals rest on.
3. **The unknowns**: open questions, risks, assumptions, rabbit holes.
4. **The alternatives**: the cuts or designs that were dropped, and why.
5. **The success measure after landing**: separate from the acceptance criteria.
6. **The edge cases**.
7. **The cross-cutting concerns**: security, privacy, performance, observability, accessibility.
8. **The level above**: the parent, the milestone, the order against sibling tasks.
9. **The appetite**: a bound on time or effort, not only on scope.

## The gaps against the current template

| Current part | What the sources add |
|---|---|
| Why | The problem as its own part: the status quo, the person affected, one specific story, the evidence. The customer or user, named |
| Outcome | Goals and non-goals together. A success measure separate from the acceptance criteria |
| Size | The appetite: a bound on time or effort. "Not blocked" as a readiness item |
| Non-goals | Present, and both passes agree. Google adds the rule that a non-goal is something that could reasonably be a goal |
| Decisions | The alternatives considered, with the trade-off of each. The consequences of the decision |
| none | The context and the facts, before the goals |
| none | Open questions, assumptions, unknowns, rabbit holes, risks |
| none | Edge cases |
| none | Cross-cutting concerns |
| none | The level above, and the order |
| none | The evidence the run must return |
| none | The permitted means |
| none | The stop and ask conditions |
| Files | Present. Spec Kit adds exact paths and a parallel mark. The design doc adds a system context diagram |
| Boundary | Present. It matches the overview and the block diagram |
| Acceptance criteria | Present. The sources add EARS or Given/When/Then form, an independent test, and measurable success criteria |

---

# A candidate combined structure

This is a candidate for refinement to accept, change or reject. It is not a decision.

**Core, every task:**

1. **Problem**: the status quo, who it affects, one specific case, the evidence.
2. **Outcome**: one sentence. What is true when the work lands.
3. **Why it matters now**, and what success looks like to the user. This is the current Why field.
4. **Size**: one branch or a split, with the components and the files in plain words.
5. **Files**: the paths that may change, and what changes in each. A hard boundary.
6. **Non-goals and prohibited actions**: "Do not" lines, and the ones that cannot have an exception named as such.
7. **Decisions**: closed questions, each with its source, plus the alternatives that were dropped and why.
8. **Checks**: one requirement each, in EARS or Given/When/Then form, each with a command, a test name or an observation.
9. **Stop and ask**: the conditions that end the run and need the user.
10. **Evidence to return**: what the run must show when it finishes.

**Conditional, only when it applies:**

11. **Context and facts** that the repository cannot show.
12. **Open questions, risks, rabbit holes**, or the word "None", so a reader knows they were checked.
13. **Cross-cutting concerns**: security, privacy, performance, observability, accessibility.
14. **The level above and the order**: the parent, the milestone, the dependency, the wave.
15. **Boundary diagram**, when the work touches more than one component.
16. **Success measure after landing**, when it is measurable.

# The tension that refinement must settle

The skill says a person checks the whole task in two minutes. The Microsoft page says a checklist item that fits one task in fifty is overhead in the other forty-nine. Sixteen parts work against both rules.

Three shapes hold both:

- **Tiered template.** The core parts are always present. The conditional parts appear only when they apply, and their headings stay in the template so a reader knows to look.
- **Short task, long appendix.** The task holds the core. The context, the alternatives and the risks go to a linked note that the implementer reads only when it needs to.
- **One line per field.** Every field gets one line, and the detail goes into the criteria.

# Questions the refinement must settle

1. Which parts become always present, and which stay conditional?
2. Is the problem a part of its own, or part of Why?
3. Do the unknowns, the alternatives and the risks stay in the task, or in a linked note?
4. Does the task hold the level above it: the parent, the milestone, the dependency, the order?
5. Which form do the criteria take: a prose requirement with a command, or EARS, or Given/When/Then?
6. Does the task hold the evidence the run returns, and the stop and ask conditions?
7. Which conditional parts are named in the template, so a reader knows to look?
8. Does the two-minute rule stay, and which of the three shapes keeps it?
9. Does the change touch the template only, or also Step 5 of the skill, and ULT-34 decision 5?
10. Does the change need a second, agent facing part of the template, or is one template enough?

# Out of scope of this investigation

- It does not choose the scope.
- It does not compare other ledger tools.
- It does not test a candidate template on a real task.

# Sources

Software development:

1. Definition of Ready, Microsoft Code With Engineering Playbook. https://microsoft.github.io/code-with-engineering-playbook/agile-development/team-agreements/definition-of-ready/
2. INVEST in Good Stories, and SMART Tasks, Bill Wake, xp123, 2003. https://xp123.com/invest-in-good-stories-and-smart-tasks/
3. Shape Up, Writing the Pitch, Basecamp. https://basecamp.com/shapeup/1.5-chapter-06
4. Working Backwards PR/FAQ, Amazon. Resource page: https://workingbackwards.com/resources/working-backwards-pr-faq/ . Guide read: https://www.koji.so/docs/working-backwards-pr-faq-guide (secondary)
5. Design Docs at Google, Malte Ubl. https://www.industrialempathy.com/posts/design-docs-at-google/
6. Spec Kit templates, GitHub. https://github.com/github/spec-kit (files `templates/spec-template.md`, `templates/plan-template.md`, `templates/tasks-template.md`)
7. User Story Mapping, Jeff Patton. https://jpattonassociates.com/story-mapping/
8. Architecture Decision Records, adr.github.io, after Michael Nygard. https://adr.github.io/
9. What is a spike in agile, Wrike. https://www.wrike.com/agile-guide/faq/what-is-a-spike-story-in-agile/ (secondary)
10. What is a spike in agile, GeeksforGeeks. https://www.geeksforgeeks.org/software-engineering/what-is-a-spike-in-agile/ (secondary)

AI agents:

11. Best practices for Claude Code, Anthropic. https://www.anthropic.com/engineering/claude-code-best-practices
12. Effective context engineering for AI agents, Anthropic. https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents
13. AGENTS.md. https://agents.md/
14. Specs, Kiro. https://kiro.dev/docs/specs/ and https://kiro.dev/docs/specs/feature-specs/
15. Easy Approach to Requirements Syntax, Wikipedia. https://en.wikipedia.org/wiki/Easy_Approach_to_Requirements_Syntax
16. Agent task specification, glossary pages. https://www.datamin.org/wiki/task-specification and https://weaveos.com/glossary/agent-task-specification (secondary)
17. Agentic Behavior Engineering, Microsoft Learn. https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/agentic-behavior-engineering
18. Organizing context in a multi-agent harness, LangChain. https://www.langchain.com/blog/organizing-context-in-a-multi-agent-harness
19. Sub-agent context isolation, Agentic Pattern Library. https://vikasgoyal.github.io/agentic/patterns/context-isolation/
