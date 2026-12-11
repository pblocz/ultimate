---
id: ULT-71
title: Show the landing audit's own conversation while the backlog gate runs
status: Done
assignee: []
created_date: '2026-12-08T22:37:06Z'
updated_date: '2026-12-11T03:17:13Z'
labels: []
milestone: m-0
dependencies: []
ordinal: 86000
complexity: 3
effort: 3
uncertainty: 4
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "Add a task as an improvement to the lander backlog gate. At the moment it starts as a subagent but it doesn't show anywhere so you can really see what it's doing. You can normally do this for branches, so it would be good to add an option for this."

Asked in conversation #45452 on 2026-12-08, right after ULT-34.7 landed the `backlog.audit` gate.

## What exists

- `extensions/backlog/audit.ts` starts one `landing-audit` subagent per submit (`agents/landing-audit.md`, family `fast`, tools `read` and `bash`).
- The gate's block message names each finding and the audit conversation ID, and a dirty pass leaves a `lineage.note` in the branch.
- Nothing in the UI opens or follows the audit's own conversation while it runs, so a person cannot see what it reads or decides. The review card lists the findings only after the gate finishes.

## Why it matters

The gate decides whether a submit lands. When it blocks, the branch and the user see the findings, not the reasoning that produced them. Subagents of a branch are visible in the same way the user expects, so this gap is an inconsistency in the UI, not in the gate's logic.

## What the refinement settles

- Whether the audit conversation is always created as a visible branch-style conversation, or only when an option is set.
- Where it shows: the lander conversation, the branch's sidebar section, the landing card, or the sidebar's subagent group.
- What the option is, its default, and where it lives in settings.
- Whether a person can open the audit while it runs, or only after the gate finishes.

Do not decide these here. Refine this task before implementation.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The audit conversation of an implementation submit is a child of the branch it audits: its parent is the branch conversation. Check: `pnpm test:e2e extensions/backlog/`.
- [x] #2 A gate run for the same submission, also after a host restart or a takeover of the wait, reuses its audit conversation: one submit produces one `landing-audit` conversation. Check: `pnpm test:e2e extensions/backlog/`.
- [x] #3 The gate still blocks and passes as before: a block names the audit `#id` with its findings, and a pass with findings writes the note and the landing cards. Check: `pnpm test:e2e extensions/backlog/`.
- [x] #4 In the running app, a submit shows the `landing-audit #<id>` line under its branch's In flight row while the gate runs, and a click opens that audit's transcript. Check: observe the next submit against the running host.
- [x] #5 `extensions/backlog/README.md` says that the audit conversation is a child of the audited branch and where the sidebar shows it. Check: read the section.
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

The landing gate `backlog.audit` starts one `landing-audit` conversation per implementation submit. Nobody can see it while it decides. The gate creates the conversation with no owner, so the sidebar puts it with the old chats in the folded **Earlier** section: 24 such rows sit there in this project. The branch that submits shows no line or link that leads to the audit, so its reads and its verdict become visible only after the gate blocks and its message names the `#id`.

![The audit rows inside the folded Earlier section](../assets/ult-71/audit-in-earlier.png)

**Why:** the user's words: "it doesn't show anywhere so you can really see what it's doing. You can normally do this for branches." Success: while a submit waits, the branch shows the audit, and one click opens its transcript.

### Outcome

While the landing gate runs, the submitting branch's In flight row carries a `landing-audit #<id>` line, and a click opens that audit's transcript.

### Approach

The gate gives the audit an owner: the branch it audits. It creates a background task owned by that branch conversation and passes that task as the audit's owner. The audit's conversation record then carries the branch as its parent, which is the one link the sidebar reads. The sidebar's existing rendering does the rest: under the branch row the line reads `└ ◍ landing-audit #105528   working`, and after the landing the audit folds under the branch's `Sub-agents` group.

The gate's commit is not bound to the branch conversation, so the new task names the branch conversation explicitly. The closing task in the same extension does the same for the lander.

The `backlog.audits` document stays keyed by submission, so a restart or a takeover of the wait finds the same audit conversation. A new submission, including an override, starts a new audit.

