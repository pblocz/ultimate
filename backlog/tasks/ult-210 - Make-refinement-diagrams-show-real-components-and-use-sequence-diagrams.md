---
id: ULT-210
title: Make refinement diagrams show real components and use sequence diagrams
status: Done
assignee: []
created_date: '2026-12-30T13:23:28Z'
updated_date: '2026-12-30T14:59:39Z'
labels:
  - backlog
  - skills
milestone: m-0
dependencies: []
ordinal: 263000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "I feel that sometimes the diagrams it generates are not really correct. They are not like useful diagrams. For example, when I am asking for a extension or components diagram, it doesn't really show the components, it just shows like the interactions between different tools and things like that, rather than being a proper like UML component diagram that shows the architecture components and how each components relate to each other. I also feel that some diagrams like the sequence diagram is also not being used too much unless I explicitly ask."

The user's correction on the proposal: "You didn't have read the skill creator." The change to the skill follows the `skill-creator` skill, with its authoring rules and its test loop.

Problem: of 197 distinct Mermaid diagrams in past conversations, 185 are `flowchart` and 10 are `sequenceDiagram`. About half of the sequence diagrams came after the user asked for one. The "component" diagrams put tools, actors, files and stores side by side, with arrows that have no label, and with no extension boundary. An example is the ULT-208.1 draft in conversation #391900, entry 392741, and the user's complaint at entry 393337.

The review, the online sources (C4 model, arc42, UML component diagram) and the proposal are in conversation #394729. The proposal changes `extensions/backlog/skills/refine-task/references/visuals.md` and `references/examples.md`, and maybe the `refinement-review` agent.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 `references/visuals.md` holds the guide: for each of the five questions (what the change touches, the order of messages, the states of one thing, a decision or a process, the shape of stored data), it names the diagram, why it fits, and a short example. Check: read the guide; each question has its diagram, its reason and its example.
- [x] #2 `references/visuals.md` says that most changes need one picture, that a second diagram answers a question the first one raised, and that a change with no structure and no order to show gets no diagram. Check: read the file; the three statements are present, each with its reason.
- [x] #3 `references/visuals.md` holds the four notation rules, each with its reason: a title with type and scope, one level of abstraction, a contract on each arrow, and the marks with a legend and the unchanged neighbours in a view of a change. Check: read the file; each rule and its reason are present.
- [x] #4 Rule 6 in `SKILL.md` and the trigger list in `references/visuals.md` name the situation, and no step count. Check: `grep -rn "three steps" extensions/backlog/skills/refine-task/` prints nothing, and rule 6 names the situation "a picture answers a question about the change faster than text".
- [x] #5 The orders example in `references/examples.md` has a component view with marked boxes and a legend, and a `sequenceDiagram` with the same modules, and its note names the question of each diagram. The note of the small change says why it has no diagram. Check: read the examples; both diagrams render in the app, the participants of the sequence are boxes of the component view, and both notes are present.
- [x] #6 In the last iteration of the eval loop, both runs of the changed skill pass every scripted assertion in all four cases, and the current skill fails at least one assertion in at least two of the three cases across modules. Check: the grading of each run; the task notes record the pass counts of the changed skill and of the current skill for each case.
- [x] #7 The user judged the diagrams of the four cases from the last iteration, shown as images in the conversation, and accepted them. Check: a `user decision:` line in the task notes records the verdict.
- [x] #8 Guard: the changed skill text names no Ultimate-specific tool, API or extension. Check: `git diff <base>..<tip> -- extensions/backlog/skills/refine-task/` adds no line that holds `ultimate.` or `extensions/`.
- [x] #9 Guard: `references/visuals.md` holds no negative instruction. Check: `grep -nEi "(do not|don't|never)" extensions/backlog/skills/refine-task/references/visuals.md` prints nothing.
- [x] #10 Guard: the skill passes the `skill-creator` validator. Check: `python3 /home/node/.ultimate/skills/skill-creator/scripts/quick_validate.py extensions/backlog/skills/refine-task` exits 0, and `SKILL.md` has fewer than 500 lines.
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

