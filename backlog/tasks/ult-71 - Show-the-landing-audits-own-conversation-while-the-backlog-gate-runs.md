---
id: ULT-71
title: Show the landing audit's own conversation while the backlog gate runs
status: To refine
assignee: []
created_date: '2026-12-08T22:37:06Z'
updated_date: '2026-12-09T20:05:24Z'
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

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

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
<!-- SECTION:NOTES:END -->