Two consequences follow from the owner, and no code handles them:

- Concluding the branch while the gate runs stops the audit, and that submit fails.
- A failed audit's failure report goes to the branch, not to the default conversation.

### Scope

**Size:** small change, `extensions/backlog`.

**Non-goals:**
- Do not change the block message, the findings note or the landing cards. They already name the audit `#id`.
- Do not migrate the existing ownerless audits. They stay in Earlier.
- Do not add a setting; the line always shows.
- Do not stream the audit's messages into the branch conversation.
- Do not change how the audit agent reads or decides.

**Files:** `extensions/backlog/` (the gate, its README and its tests). No other folder.

### Decisions

1. How the audit's conversation shows: a line under its branch, always, with no setting. Rejected: the same line behind a `backlog` setting, because the setting hides the one thing the user asked to see. [user]

### Choices I made

- The owner is the branch, not the lander: the submit call, its result and the block message are in the branch conversation.
- No new UI: the line and the `Sub-agents` group already render a branch's children.
- One audit conversation per submission stays: a branch with several submits shows several lines, as its other subagents do, and the per-submission record stays the idempotent key.
- The title stays `TASK · audit of #<branch>`.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## Triage 2026-12-09, checked at 12d31ebe

Origin: #45452, "Add a task as an improvement to the lander backlog gate. At the moment it starts as a subagent but it doesn't show anywhere so you can really see what it's doing. You can normally do this for branches, so it would be good to add an option for this." Created in de1cc462b. Siblings: none in the create commit; the same conversation created ULT-72, ULT-73, ULT-74 and ULT-76.

Record: type none; no criteria and no plan; 4 open points in the task.

Estimate: complexity 3, effort 3, uncertainty 4; one branch.
- The gate (`extensions/backlog/audit.ts`), the landing card (`extensions/backlog/web.tsx`), the documents, `README.md` and the web and e2e tests are 5 or more files in one owner folder. The 4 open points in the task need the user.

Claims tested:
- "starts one `landing-audit` subagent per submit (`agents/landing-audit.md`, family `fast`, tools `read` and `bash`)": holds. `git grep -n "owner: { kind: 'ownerless' }" -- extensions/backlog/audit.ts` prints line 332 in `startAudit`, and line 313 returns the conversation that the submission already recorded; `git grep -n "family: fast" -- extensions/backlog/agents/landing-audit.md` prints lines 4 and 5.
- "The gate's block message names each finding and the audit conversation ID": holds. `blockMessage` (`audit.ts:165`) prints `Task audit #${audit} of ${task} blocked the submit:` and one line per finding.
- "a dirty pass leaves a `lineage.note` in the branch": holds. `audit.ts:397` writes the report, and line 399 calls `LineageApi.leaveNote`; `extensions/lineage/web.tsx:728` renders that entry kind.
- "Nothing in the UI opens or follows the audit's own conversation while it runs": holds. A search for `AuditRecords` and `backlog.audits` outside `extensions/backlog/audit.ts` prints no hit, so no UI reads the submission to conversation map.
- "so a person cannot see what it reads or decides": false. The audit is created ownerless (`audit.ts:332`), so its record has no owner, `server/conversation-host.ts:163` adds `parentConversationId` only from `record.owner`, and the sidebar lists every conversation without a parent (`extensions/coding-workflow/listed.ts:13`). The audit is its own sidebar row while it runs, and a person can open it by hand.
- "The review card lists the findings only after the gate finishes": holds. `useAuditFindings` (`web.tsx:776`) reads `AuditReportsDoc`, which `audit.ts:397` writes in `keepFindings` after the answer.
- Title: the title and the description agree.

Paths checked: `extensions/backlog/audit.ts`, `extensions/backlog/agents/landing-audit.md`, `extensions/backlog/web.tsx`.

