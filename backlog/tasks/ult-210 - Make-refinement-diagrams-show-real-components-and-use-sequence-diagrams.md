---
id: ULT-210
title: Make refinement diagrams show real components and use sequence diagrams
status: To refine
assignee: []
created_date: '2026-12-30T13:23:28Z'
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
