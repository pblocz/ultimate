---
id: ULT-58
title: Promote a conversation into a branch
status: To refine
assignee: []
created_date: '2026-12-07T02:09:05Z'
updated_date: '2026-12-09T19:56:24Z'
labels:
  - ui
  - lineage
milestone: m-5
dependencies: []
type: feature
ordinal: 69000
complexity: 3
effort: 3
uncertainty: 3
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "when I start a conversation about a topic that it starts as something short and ephemeral, it might turn into something more permanent and then I need to maybe do some work on something. So what I want to be able to do is to allow, maybe through a user action, to promote it to a branch."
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
## Triage 2026-12-09, checked at b7587a56

Origin: #35237, "Yes, uh create this as a task in the backlog. Basically the goal is when I start a conversation about a topic that it starts as something short and ephemeral, it might turn into something more permanent ... allow, maybe through a user action, to promote it to a branch.", and the earlier "Is there a task already in the backlog for moving a conversation into a branch?". Created in 0e0d00322. Siblings: none.

Record: type feature; no criteria and no plan; no open points.

Estimate: complexity 3, effort 3, uncertainty 3; likely split.
- Two owner folders: `extensions/lineage` holds the fork mechanism, and `extensions/coding-workflow` holds the only user action that starts a branch. The task names no paths, so this comes from the area in Context. One point needs the user: what a promotion does to the existing conversation.

Claims tested:
- "allow, maybe through a user action, to promote it to a branch": holds. Evidence: `grep -rn -i "promote" extensions/ web/ server/ shared/ lib/` prints nothing, and `extensions/coding-workflow/start.ts:83` starts a branch only through `LineageApi.branch`, which forks a new conversation (`extensions/lineage/server.ts:822` runs `tx.forkConversation(from, at, ...)`).
- Title: the title and the description agree.

Paths checked: `extensions/coding-workflow/start.ts`, `extensions/coding-workflow/branchmode.tsx`, `extensions/lineage/api.ts`, `extensions/lineage/server.ts`.

Context:
- Today: the composer Branch mode is the only user action that creates a branch. Enter runs `startBranch` with the draft as the new branch's first input. `startBranch` forks from the tree root and records the caller in `by`. `BranchInput` (`extensions/lineage/server.ts:696`) has no field that makes the source conversation the branch itself.
- related: ULT-65, the same owner folders and the same branch-start path, where `by` records who started the branch.
- related: ULT-46, the composer Branch mode, which is where a user action on a branch lives today.
- Milestone: m-5 (current); no milestone fits, because m-5 holds only side chat tasks (ULT-47, ULT-51, ULT-52) and m-1's description is the Git and workspace decoupling that this task does not name.

Questions for the user:
- Does a promotion make the existing conversation a branch in place, or start a branch from its history and leave the conversation as it is, because the code has only the second mechanism today and the task does not say which one it wants.
- Where does the user action sit: the composer Branch mode, the conversation header, or the sidebar, because the task says "maybe through a user action" and names no surface.

Not checked: no repro, because the task holds no claim that a command can test. The archive, the drafts, the decisions and the docs were searched for the same subject and hold no match.
<!-- SECTION:NOTES:END -->