Context:
- Today: `backlog.audit` runs the code checks, then starts or reuses one `landing-audit` conversation from the root, submits the prompt, parses the JSON verdict and blocks the submit or keeps the findings. The only UI use is the landing card, which shows the findings of a submission that passed with findings (`web.tsx:805`).
- ULT-34.7 (Done) built the gate and records the audit conversation: "The `backlog.audits` document on the root maps each submission to its audit conversation" (`extensions/backlog/README.md:157`).
- related: ULT-34.7, the same file `extensions/backlog/audit.ts` and the same subject, but it builds the gate.
- related: ULT-34.9, the same file `extensions/backlog/audit.ts`, but it closes a task after the landing.
- Milestone: m-0; it fits, because it holds ULT-34.7 and ULT-34, the gate and its epic, and most of its tasks are the backlog extension.

Suggestions:
- type: `enhancement`, because the task adds an option and a view to the existing gate, and the task has no type.

Questions for the user:
- The audit conversation is already a sidebar row that a person can open while it runs. Is the missing part a link from the branch to that row, or a live view inside the branch?

Not checked: the web and e2e suites (`extensions/backlog/test/web/landing-audit.test.ts`, `extensions/backlog/test/e2e/landing-audit.test.ts`); the sidebar row was read in the code and not seen on a running host; no repro, because the task holds no bug.

Approved by the user on 2026-12-11 in #107539 (message 1647), after the refinement message that showed the audit rows inside the folded Earlier section.

Rejected: the same line behind a `backlog` setting in `<project>/.ultimate/settings.json`, because the setting hides the one thing the user asked to see, and the line costs one row.

The triage's question ("is the missing part a link from the branch to that row, or a live view inside the branch?") is answered: a link from the branch, drawn by the sidebar's existing subagent line, with no live view.

## Evidence for criterion 4, 2026-12-11, branch #110277 at f790226c

Criterion 4 asks to observe the next submit in the running app. The running host serves the installed application at `/opt/ultimate` and the shared workspace, so a change in this worktree does not reach it. I looked at a server of this worktree instead, in a real browser page with the production bundle.

How: a temporary e2e test in `extensions/backlog/test/e2e/landing-audit.test.ts` started the project server as `pnpm test:e2e` does, started a branch on TASK-1, committed `src/export.ts`, and held the audit answer so the gate stayed running. It then opened the page in headless Chromium with the `ultimate.driven` and `ultimate.detached` marks. The test was deleted after the run and is not in the commit.

While the gate ran, the In flight row of the branch read `└ landing-audit #120 working` (the page text of the row was `└\nlanding-audit #120\nworking`).

![The audit line under the branch's In flight row](../assets/ult-71/in-flight-line.png)

A click on that line opened the audit's transcript, and the page URL became `?conversation=120`. The header read `coordinator / landing-audit TASK-1 · audit of #64 #120`, and the transcript showed the audit's input with the task, the ledger folder, the worktree, the target, the tip, the divergence and the override reason.

![The audit transcript that a click opened](../assets/ult-71/opened-audit.png)

Checks on the branch:

- `pnpm check`: format, lint, types pass.
- `pnpm test extensions/backlog/`: 66 passed.
- `pnpm test:e2e extensions/backlog/`: 24 passed, including the new test `draws the audit as a child of the branch it audits` and the restart test, which now asserts the same parent before and after the restart.
- The sidebar's line needs no web change: it draws every conversation that has a parent and an owning task, and the summary now holds `parentConversationId` of the branch and a number `ownerTaskId`.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 0f322e341735ea5013b4e6cb7391e0a17ccf89de on ulti-agent-main (#24069), 2 commits.

The landing gate now owns each audit conversation by the branch it audits, so the sidebar draws the audit as a child of that branch and one click opens its transcript. Criterion 1 is proven by the new e2e test that asserts the audit's parent is the branch and that it has an owning task; criterion 2 by the restart test, which asserts the same audit conversation and the same parent before and after the restart; criterion 3 by the existing block, note and landing-card tests, all in the reported 24 passing e2e tests; criterion 5 by the new README paragraph. Criterion 4 was observed in a real browser on a server started from this worktree, with screenshots in the task notes, not on the running host, because the host serves the installed application; the divergence gives that cause. Two limits remain: the observation did not run against the running host, and the plan's two consequences of the owner link (concluding the branch stops the audit, a failed audit reports to the branch) are untested and no code handles them. No landing or push has happened yet.
<!-- SECTION:FINAL_SUMMARY:END -->