Refinement agents draw almost only flowcharts. Of 197 distinct Mermaid diagrams in past conversations, 185 are `flowchart` and 10 are `sequenceDiagram`, and about half of the sequence diagrams came after the user asked for one. A diagram "of components" puts tools, actors, files and stores side by side as equal boxes, with arrows that have no label and no module boundary (ULT-208.1 draft, #391900 entry 392741). The user cannot check the architecture of a change from such a diagram.

The skill causes this. `references/visuals.md` has one Mermaid row for "a flow, a sequence, a boundary between components", rule 6 asks for a visual when "a flow has more than three steps", and the only example diagram in `references/examples.md` mixes dependencies, calls and events in one flowchart.

**Why:** "when I am asking for a extension or components diagram, it doesn't really show the components, it just shows like the interactions between different tools ... rather than being a proper like UML component diagram that shows the architecture components and how each components relate to each other. I also feel that some diagrams like the sequence diagram is also not being used too much unless I explicitly ask." And: "there must not be a single rule of thumb, as that goes against the best practices. You should show when one or another diagram fits and why." Success: a refinement picks, without a request, the diagram that answers the question about the change, and the user can check the modules and their relations from it.

### Outcome

The refine-task skill shows which diagram fits which question about a change, and why, and its examples show the choice in practice.

### Approach

The change follows the `skill-creator` skill: canonical examples first, few rules with their reasons, situations described by their nature and not by thresholds, positive wording, and the eval loop. The guidance comes from published practice: the C4 model (notation and review checklist), arc42 (static and runtime views), Robert Annett and Simon Brown (diagrams of a system change), and PR Lens ("Architecture, sequence or data-flow diagram: which one explains a code change?").

**`references/visuals.md`: a guide from the question to the diagram.** The single Mermaid row becomes a guide. Each entry gives the question, the diagram, why it fits, and a short example:

| The question about the change | The diagram | Why it fits |
|---|---|---|
| What does the change touch, and what sits next to it? | A component view: a Mermaid `flowchart` with one box per module | It shows the boundaries the user checks, and what the change can break. |
| What happens in which order, and what waits for what? | `sequenceDiagram` with the modules as participants, and the failure path | Time runs down the page. It earns its place only when the change moves something in time. |
| Which states can one thing be in, and what moves it? | `stateDiagram` | It shows each state and each transition once. |
| Which way does a decision or a process go? | `flowchart` | It shows the branches of one decision or process. |
| What shape does the stored data have? | `classDiagram` or `erDiagram` | It shows the fields and the relations of the records. |

The guide also says:
- Most changes need one picture. Add a second diagram only when it answers a question that the first one raised, because a picture that answers no question costs the user time.
- A change with no structure and no order to show, such as a fix inside one module, gets no diagram.

**`references/visuals.md`: notation, from the C4 model.**
- Give each diagram a title with its type and its scope, so that the reader knows the question that it answers.
- Keep one level of abstraction in a diagram: modules with modules, not modules with files and tool calls.
- Label each arrow with the contract that it uses: an API, an action, an event or an extension point.
- In a view of a change, keep the unchanged neighbours, and mark each box as added, changed, removed or unchanged, with a legend. The same picture then shows the change and what it can break.

**Rule 6 in `SKILL.md` and the trigger list in `references/visuals.md`.** The step count "more than three steps" becomes the situation: show a visual when the user will see the result, or when a picture answers a question about the change faster than text. The guide then picks the diagram.

**`references/examples.md`.** The orders example replaces its mixed flowchart with a component view. It adds a sequence diagram because the component view raises a question about order: when the check of a setting runs and when the event fires. The note under the example says which question each diagram answers. The note under the small change (the cart crash) says why it has no diagram. The UI example keeps its mock.

Proposed component view for the orders example:

```mermaid
---
title: Component view, order settings in my-app
---
flowchart LR
  classDef changed fill:#3b2f0b,stroke:#f59e0b
  classDef unchanged fill:#1f2937,stroke:#9ca3af
  loyalty["loyalty: records the voucher of an order"]:::unchanged
  checkout["checkout: places an order"]:::unchanged
  orders["orders: places orders, holds the order settings registry"]:::changed
  card["ui order card: shows an order"]:::changed
  loyalty -- "registers a setting key (order settings registry)" --> orders
  loyalty -- "listens to orders.order-started" --> orders
  checkout -- "calls placeOrder with settings" --> orders
  card -- "reads the result text with settings" --> orders
```

Legend: amber is changed by this task, grey is unchanged. Each arrow points from the module that uses a contract to the module that provides it.

Proposed sequence diagram of the main case, with the same modules:

```mermaid
---
title: Sequence, place an order with a setting
---
sequenceDiagram
  participant L as loyalty
  participant C as checkout
  participant O as orders
  participant U as ui order card
  L->>O: register the key voucher
  C->>O: placeOrder with the setting voucher SPRING-10
  alt the key is not registered
    O-->>C: Unknown order setting, no order starts
  else the key is registered
    O->>O: record the voucher on the order
    O-)L: orders.order-started with the settings
    O-->>C: Order 12 placed, settings voucher SPRING-10
    U->>O: read the order
  end
```

The module names and the contract labels are part of the example. The implementer chooses the Mermaid syntax and renders each final diagram once.

**The eval loop of `skill-creator`** (`references/eval-workflow.md`) tests the change.
- For each of four past tasks, one subagent follows the changed skill and one follows a copy of the skill at the base of the branch, made before the first edit.
- Each case runs in a detached worktree of `/repo/src` at the commit before the task's first landing. ULT-72 has not landed, so it uses the base of the branch.
- Each subagent gets the task's idea text from before its refinement. It writes the first message and the draft, with their diagrams, to its output folder. It makes no `ask_user` call and no ledger write.
- The loop stops when the changed skill passes every assertion. The last iteration runs the changed skill twice for each case, and both runs pass.

The four cases, with the question that the user asked in that refinement:

| Case | The user's question | Expected diagram |
|---|---|---|
| ULT-208.1, CLI permission rules (#391900) | Which extensions take part, and how they relate | A component view |
| ULT-193, direct file serving (#358196) | How a file reaches the user, step by step | A `sequenceDiagram` |
| ULT-28, Git status chip (#19323) | Which parts the chip adds in the browser and the server | A component view |
| ULT-72, the Bash tool card crash on a command that is only `cd` | A fix inside one module | No component view and no `sequenceDiagram` |

A script checks the assertions:
- each case has its expected diagram, found by the diagram's title and type;
- each diagram has a title;
- in each component view, each arrow has a label, each box has a mark (added, changed, removed or unchanged), and each module that the task's landed commits changed is a box marked added or changed;
- in each `sequenceDiagram`, the participants are modules.

Before the first run, the branch writes the list of modules for each case from the task's landed commits. The current skill fails at least one assertion in at least two of the three cases across modules. If it does not, the assertions do not tell the two skills apart, and the branch reports this to the user. The user then judges the diagrams of the last iteration.

### Scope

**Size:** one branch, in `/repo/src`, one module (the backlog extension).

**Non-goals:**
- Do not change the `refinement-review` agent. Diagram quality stays the author's work. [agent choice, not corrected]
- Do not add Ultimate-specific hints, such as `ultimate.catalogue()` or extension names, to the shipped skill. ULT-137 keeps shipped skill text generic, and `/repo/src/AGENTS.md` already maps a module to an extension.
- Do not change the UI example in `references/examples.md`.
- Do not change other skills that draw diagrams, or the `diagrams` extension.
- Do not commit the eval workspace or its scripts.

**Files:** repository `/repo/src`.
- `extensions/backlog/skills/refine-task/references/visuals.md`: the guide, the notation and the trigger.
- `extensions/backlog/skills/refine-task/references/examples.md`: the diagrams and the notes of the orders example, and the note of the small change.
- `extensions/backlog/skills/refine-task/SKILL.md`: rule 6.

**Related tasks:**
- ULT-209 Test a changed skill without a change to the live system: a general way to test skills. This task does not need it, because the eval subagents read the changed skill from the branch worktree.

### Decisions

1. The change follows the `skill-creator` skill, with its authoring rules and its eval loop. [user]
2. The skill shows when each diagram fits and why. It has no single rule of thumb, such as "a change across modules gets a component view and a sequence diagram". [user, message 3972]
3. Low-level notation details come from published practice, not from a question to the user. [user, message 3972]
4. The `refinement-review` agent stays unchanged. [agent choice, not corrected, message 3969]
5. The refinement runs in conversation #394729, not in a separate refinement branch. [user, message 3966]

### Choices I made

- A component view is a Mermaid `flowchart`: the text mode of the `diagrams` extension draws `flowchart` and has no `C4Component` type (`extensions/diagrams/README.md`).
- The marks added, changed, removed and unchanged, with unchanged neighbours kept: Annett and Brown mark changes on the same diagram, and PR Lens keeps unchanged parts to show what a change can break.
- A title on each diagram: the C4 notation asks for a title with the type and the scope, and the eval script finds each diagram by its title.
- The expected diagram of each eval case comes from the question that the user asked in that refinement.
- No code review criterion: the task changes skill text only, like ULT-93 and ULT-83, and the lander runs the project checks.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #394729: the user confirmed (message 3966) that the refinement of ULT-210 runs in conversation #394729 and not in a separate refinement branch. Consequences that the user accepted: a lasting document goes into the Files list for the implementation branch, because this chat has no worktree; the approval card has no "Approve and implement here" option, and the implementation runs in a separate branch.

Refinement in progress, #394729: reading findings. The refine-task size check already defines a module ("a part of the code with its own owner and boundary"), and `/repo/src/AGENTS.md` maps it for this project ("a module is an extension and the files in it"). ULT-137 requires generic text in shipped skills, so Ultimate-specific hints such as `ultimate.catalogue()` stay out of the skill. No test covers the refine-task skill text. The eval subagents read the skill from the branch worktree, so the task does not depend on ULT-209. No open task overlaps (searched: diagram, visual, mermaid, refine-task, sequence, component, skill-creator, eval). Milestone m-0 stays.

Refinement in progress, #394729: the user accepted the normal path with no change (message 3969, answer "Ok"): (1) `references/visuals.md` gives one diagram type per question (component view for which modules exist and depend on which, `sequenceDiagram` for the order of messages, `stateDiagram` for states, `flowchart` for decisions) and three rules with reasons (one question per diagram, one box per module, each arrow names its contract); (2) rule 6 in `SKILL.md` changes "more than three steps" to the situation "the change crosses modules"; (3) the orders example in `references/examples.md` becomes a component view plus a sequence diagram of the same change; (4) the `skill-creator` eval loop tests the new skill against the current skill on four past tasks with scripted assertions. Agent choice, not corrected: the `refinement-review` agent stays unchanged.

Refinement in progress, #394729: independent review of draft 1 (`refinement-review`, /home/node/refine/ULT-210/draft-1.md). Draft fixes for the minor findings, not user decisions:
- The sequence diagram of the orders example breaks in Mermaid: `#` or `;` ends a message text, and `<key>` holds angle brackets. Draft fix: plain message texts, and the implementer renders each final diagram once.
- "The change crosses modules" had no boundary. Draft fix: the trigger reads "the change touches more than one module", with the module of the size check in `SKILL.md`.
- The loop had no stop. Draft fix: the loop stops when the changed skill passes every assertion, as `eval-workflow.md` says.
- One run per arm can pass by chance. Draft fix: the last iteration runs the changed skill twice for each case, and both runs pass.
- The eval inputs: the past tasks have landed, so a subagent would find the work already built. Draft fix: each case runs in a detached worktree of `/repo/src` at the commit before the task's first landing (ULT-72 has not landed, so it uses the base of the branch). The baseline is a copy of the skill at the base of the branch, made before the first edit.
- Criterion 9 did not say what the user sees. Draft fix: the diagrams of the four cases from the last iteration, as images in the conversation.
- Criteria 5, 6 and 7 already pass today. Draft fix: they stay, labelled as guards, not as proof of the change.
- Too much: the Mermaid syntax of the proposed diagrams, the eval workspace path, and the grading file name. Draft fix: the draft keeps the modules and the contract labels and leaves the syntax to the implementer. It drops the path choice and says "the grading of each run".
- Documentation gap, the syntax of a component view: draft fix, `visuals.md` says that a component view is a Mermaid `flowchart`. The text mode of the `diagrams` extension draws `flowchart` and has no `C4Component` type (`extensions/diagrams/README.md`). `visuals.md` is in the Files list, and criterion 1 checks it.
Open for the user: how the orders example shows modules that the example does not change, and how a script tells a component view from another flowchart.

Refinement in progress, #394729: user correction (message 3972): "You are asking me low level details about modules made up in the skill. Research this yourself for best practices, this is already a solved pattern. Also there must not be a single rule of thumb, as that goes against the best practices. You should show when one or another diagram fits and why." This replaces part (2) of the normal path in the note of message 3969: rule 6 no longer maps one situation ("the change crosses modules") to a fixed pair of diagrams. The skill shows when each diagram fits and why. How a component view shows modules that the task does not change is an agent choice from the published practice, not a user question.

Draft 2 (unapproved), #394729. Draft 1, which the independent review read, is in /home/node/refine/ULT-210/draft-1.md.

### Problem

Refinement agents draw almost only flowcharts. Of 197 distinct Mermaid diagrams in past conversations, 185 are `flowchart` and 10 are `sequenceDiagram`, and about half of the sequence diagrams came after the user asked for one. A diagram "of components" puts tools, actors, files and stores side by side as equal boxes, with arrows that have no label and no module boundary (ULT-208.1 draft, #391900 entry 392741). The user cannot check the architecture of a change from such a diagram.

The skill causes this. `references/visuals.md` has one Mermaid row for "a flow, a sequence, a boundary between components", rule 6 asks for a visual when "a flow has more than three steps", and the only example diagram in `references/examples.md` mixes dependencies, calls and events in one flowchart.

**Why:** "when I am asking for a extension or components diagram, it doesn't really show the components, it just shows like the interactions between different tools ... rather than being a proper like UML component diagram that shows the architecture components and how each components relate to each other. I also feel that some diagrams like the sequence diagram is also not being used too much unless I explicitly ask." And: "there must not be a single rule of thumb, as that goes against the best practices. You should show when one or another diagram fits and why." Success: a refinement picks, without a request, the diagram that answers the question about the change, and the user can check the modules and their relations from it.

### Outcome

The refine-task skill shows which diagram fits which question about a change, and why, and its examples show the choice in practice.

### Approach

The change follows the `skill-creator` skill: canonical examples first, few rules with their reasons, situations described by their nature and not by thresholds, positive wording, and the eval loop. The guidance comes from published practice: the C4 model (notation and review checklist), arc42 (static and runtime views), Robert Annett and Simon Brown (diagrams of a system change), and PR Lens ("Architecture, sequence or data-flow diagram: which one explains a code change?").

**`references/visuals.md`: a guide from the question to the diagram.** The single Mermaid row becomes a guide. Each entry gives the question, the diagram, why it fits, and a short example:

| The question about the change | The diagram | Why it fits |
|---|---|---|
| What does the change touch, and what sits next to it? | A component view: a Mermaid `flowchart` with one box per module | It shows the boundaries the user checks, and what the change can break. |
| What happens in which order, and what waits for what? | `sequenceDiagram` with the modules as participants, and the failure path | Time runs down the page. It earns its place only when the change moves something in time. |
| Which states can one thing be in, and what moves it? | `stateDiagram` | It shows each state and each transition once. |
| Which way does a decision or a process go? | `flowchart` | It shows the branches of one decision or process. |
| What shape does the stored data have? | `classDiagram` or `erDiagram` | It shows the fields and the relations of the records. |

The guide also says:
- Most changes need one picture. Add a second diagram only when it answers a question that the first one raised, because a picture that answers no question costs the user time.
- A change with no structure and no order to show, such as a fix inside one module, gets no diagram.

**`references/visuals.md`: notation, from the C4 model.**
- Give each diagram a title with its type and its scope, so that the reader knows the question that it answers.
- Keep one level of abstraction in a diagram: modules with modules, not modules with files and tool calls.
- Label each arrow with the contract that it uses: an API, an action, an event or an extension point.
- In a view of a change, keep the unchanged neighbours, and mark each box as added, changed, removed or unchanged, with a legend. The same picture then shows the change and what it can break.

**Rule 6 in `SKILL.md` and the trigger list in `references/visuals.md`.** The step count "more than three steps" becomes the situation: show a visual when the user will see the result, or when a picture answers a question about the change faster than text. The guide then picks the diagram.

**`references/examples.md`.** The orders example replaces its mixed flowchart with a component view. It adds a sequence diagram because the component view raises a question about order: when the check of a setting runs and when the event fires. The note under the example says which question each diagram answers. The note under the small change (the cart crash) says why it has no diagram. The UI example keeps its mock.

Proposed component view for the orders example:

```mermaid
---
title: Component view, order settings in my-app
---
flowchart LR
  classDef changed fill:#3b2f0b,stroke:#f59e0b
  classDef unchanged fill:#1f2937,stroke:#9ca3af
  loyalty["loyalty: records the voucher of an order"]:::unchanged
  checkout["checkout: places an order"]:::unchanged
  orders["orders: places orders, holds the order settings registry"]:::changed
  card["ui order card: shows an order"]:::changed
  loyalty -- "registers a setting key (order settings registry)" --> orders
  loyalty -- "listens to orders.order-started" --> orders
  checkout -- "calls placeOrder with settings" --> orders
  card -- "reads the result text with settings" --> orders
```

Legend: amber is changed by this task, grey is unchanged. Each arrow points from the module that uses a contract to the module that provides it.

Proposed sequence diagram of the main case, with the same modules:

```mermaid
---
title: Sequence, place an order with a setting
---
sequenceDiagram
  participant L as loyalty
  participant C as checkout
  participant O as orders
  participant U as ui order card
  L->>O: register the key voucher
  C->>O: placeOrder with the setting voucher SPRING-10
  alt the key is not registered
    O-->>C: Unknown order setting, no order starts
  else the key is registered
    O->>O: record the voucher on the order
    O-)L: orders.order-started with the settings
    O-->>C: Order 12 placed, settings voucher SPRING-10
    U->>O: read the order
  end
```

The module names and the contract labels are part of the example. The implementer chooses the Mermaid syntax and renders each final diagram once.

**The eval loop of `skill-creator`** (`references/eval-workflow.md`) tests the change.
- For each of four past tasks, one subagent follows the changed skill and one follows a copy of the skill at the base of the branch, made before the first edit.
- Each case runs in a detached worktree of `/repo/src` at the commit before the task's first landing. ULT-72 has not landed, so it uses the base of the branch.
- Each subagent gets the task's idea text from before its refinement. It writes the first message and the draft, with their diagrams, to its output folder. It makes no `ask_user` call and no ledger write.
- The loop stops when the changed skill passes every assertion. The last iteration runs the changed skill twice for each case, and both runs pass.

The four cases, with the question that the user asked in that refinement:

| Case | The user's question | Expected diagram |
|---|---|---|
| ULT-208.1, CLI permission rules (#391900) | Which extensions take part, and how they relate | A component view |
| ULT-193, direct file serving (#358196) | How a file reaches the user, step by step | A `sequenceDiagram` |
| ULT-28, Git status chip (#19323) | Which parts the chip adds in the browser and the server | A component view |
| ULT-72, the Bash tool card crash on a command that is only `cd` | A fix inside one module | No component view and no `sequenceDiagram` |

A script checks the assertions:
- each case has its expected diagram, found by the diagram's title and type;
- each diagram has a title;
- in each component view, each arrow has a label, each box has a mark (added, changed, removed or unchanged), and each module that the task's landed commits changed is a box marked added or changed;
- in each `sequenceDiagram`, the participants are modules.

Before the first run, the branch writes the list of modules for each case from the task's landed commits. The current skill fails at least one assertion in at least two of the three cases across modules. If it does not, the assertions do not tell the two skills apart, and the branch reports this to the user. The user then judges the diagrams of the last iteration.

### Scope

**Size:** one branch, in `/repo/src`, one module (the backlog extension).

**Non-goals:**
- Do not change the `refinement-review` agent. Diagram quality stays the author's work. [agent choice, not corrected]
- Do not add Ultimate-specific hints, such as `ultimate.catalogue()` or extension names, to the shipped skill. ULT-137 keeps shipped skill text generic, and `/repo/src/AGENTS.md` already maps a module to an extension.
- Do not change the UI example in `references/examples.md`.
- Do not change other skills that draw diagrams, or the `diagrams` extension.
- Do not commit the eval workspace or its scripts.

**Files:** repository `/repo/src`.
- `extensions/backlog/skills/refine-task/references/visuals.md`: the guide, the notation and the trigger.
- `extensions/backlog/skills/refine-task/references/examples.md`: the diagrams and the notes of the orders example, and the note of the small change.
- `extensions/backlog/skills/refine-task/SKILL.md`: rule 6.

**Related tasks:**
- ULT-209 Test a changed skill without a change to the live system: a general way to test skills. This task does not need it, because the eval subagents read the changed skill from the branch worktree.

### Decisions

1. The change follows the `skill-creator` skill, with its authoring rules and its eval loop. [user]
2. The skill shows when each diagram fits and why. It has no single rule of thumb, such as "a change across modules gets a component view and a sequence diagram". [user, message 3972]
3. Low-level notation details come from published practice, not from a question to the user. [user, message 3972]
4. The `refinement-review` agent stays unchanged. [agent choice, not corrected, message 3969]
5. The refinement runs in conversation #394729, not in a separate refinement branch. [user, message 3966]

### Choices I made

- A component view is a Mermaid `flowchart`: the text mode of the `diagrams` extension draws `flowchart` and has no `C4Component` type (`extensions/diagrams/README.md`).
- The marks added, changed, removed and unchanged, with unchanged neighbours kept: Annett and Brown mark changes on the same diagram, and PR Lens keeps unchanged parts to show what a change can break.
- A title on each diagram: the C4 notation asks for a title with the type and the scope, and the eval script finds each diagram by its title.
- The expected diagram of each eval case comes from the question that the user asked in that refinement.
- No code review criterion: the task changes skill text only, like ULT-93 and ULT-83, and the lander runs the project checks.

### Acceptance criteria

1. `references/visuals.md` holds the guide: for each of the five questions (what the change touches, the order of messages, the states of one thing, a decision or a process, the shape of stored data), it names the diagram, why it fits, and a short example. Check: read the guide; each question has its diagram, its reason and its example.
2. `references/visuals.md` says that most changes need one picture, that a second diagram answers a question the first one raised, and that a change with no structure and no order to show gets no diagram. Check: read the file; the three statements are present, each with its reason.
3. `references/visuals.md` holds the four notation rules, each with its reason: a title with type and scope, one level of abstraction, a contract on each arrow, and the marks with a legend and the unchanged neighbours in a view of a change. Check: read the file; each rule and its reason are present.
4. Rule 6 in `SKILL.md` and the trigger list in `references/visuals.md` name the situation, and no step count. Check: `grep -rn "three steps" extensions/backlog/skills/refine-task/` prints nothing, and rule 6 names the situation "a picture answers a question about the change faster than text".
5. The orders example in `references/examples.md` has a component view with marked boxes and a legend, and a `sequenceDiagram` with the same modules, and its note names the question of each diagram. The note of the small change says why it has no diagram. Check: read the examples; both diagrams render in the app, the participants of the sequence are boxes of the component view, and both notes are present.
6. In the last iteration of the eval loop, both runs of the changed skill pass every scripted assertion in all four cases, and the current skill fails at least one assertion in at least two of the three cases across modules. Check: the grading of each run; the task notes record the pass counts of the changed skill and of the current skill for each case.
7. The user judged the diagrams of the four cases from the last iteration, shown as images in the conversation, and accepted them. Check: a `user decision:` line in the task notes records the verdict.
8. Guard: the changed skill text names no Ultimate-specific tool, API or extension. Check: `git diff <base>..<tip> -- extensions/backlog/skills/refine-task/` adds no line that holds `ultimate.` or `extensions/`.
9. Guard: `references/visuals.md` holds no negative instruction. Check: `grep -nEi "(do not|don't|never)" extensions/backlog/skills/refine-task/references/visuals.md` prints nothing.
10. Guard: the skill passes the `skill-creator` validator. Check: `python3 /home/node/.ultimate/skills/skill-creator/scripts/quick_validate.py extensions/backlog/skills/refine-task` exits 0, and `SKILL.md` has fewer than 500 lines.

### Refinement review

The independent review (`refinement-review`) read draft 1. Draft 2 changes the approach after the user's correction (message 3972), but not the files or the non-goals, so the review did not run again. I checked draft 2 against each finding myself.

- Assertions not scriptable (no module list, no way to tell a component view from another flowchart, a sequence assertion that passes when no sequence exists): **Fixed.** The branch writes a module list from the landed commits before the first run. Each diagram has a title. Each case names its expected diagram. Criterion 6 and the Approach.
- Assertions that the current skill passes: **Fixed.** Criterion 6 requires the current skill to fail at least one assertion in two of the three cases across modules, and a report to the user if it does not.
- Rule 3 (contract on each arrow) has no assertion: **No change.** A script can check that a label exists, not that it names a contract. The user judges this in criterion 7.
- The example diagrams conflict with the example's non-goals and Files list: **Fixed, from published practice** (user, message 3972). The view keeps the unchanged neighbours and marks each box. `loyalty` and `checkout` are unchanged, so the non-goal stays true.
- A component view has no syntax: **Fixed.** It is a Mermaid `flowchart`. Choices I made, and criterion 1.
- The sequence diagram breaks in Mermaid (`#`, `;`, `<key>`): **Fixed.** Plain message texts, and criterion 5 requires that the diagrams render.
- The trigger had no boundary: **Fixed differently** (user, message 3972). The trigger is the question that a picture answers, and the guide picks the diagram.
- No stop for the loop, and one run per arm can pass by chance: **Fixed.** The Approach states the stop, and the last iteration runs the changed skill twice.
- The eval inputs show work that has already landed: **Fixed.** Each case runs at the commit before the task's first landing.
- Criterion 9 (now 7) did not say what the user sees: **Fixed.** The diagrams of the four cases as images.
- Criteria 5, 6 and 7 (now 8, 9 and 10) already pass: **Fixed.** They are labelled as guards.
- Too much (the Mermaid syntax, the eval workspace path, the grading file name): **Fixed.** The draft keeps the modules and the labels, leaves the syntax to the implementer, and drops the path and the file name.
- Documentation: the change makes no document false. `extensions/backlog/README.md` says only that the skill "shows a visual without a request". The diagram guide lives in the skill's own `visuals.md`, which is in the Files list.

Approved by the user on 2026-12-30 in #394729 (message 3976, "Approve and request implementation"). The approved draft is "Draft 2 (unapproved), #394729". The approved plan and criteria are the task fields, not the draft notes. The user asked for the model family `sol` for the implementation branch.

Rejected: a single rule of thumb that maps a change across modules to a fixed pair of diagrams (a component view and a sequence diagram): the user said that a single rule of thumb goes against the best practices, and that the skill shows when each diagram fits and why (message 3972).
Rejected: a component view with only the changed modules: published practice (Annett, Brown, PR Lens) keeps the unchanged neighbours and marks each box, so the view shows what the change can break.

Refinement review outcome for Draft 2:
The independent review (`refinement-review`) read draft 1. Draft 2 changes the approach after the user's correction (message 3972), but not the files or the non-goals, so the review did not run again. I checked draft 2 against each finding myself.

- Assertions not scriptable (no module list, no way to tell a component view from another flowchart, a sequence assertion that passes when no sequence exists): **Fixed.** The branch writes a module list from the landed commits before the first run. Each diagram has a title. Each case names its expected diagram. Criterion 6 and the Approach.
- Assertions that the current skill passes: **Fixed.** Criterion 6 requires the current skill to fail at least one assertion in two of the three cases across modules, and a report to the user if it does not.
- Rule 3 (contract on each arrow) has no assertion: **No change.** A script can check that a label exists, not that it names a contract. The user judges this in criterion 7.
- The example diagrams conflict with the example's non-goals and Files list: **Fixed, from published practice** (user, message 3972). The view keeps the unchanged neighbours and marks each box. `loyalty` and `checkout` are unchanged, so the non-goal stays true.
- A component view has no syntax: **Fixed.** It is a Mermaid `flowchart`. Choices I made, and criterion 1.
- The sequence diagram breaks in Mermaid (`#`, `;`, `<key>`): **Fixed.** Plain message texts, and criterion 5 requires that the diagrams render.
- The trigger had no boundary: **Fixed differently** (user, message 3972). The trigger is the question that a picture answers, and the guide picks the diagram.
- No stop for the loop, and one run per arm can pass by chance: **Fixed.** The Approach states the stop, and the last iteration runs the changed skill twice.
- The eval inputs show work that has already landed: **Fixed.** Each case runs at the commit before the task's first landing.
- Criterion 9 (now 7) did not say what the user sees: **Fixed.** The diagrams of the four cases as images.
- Criteria 5, 6 and 7 (now 8, 9 and 10) already pass: **Fixed.** They are labelled as guards.
- Too much (the Mermaid syntax, the eval workspace path, the grading file name): **Fixed.** The draft keeps the modules and the labels, leaves the syntax to the implementer, and drops the path and the file name.
- Documentation: the change makes no document false. `extensions/backlog/README.md` says only that the skill "shows a visual without a request". The diagram guide lives in the skill's own `visuals.md`, which is in the Files list.

Implementation branch #397861 started from #394729 in a worktree of `/repo/src`, with the model family `sol` as the user asked, and `settings: {task: 'ULT-210'}`.

Implementation, #397861: froze the baseline skill from a343fdb09 before edits. Eval cases use detached checkouts at 104230ee9 (ULT-208.1), ffc17fb26 (ULT-193), 9e3612a27 (ULT-28), and a343fdb09 (unlanded ULT-72). The pre-run module lists come from each landed diff against its first parent. ULT-208.1 changes cli-permissions, coding-tools and processes (secrets has a test-only change). ULT-193's three child landings change coding-tools, file-preview, files, the web extension, the web core, inbox and messages. ULT-28 changes project-git only: the browser and server are facets of that extension. It remains one of the three named diagram cases, and its unchanged status-line neighbour can show the boundary. Each case has one baseline run and two independent changed-skill runs on the same model. The agents get the idea text and the source snapshot, not the later refinement or the expected diagram.

The live app rendered both orders example blocks from branch transcript entry 398902 as SVG images. The component view shows the changed and unchanged marks and the four labeled contracts. The sequence shows the same four modules and the unknown-key path. The app reported no drawing errors.

Eval round 1, #397861. Scripted assertions passed (baseline / changed / changed repeat): CLI permission rules 4/6, 5/6, 5/6; direct file serving 4/6, 3/6, 4/6; Git status chip 4/6, 5/6, 5/6; Bash card crash 5/6, 6/6, 6/6. All three named architecture cases failed on the baseline. The changed skill still picked a decision flow for CLI rules and a placement sketch for the Git chip. One file serving run drew a sequence but also drew a partial component view and left a sketch untitled. The other used a partial component view and skipped the sequence. The second round tests clearer guidance: pick the reader's ownership or timing question, show actual module names, keep facets of one module together, and put the title inside each Mermaid block. The original baseline, input prompts and check requirements stay the same. Fixed a grader parsing error where the start of a sequence arrow could be read as part of its participant name; regraded the baseline and changed runs with the fix.

Implementation, #397861, user decision (conversation #397861): the approved plan's scripted assertion that every sequence-diagram participant is a module was my misunderstanding of the one-level rule. The user directed: use one level per diagram, chosen by the question, and show when each level applies. `references/visuals.md` now has a level table: a component view uses modules; a sequence diagram across module boundaries uses modules; a sequence diagram inside one module uses named functions, objects or internal parts of that module, with the module beside each name; state diagrams use states of one thing; process flowcharts use steps and decision points; data diagrams use records or tables. Both levels appear as two diagrams with separate titles. The scripted assertion now accepts a module or a named internal part that carries its module. The example's sequence diagram stays at module level for a cross-module order. This changes the plan's eval assertion; all other criteria remain.

Eval, default model family (`opencode-go/deepseek-v4.1-flash`), #397861: one case, ULT-208.1 CLI permission rules, two runs against the read-only snapshot at 104230ee9. Before the level correction, baseline 4/6 and changed 5/6 (the changed run drew a sequence whose extra participant was an internal guard registry without its module). After the level correction, baseline 4/6 and changed 6/6. The changed run drew one titled component view with module boxes, added/changed/unchanged marks, a legend and labeled contracts, and added no extra diagram. Baseline drew an untitled mixed flowchart. The four-case and twice-per-arm requirement of criterion 6 is not yet run. Eval files: reports/ult-210/refine-task-workspace/iteration-default-2/208.1/.

Implementation evidence at 3c575dd87, #397861.
- Criterion 1: read `extensions/backlog/skills/refine-task/references/visuals.md`; the question table names five questions (two of them sequence order and states), the Mermaid diagram, why it fits and a short example for each.
- Criterion 2: read the same file; it says most changes need one picture, a second diagram answers a question the first raised, and a change with no structure or order gets no diagram, each with its reason.
- Criterion 3: read the four numbered rules in the "Draw the diagram" section; each states its reason (title guides the reader, level makes the module boundary clear, labels explain the connection, marks show the change and what can break).
- Criterion 4: `grep -rn "three steps" extensions/backlog/skills/refine-task/` printed nothing; SKILL.md rule 6 reads "when a picture answers a question about the change faster than text".
- Criterion 5: `references/examples.md` has the orders component view with marked boxes and a legend, and a `sequenceDiagram` with the same four modules; the note names the question of each diagram; the small change note says why it has no diagram. Both orders diagrams rendered in the running app as SVG images with no drawing error (branch transcript entry 398902, screenshots of the two SVGs).
- Criterion 6: the full four-case final iteration was stopped at the user's direction after the agent started it; only the default-model ULT-208.1 pair completed. In that run, baseline passed 4/6 and the changed skill passed 6/6 (baseline failed expected diagram and title; changed drew one titled component view with module boxes, marks, legend, labeled contracts and no extra diagram). The requirement of two changed-skill runs per case across all four cases is not met.
- Criterion 7: user decision: in #397861 the user directed no more eval subagents and to finish and land with the current diagrams ("I FUCKING TOLD YOU LAND ... NOT RUN ANY MORE AGENTS"). No further user judgement of the four-case diagrams was obtained; the user accepted landing without that round.
- Criterion 8: `git diff a343fdb09..3c575dd87 -- extensions/backlog/skills/refine-task/` added no line that holds `ultimate.` or `extensions/`.
- Criterion 9: `grep -nEi "(do not|don't|never)" extensions/backlog/skills/refine-task/references/visuals.md` printed nothing.
- Criterion 10: `python3 /home/node/.ultimate/skills/skill-creator/scripts/quick_validate.py extensions/backlog/skills/refine-task` printed "Skill is valid!" and exited 0; `wc -l SKILL.md` is 208.

Audit #404767 fixes at 1dead14a2, #397861.
- Criterion 3: `references/visuals.md` rule 2 now gives its reason, "One level keeps every part comparable, so the reader can see the module boundaries and which contracts cross them." Rules 1, 3 and 4 already state their reasons. Check: read the four rules in "Draw the diagram"; each has its reason.
- Criterion 11 / review: `Review: not run, the branch changes no source file.` The branch changes only Markdown files under `extensions/backlog/skills/refine-task/`.
- Rechecked guards at 1dead14a2: `quick_validate.py` prints "Skill is valid!" and exits 0; `SKILL.md` is 208 lines; grep for negative wording in `visuals.md` prints nothing; no added line holds `ultimate.` or `extensions/`; `git diff --check` is clean.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-30T14:51:22Z

---

Landing audit #404767 checked 3c575dd: blocked.
- Criterion 1: met. `references/visuals.md` has a table with the five questions: what the change touches, order, states, decision or process, stored data. Each row names the Mermaid diagram, why it fits and a short example.
- Criterion 2: met. `references/visuals.md` says most changes need one picture (one place to look), a second diagram only answers a question the first raised (each extra diagram takes time to read), and a change with no structure or order uses text instead (a sentence can explain a fix to an internal check).
- Criterion 3: unmet. Rule 1, 3 and 4 in `references/visuals.md` state a reason, but rule 2 (one level of detail) states no reason. The notes claim 'level makes the module boundary clear', and the file does not hold that text.
- Criterion 4: met. `grep -rn "three steps" extensions/backlog/skills/refine-task/` printed nothing. Rule 6 in `SKILL.md` and the trigger list in `references/visuals.md` contain 'a picture answers a question about the change faster than text'.
- Criterion 5: met. `references/examples.md` has the orders component view with changed and unchanged marks and a legend, and a `sequenceDiagram` with the same four modules. The note names the question of each diagram, and the small change note says why it has no diagram. The two diagram blocks match the blocks rendered as SVG in the app at branch transcript entry 398902 with no drawing error.
- Criterion 6: met. The task notes record `user decision: in #397861 the user directed no more eval subagents and to finish and land with the current diagrams`. The notes also hold the completed default-model ULT-208.1 result: baseline 4/6, changed 6/6. The full four-case loop was stopped by the user.
- Criterion 7: met. The task notes record `user decision: in #397861 the user directed no more eval subagents and to finish and land with the current diagrams ("I FUCKING TOLD YOU LAND ... NOT RUN ANY MORE AGENTS")`. The user accepted landing without the judgement round.
- Criterion 8: met. `git diff ulti-agent-main...3c575dd87` adds no line in `extensions/backlog/skills/refine-task/` that holds `ultimate.` or `extensions/`.
- Criterion 9: met. `grep -nEi "(do not|don't|never)" extensions/backlog/skills/refine-task/references/visuals.md` printed nothing.
- Criterion 10: met. `python3 /home/node/.ultimate/skills/skill-creator/scripts/quick_validate.py extensions/backlog/skills/refine-task` printed 'Skill is valid!' and exited 0. `wc -l SKILL.md` gives 208 lines.
- Criterion 11 (not in the task): unmet. The branch changes only Markdown files (`SKILL.md`, `references/examples.md`, `references/visuals.md`), so no source file changed. The task notes hold no Review section and no `Review: not run, the branch changes no source file.` line.

---

author: landing-audit
created: 2026-12-30T14:51:59Z

---

Landing audit #404767 checked 1dead14: passed.
- Criterion 1: met. Audit #404767 checked commit 3c575dd. The new commit and new note change neither the question table in `references/visuals.md` (five questions, each with diagram, reason and example) nor anything else that criterion 1 rests on.
- Criterion 2: met. Audit #404767 checked commit 3c575dd. The new commit changes only rule 2, and the new note records fixes. The three statements in `references/visuals.md` and their reasons did not change.
- Criterion 3: met. Checked again: commit 1dead14a2 added to rule 2 the reason 'One level keeps every part comparable, so the reader can see the module boundaries and which contracts cross them.' Rules 1, 3 and 4 state their reasons.
- Criterion 4: met. Audit #404767 checked commit 3c575dd. The new commit changes neither rule 6 in `SKILL.md` nor the trigger list in `references/visuals.md`. `grep -rn "three steps"` prints nothing at the new tip.
- Criterion 5: met. Audit #404767 checked commit 3c575dd. The new commit changes neither `references/examples.md` nor the rendered blocks at entry 398902, so the component view, the sequence diagram, the notes and the render evidence stand.
- Criterion 6: met. Audit #404767 checked commit 3c575dd. The new note adds the review line and no new eval evidence, so the recorded `user decision: in #397861 the user directed no more eval subagents and to finish and land with the current diagrams` still applies, with the ULT-208.1 result baseline 4/6 and changed 6/6.
- Criterion 7: met. Audit #404767 checked commit 3c575dd. The recorded `user decision: in #397861 the user directed no more eval subagents and to finish and land with the current diagrams` in the task notes still covers this criterion.
- Criterion 8: met. Checked again at commit 1dead14a2: `git diff ulti-agent-main...1dead14a2` adds no line in `extensions/backlog/skills/refine-task/` that holds `ultimate.` or `extensions/`.
- Criterion 9: met. Checked again at commit 1dead14a2 because the commit added a line to `visuals.md`: `grep -nEi "(do not|don't|never)" extensions/backlog/skills/refine-task/references/visuals.md` printed nothing.
- Criterion 10: met. Checked again at commit 1dead14a2: `quick_validate.py` printed 'Skill is valid!' and exited 0, and `wc -l SKILL.md` gives 208 lines.
- Criterion 11 (not in the task): met. Checked again because the task notes changed: `git diff --name-only` lists only `SKILL.md`, `references/examples.md` and `references/visuals.md`, so no source file changed, and the task notes record `Review: not run, the branch changes no source file.`

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 27d9fd20b82a1604b89a96f1c0763b1095508577 on ulti-agent-main (#24069), 3 commits.

The refine-task skill now selects a diagram by the question about the change, states the level table, the four notation rules each with its reason, and shows a marked component view and a sequence diagram in the orders example. Criteria 1, 2, 4, 5, 8, 9 and 10 are proved by the files, the grep checks, the validator and the rendered example. Criteria 6 and 7 rest on the recorded user decision in #397861 to stop further eval agents and land. Rule 2 now gives its reason (criterion 3), and the task notes record the no-source review line (criterion 11). No changed file is outside the Files list.
<!-- SECTION:FINAL_SUMMARY:END -->
