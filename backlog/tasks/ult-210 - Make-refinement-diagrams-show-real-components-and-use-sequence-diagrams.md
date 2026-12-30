---
id: ULT-210
title: Make refinement diagrams show real components and use sequence diagrams
status: To refine
assignee: []
created_date: '2026-12-30T13:23:28Z'
updated_date: '2026-12-30T13:37:25Z'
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

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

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
<!-- SECTION:NOTES:END -->
