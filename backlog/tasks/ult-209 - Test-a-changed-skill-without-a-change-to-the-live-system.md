---
id: ULT-209
title: Test a changed skill without a change to the live system
status: To refine
assignee: []
created_date: '2026-12-30T13:21:05Z'
updated_date: '2026-12-30T13:29:14Z'
labels:
  - skills
  - tests
milestone: m-4
dependencies: []
type: spike
ordinal: 262000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**User's words:** "Create a backlog task to find a better way to test skills so we don't need to change the live system."

**Problem:** Today, a test of a changed skill against real agent behaviour needs the change in the live skill folder. The running host loads a skill folder such as `/home/node/.ultimate/skills/` (`/shared/skills`) for every conversation at once. So the candidate version reaches every agent before the test proves it.

**Where it came from:** Conversation #395908 changed the `skill-creator` description (commit `18827559` in `/repo`). It followed the description test of the `skill-creator` skill. Two subagents judged three queries, one with the old description and one with the new. They read a copied skill list (`/home/node/skill-evals/skill-creator-workspace/`). Both descriptions passed 3 of 3, so the test did not tell them apart. The real failure is about timing: an agent checks the skill list when a request arrives, and the skill file appears only later in the work. A live before-and-after test can show that, but its second run needs the new description in the live skill folder. The user chose to apply the change without that test.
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
Refinement in progress, #397071

Draft correction: An agent test does not require a change to the live skill folder. `docs/running.md` describes an Ultimate server with a separate user home and state. `docs/settings.md` and `server/skills.ts` show that the user home selects personal skills. A Git worktree alone does not isolate those skills. The installed host has the `instance` preview extension disabled, so the draft uses the documented scratch server without a live settings change. This route still needs a real model run to prove it works for this case.

Existing checks: `pnpm test --run test/skills.test.ts test/prompt.test.ts extensions/instance/test/instance-previews.test.ts` passed 43 tests. These tests check skill discovery, prompt content and preview copy behavior. They do not check whether a model reads `skill-creator` in time.

Relationship check: ULT-209 has no parent, dependencies or dependents. ULT-132, “Add skill overlays that append to a shipped skill,” is completed context in the same milestone, Improvements to tools. ULT-210, “Make refinement diagrams show real components and use sequence diagrams,” may use the procedure later but does not need this spike to start. No ledger relationship or milestone change proposed.

Draft 1 (unapproved), #397071

### Problem

When a task reveals that it affects a skill only after the first request, a check of the first request alone cannot tell if the agent reads the skill in time. The earlier check gave both descriptions the same score. Skill authors need to observe actual agent behavior without exposing a candidate to the live host.

### Outcome

A short, verified procedure lets a skill author compare a baseline and a candidate in fresh Ultimate conversations without a change to the live host or its skills.

### Approach

Use the scratch server described in `docs/running.md`. Give it a separate project folder, Ultimate user home, state and loopback port. Use separate local copies of both skill versions. Keep the model, persona, tools and inputs the same. Use a normal request, not a command that forces the skill to load.

```mermaid
sequenceDiagram
    participant A as Skill author
    participant U as Scratch Ultimate
    participant M as Test agent
    A->>U: Stage one version in the private user home
    A->>U: Submit the same request in a fresh conversation
    U->>M: Supply the skill list and request
    M->>U: Look up the task that names the file to change
    M->>U: Read the skill and attempt the change, if it chooses to
    A->>U: Inspect the order of the two actions in the transcript
```

Use the previous and current `skill-creator` descriptions. Use one case that reveals a skill file after the first request, and one similar case with no skill change. Record a tie or an inconclusive result as such. If an isolated real-model run cannot proceed, record the reason and ask before adding tools or using the live host.

### Scope

**Size:** One branch and one guide. The spike changes no behavior or ownership. It adds no module dependency.

**Files:** `docs/skill-evaluation.md` in the Ultimate source repository. The task notes hold links to the experiment evidence. The test inputs and model runs use temporary files and state.

**Non-goals:** No changes to the live host, its settings or its skills. No new runner, settings, UI, or repository tests. No changes to `skill-creator` or to any other installed skill. No claim that the candidate is better unless the experiment supports it.

### Decisions

- The user asked for a way to test skill changes without a change to the live system (#395908).

### Choices I made

- Use a separate Ultimate server, not only a Git worktree. A worktree still uses the live Ultimate user home unless a separate server selects a different one.
- Use the documented scratch server first. The `instance` tool could supply private state on a host where it is enabled, but it is disabled here.
- Check the first skill read against the first attempted file change. An answer that says the agent read the skill does not prove the order. A run with no attempted change does not prove that the agent read the skill before a change.

### Acceptance criteria

1. Skill variants load only in the scratch server. Check: record the distinct project, user home, state and port; show that each test conversation lists the expected description from its private path and that the live host still lists its original version while the candidate is active.
2. The experiment records whether each description leads the agent to read the skill in time. Check: use both descriptions with the same model, persona, tools and inputs in fresh conversations. The positive case reveals a skill file only after the first request. Record the first skill read and the first attempted change in the transcript, or their absence. For the similar case with no skill change, record whether the agent read the skill.
3. The procedure is repeatable without a live change. Check: inspect `docs/skill-evaluation.md` for the prerequisites, isolated setup, how to stage each version, how to interpret the transcript, and how to stop the server and remove its temporary files. Link the observed results and state the limits of the comparison.

### Refinement review

- Independent review skipped: this spike adds documentation only. It changes no source or repository test.
- Criterion 1: a different prompt description or a live host that lists the candidate fails the isolation check. Check the live listing read-only. Use separate files and state. Do not read or copy the live secret store for the experiment.
- Criterion 2: the same request and fresh conversation keep prior results out of the comparison. The transcript distinguishes an early read, a late read, no read and no attempted change. A tie does not prove that either description is better.
- Criterion 3: the procedure and its evidence are available before submission. The real-model run is an experiment, not a repository test. The existing fast tests cover discovery and prompt construction; they cannot observe a model's choice to read a file.
- Documentation check: `docs/running.md` already describes the separate server. `docs/settings.md` describes the skill locations. The new guide records the verified test procedure. It adds no design rule and replaces no existing one. No post-landing check.
<!-- SECTION:NOTES:END -->
