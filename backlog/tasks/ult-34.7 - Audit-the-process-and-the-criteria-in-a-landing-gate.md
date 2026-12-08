---
id: ULT-34.7
title: Audit the process and the criteria in a landing gate
status: Done
assignee: []
created_date: '2026-12-06T14:04:21Z'
updated_date: '2026-12-08T22:18:44Z'
labels:
  - workflow
milestone: m-0
dependencies:
  - ULT-34.2
  - ULT-34.5
  - ULT-34.6
parent_task_id: ULT-34
priority: medium
type: feature
ordinal: 41000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Part of the scoped task workflow (parent task, decisions 8 to 10).

The user's words: "trigger a quick agent as the first step of landing, not to review the code, but to assess if the process was fulfilled and that the acceptance criteria were met."

Outcome: a landing gate refuses a submission whose task process is not complete, and returns the reasons to the branch.

Known scope:
- Code checks: the task was approved (`To implement`, then `In progress`), and each scope change cites an ask the user answered.
- A small, fast, read-only agent checks two questions separately: does the evidence prove each criterion, and does each change serve a criterion.
- It reads the task, the commit list and the diff stat. It does not review code quality.
- A fail returns its reasons like a failed check. The override from ULT-34.6 applies.

Refine this task before implementation.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A submit without a task link lands, and no audit conversation starts. Check: `pnpm test:e2e extensions/backlog/test/e2e/landing-audit.test.ts`.
- [x] #2 A submit from a refinement branch lands, and no audit conversation starts. Check: `pnpm test:e2e extensions/backlog/test/e2e/landing-audit.test.ts`.
- [x] #3 An implementation task in another status blocks. The message names the task ID, the status and the required status. Check: `pnpm test:e2e extensions/backlog/test/e2e/landing-audit.test.ts`.
- [x] #4 An archived task blocks by code, and no audit conversation starts. Check: `pnpm test:e2e extensions/backlog/test/e2e/landing-audit.test.ts`.
- [x] #5 A missing task blocks by code, and no audit conversation starts. Check: `pnpm test:e2e extensions/backlog/test/e2e/landing-audit.test.ts`.
- [x] #6 A committed file with uncommitted changes in the worktree blocks by code. The message names the path, and no audit conversation starts. Check: `pnpm test:e2e extensions/backlog/test/e2e/landing-audit.test.ts`.
- [x] #7 An uncommitted file that the submit does not commit does not block. Check: `pnpm test:e2e extensions/backlog/test/e2e/landing-audit.test.ts`.
- [x] #8 A task in progress starts one audit conversation from `landing-audit` on the `fast` family. Check: `pnpm test:e2e extensions/backlog/test/e2e/landing-audit.test.ts` reads its profile and family.
- [x] #9 The audit's first input holds the task ID, the ledger folder, the branch worktree, the target, the tip and the divergence. Check: `pnpm test:e2e extensions/backlog/test/e2e/landing-audit.test.ts`.
- [x] #10 A gate run after a host restart waits for the same audit conversation. Check: `pnpm test:e2e extensions/backlog/test/e2e/landing-audit.test.ts` reopens the host during the audit, and one audit conversation exists.
- [x] #11 A gate that reaches its deadline stops the audit conversation. Check: `pnpm test:e2e extensions/backlog/test/e2e/landing-audit.test.ts`.
- [x] #12 A missing or invalid JSON block is a technical error. Check: `pnpm test extensions/backlog/test/server.test.ts`.
- [x] #13 An unmet criterion blocks. The message names the criterion number, the reason and the audit conversation ID. Check: `pnpm test:e2e extensions/backlog/test/e2e/landing-audit.test.ts`, with a faux audit answer.
- [x] #14 An extra file blocks. The message names the file and the audit conversation ID. Check: `pnpm test:e2e extensions/backlog/test/e2e/landing-audit.test.ts`, with a faux audit answer.
- [x] #15 A listed file that did not change does not block. Check: `pnpm test:e2e extensions/backlog/test/e2e/landing-audit.test.ts`, with a faux audit answer.
- [x] #16 An override reason reaches the audit's first input. Check: `pnpm test:e2e extensions/backlog/test/e2e/landing-audit.test.ts`, with a faux audit answer.
- [x] #17 An override reason does not pass a status block. Check: `pnpm test:e2e extensions/backlog/test/e2e/landing-audit.test.ts`, with a faux audit answer.
- [x] #18 On an override retry, a finding that the agent accepts does not block. Check: `pnpm test:e2e extensions/backlog/test/e2e/landing-audit.test.ts`, with a faux audit answer.
- [x] #19 A dirty pass leaves a `lineage.note` in the branch with each finding, each accepted reason and the audit conversation ID. Check: `pnpm test:e2e extensions/backlog/test/e2e/landing-audit.test.ts`, with a faux audit answer.
- [x] #20 A clean pass leaves no note. Check: `pnpm test:e2e extensions/backlog/test/e2e/landing-audit.test.ts`, with a faux audit answer.
- [x] #21 A block leaves no note. Check: `pnpm test:e2e extensions/backlog/test/e2e/landing-audit.test.ts`, with a faux audit answer.
- [x] #22 Every card of a dirty-pass submission shows its findings, landed or failed. Check: `pnpm test extensions/backlog/test/web/landing-audit.test.ts`.
- [x] #23 The card adds nothing for a clean pass. Check: `pnpm test extensions/backlog/test/web/landing-audit.test.ts`.
- [x] #24 The card adds nothing for another submission of the same branch. Check: `pnpm test extensions/backlog/test/web/landing-audit.test.ts`.
- [x] #25 Without `backlog.workflow`, the branch start, the reactor and the board behave as today. Check: the existing cases of `pnpm test extensions/backlog/` and `pnpm test:e2e extensions/backlog/` pass.
- [x] #26 Custom statuses select the branch type. Check: `pnpm test:e2e extensions/backlog/test/e2e/branch-task.test.ts``.
- [x] #27 Custom statuses set the status that the reactor writes. Check: `pnpm test:e2e extensions/backlog/test/e2e/branch-task.test.ts``.
- [x] #28 The `task` help text names the configured statuses. Check: `pnpm test:e2e extensions/backlog/test/e2e/branch-task.test.ts`` reads the tool help.
- [x] #29 Custom statuses move the Start branch button. Check: `pnpm test extensions/backlog/test/web/branch-start.test.ts`.
- [x] #30 The Start branch dialog text names the configured statuses. Check: `pnpm test extensions/backlog/test/web/branch-start.test.ts`.
- [x] #31 The persona states read-only work. Check: read `extensions/backlog/agents/landing-audit.md`.
- [x] #32 The persona gives Evidence over the acceptance criteria only, and Scope over the Files list, as two separate verdicts. Check: read `extensions/backlog/agents/landing-audit.md`.
- [x] #33 The persona states the override rule of decision 21. Check: read `extensions/backlog/agents/landing-audit.md`.
- [x] #34 The persona's JSON shape matches the parser. Check: compare `extensions/backlog/agents/landing-audit.md` with the parser in `extensions/backlog/audit.ts`.
- [x] #35 Ledger skill step 6 has no manual audit. Check: read step 6 of `extensions/backlog/skills/ledger/SKILL.md`.
- [x] #36 Step 6 states the commit-message evidence, the `coding-review` recommendation and the gate. Check: read step 6.
- [x] #37 Step 6 states the three rules of decision 20. Check: read step 6.
- [x] #38 `/workspace/AGENTS.md` step 3 has no manual audit line, and recommends a code review. Check: read the line.
- [x] #39 `/workspace/AGENTS.md` allows an image copy to `backlog/assets/<task id>/`, committed by name. Check: read the ledger rules.
- [x] #40 The README documents `backlog.workflow` and its defaults. Check: read `extensions/backlog/README.md`.
- [x] #41 The README states that other statuses need own copies of the skills. Check: read `extensions/backlog/README.md`.
- [x] #42 The README documents the gate. Check: read `extensions/backlog/README.md`.
- [x] #43 The project checks pass. Check: `pnpm check`.
- [x] #44 The work changes only the Files list. Check: compare both commit diffs with the list.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Checks pass
- [x] #2 Docs updated
- [x] #3 Final summary written
- [x] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
### Problem

Nothing checks a submit against its approved task before it lands. Today each implementation branch runs a manual "evidence and scope audit" with a `reviewer` subagent (ledger skill step 6). A branch can skip it: ULT-34.5 landed with no audit. Extra files and unmet criteria can then land.

**Why:** The user's words: "trigger a quick agent as the first step of landing, not to review the code, but to assess if the process was fulfilled and that the acceptance criteria were met." Success: a linked submit that changes files outside its task, or does not meet its criteria, does not land, and the branch gets the reasons.

### Outcome

A Backlog landing gate audits each submit of an implementation branch against its task, and blocks extra files and unmet criteria with the reasons.

### Approach

Backlog registers the landing gate `backlog.audit` through `WorkspacesApi.registerGate` (ULT-34.6) in `host.onOpen`, and removes it in `host.onClose`. The gate reads the branch link from `BranchSettingsDoc.task` of the submitting conversation (ULT-34.5). Without a link, or with a `refinement` link, it passes. With an `implementation` link, code checks that the task has the configured in-progress status, and that no file the submit commits has uncommitted changes in the branch worktree.

Then the gate starts an ownerless audit subagent from the new definition `landing-audit`, and keeps a durable Backlog record from the submission ID to that conversation, as `mergeRepo` in `extensions/project-git/sync.ts` does. It submits the prompt and waits for the answer, as `extensions/automations/scheduler.ts` does. The agent runs in the branch worktree. It reads the whole task, the commit messages, the diff stat and the files itself, with `read` and `bash`. It gives two verdicts, Evidence and Scope, and ends with a JSON block.

The gate blocks on unmet criteria and on extra files. A pass with a non-blocking or accepted finding adds the finding to the landing card through `LandingCardAdditions`, and leaves the same note in the branch through `LineageApi.leaveNote`. The three workflow statuses become `backlog.workflow` settings, with the current names as defaults.

### Scope

**Size:** One branch: the Backlog extension in `/repo/src`, then the project `AGENTS.md` and the `src` pointer in `/repo`.

**Non-goals:**
- Do not review code quality in the audit.
- Do not check scope-change asks, the approval history or the message log in code.
- Do not change Workspaces, Subagents, Lineage or Messages. Use their APIs.
- Do not add a report field to the gate verdict, or a generic report point for gates.
- Do not change the ULT-34.6 gate contract to make gates durable. Backlog keeps its own record.
- Do not run tests in the audit. `lander.checks` stays the test step.
- Do not write the ledger from the gate, and do not close the task. ULT-34.9 owns the close.
- Do not audit a submit without a task link, or a submit from a refinement branch.
- Do not add a card addition or a note for a clean pass or for a block.
- Do not block on an uncommitted file that the submit does not commit.
- Do not change the divergence text. ULT-34.8 owns it.
- Do not build an attachment action. The follow-up task owns it.
- Do not make the skills read the configured statuses.
- Do not let the audit agent change a file, the ledger, or the branch.

**Unchanged:** Without `backlog.workflow`, the branch start, the start reactor and the board behave as today. A submit without a task link lands as today.

**Files** (`/repo/src` unless named):
- `extensions/backlog/server.ts`: read `backlog.workflow`; use it in the branch start, the start reactor and the `task` help text; register the gate `backlog.audit`; the status check.
- `extensions/backlog/audit.ts` (new): the uncommitted-file check, the durable record, start and wait for the audit, the JSON parse, the block message, the dirty-pass store, the note, the stop at the deadline.
- `extensions/backlog/agents/landing-audit.md` (new): the persona, `family: fast`, `tools: [read, bash]`.
- `extensions/backlog/refs.ts`: the board data with the workflow statuses, and the document ref of the dirty-pass findings.
- `extensions/backlog/web.tsx`: the Start branch button uses the statuses; the `LandingCardAdditions` provider.
- `extensions/backlog/actions.tsx`: the dialog text uses the statuses.
- `extensions/backlog/README.md`: `backlog.workflow`, the note about own copies of the skills, and the gate.
- `extensions/backlog/skills/ledger/SKILL.md`: step 6.
- `extensions/backlog/test/server.test.ts`: settings, status check, JSON parse, block message.
- `extensions/backlog/test/e2e/landing-audit.test.ts` (new): the gate end to end.
- `extensions/backlog/test/e2e/branch-task.test.ts`: custom statuses in the start, the reactor and the help text.
- `extensions/backlog/test/web/branch-start.test.ts`: the button and the dialog text with custom statuses.
- `extensions/backlog/test/web/landing-audit.test.ts` (new): the card addition.
- `/repo`: `data/agents/server/workspace/AGENTS.md` (`/workspace/AGENTS.md`): the step 3 line and the image exception.
- `/repo`: `src`, the landed submodule pointer.

**Related tasks:**
- ULT-34.8: changes the divergence text and the branch skills' scope rules. The audit reads the divergence.

### Decisions

All from the user in #62703. The number in brackets is the message.

1. Evidence: the auditor reads the commit messages from the target to the tip, the divergence and the override reason. Branches write their evidence in the commit messages. Decision 20 adds the task notes. [1061]
2. The gate starts a subagent from our own agent definition. The agent reads the task, the commit messages and the diff stat itself. The gate gives it the task ID, the ledger folder, the branch worktree, the target, the tip, the divergence, and the override reason when present. Rejected: one model call, because the task asks for an agent that reads. [1063, 1065]
3. The persona uses the `fast` family. [1067]
4. The persona has the tools `read` and `bash`. [1069]
5. A submit without a task link passes with no audit. [1071]
6. A submit from a refinement branch passes with no audit. [1073]
7. An implementation link goes on to the audit only when the task has the configured in-progress status. Another status, an archived task or a missing task blocks by code, and no agent runs. [1075]
8. `backlog.workflow` holds `refine`, `implement` and `inProgress`, with the defaults `To refine`, `To implement` and `In progress`. The branch start, the start reactor and the gate read them. [1075, 1077]
9. The audit compares the work with the task as written: the whole task, notes included. No code check of scope-change asks. [1079, 1081]
10. The audit blocks on an unmet criterion and on a changed file outside the Files list. A listed file that did not change is a non-blocking finding, because the Files list limits the scope and does not require a change. [1083]
11. A dirty pass (a pass with a non-blocking finding) adds the finding to the landing card through `LandingCardAdditions`, and leaves the same note in the branch with the audit conversation ID. A clean pass and a block add nothing more: the lander rows and the submit result show them. [1085, 1091, 1093]
12. One task, one branch. [1087]
13. No design record in `docs/` about agentic gates in this task. [1089, 1091]
14. Only the agent reads the override reason. The status check ignores it. [1097]
15. The persona ends with one fenced JSON block. A missing or invalid block, or no answer, is a technical error. [1099]
16. Ledger skill step 6 and the `/workspace/AGENTS.md` line: run the checks, write the evidence in the commit messages, and recommend a code review with `coding-review` when the change needs it. The gate validates the task. The manual audit is removed. [1101, 1103]
17. A status block names the task ID, its status and the required status. An audit block names each unmet criterion by number with its reason, each extra file, and the audit conversation ID. [1107]
18. When `signal` aborts for the gate deadline or a lander cancel, the gate stops the audit conversation. A host close keeps it, so decision 24 holds. [1111; the host-close case follows from the Pi Durable signal contract]
19. The `board` action returns the workflow statuses. The Start branch button and the dialog text use them. [1113]
20. A criterion that can only be proved after landing counts as unmet, so the first submit blocks. The branch explains it in an override reason. Evidence that is not a command result, such as a preview approval or a screenshot, goes in the task notes, with a screenshot as a Markdown image link. The evidence sources are the commit messages, the divergence, the override reason and the task notes. [1117, 1119]
21. The agent accepts a blocking finding when the override reason gives a clear cause that the task does not contradict. It names each accepted finding in its JSON. Every other finding still blocks. Rejected: a reason must cite a recorded user answer. [1121]
22. A pass with an accepted finding is a dirty pass: the card and the note show each accepted finding with its reason. [1123]
23. The audit runs in the branch worktree (`WorkspacesApi.get(conversationId).path`) and reads its files. If a file that the submit commits (`<target>..<tip>`) has uncommitted changes there, the gate blocks by code with the paths, and no agent runs. Other uncommitted files do not matter. [1125, 1127]
24. A durable Backlog record maps the submission ID to the audit conversation. A gate run that restarts waits for the same conversation, so one submission has at most one audit conversation. Rejected: durable gates in Workspaces, because it changes the ULT-34.6 contract. [1129, 1131]
25. Every card of a dirty-pass submission shows the finding, landed or failed. The key is the submitter ID and the source entry. [1133]
26. The two verdicts are Evidence (each acceptance criterion proved) and Scope (each changed file inside the Files list), checked separately. The Definition of Done items are not part of Evidence. [answered by ULT-34 decision 9 and ledger skill step 6]
27. Only the `task` setting help text uses the configured statuses. The skills keep the default names. The README states that a project with other statuses needs its own copy of the skills with its statuses. [1145]
28. Ledger skill step 6 states the rules of decision 20: non-command evidence in the task notes, a screenshot as a Markdown image link, and a post-landing criterion explained in an override reason after the first block. [1153]
29. A task note image lives in `backlog/assets/<task id>/` in the ledger, linked relatively. Backlog.md 1.57.4 defines no folder for images. [1156]
30. For now, a branch copies the image there and commits it by name in the ledger checkout. A follow-up task in `To refine` builds an attachment action for the `backlog` tool (create, delete, rename). [1163]
31. Only `/workspace/AGENTS.md` states the copy rule, as an exception to "Never edit a file under `backlog/` by hand". Step 6 says to link the image and to follow the project instructions for its place. [1167]
32. The follow-up task goes in milestone `m-0`, with no parent and no dependency. [1169]
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Approved by the user on 2026-12-08 in #62703 (message 1189).
Refinement reviews: two independent refinement-review runs in #62703. Their findings were answered by the user (messages 1117 to 1133, 1145, 1153) or by the code (decisions 18 and 26).
Rejected: two tasks (settings and gate first, the landing card and note second): the user chose one task and one branch (message 1087).
Rejected: three tasks (settings, gate, report): three branches and three approvals for one component (message 1087).
Rejected: the scope-change citation check in code from the original description: the user limited the audit to the task as written (messages 1079, 1081).

Implementation decisions by the user in #65098:
- The /repo AGENTS.md lines are made by this branch before landing (message 1240), and committed after review (user follow-up). The src pointer is committed in /repo after the landing.
- Keep `reloadOnSettings = true` in server.ts so the `task` help text follows `backlog.workflow` (message 1244).
- The parser needs a verdict for each criterion exactly once; the `accepted` list is validated only with an override reason, else ignored (message 1248).
- The Start branch button waits for the board's workflow statuses, also in the task details (message 1250).
- The ledger skill description changes to "record its evidence for the landing audit" (message 1255).
Review: reviewer #67637 APPROVED d0318cd0..1d9b6040 with P3 findings only; findings 3, 5 and 7 fixed, finding 4 (ARG_MAX for very large submits) and finding 6 (AuditRecords growth) not changed.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as `5312b62c` on `ulti-agent-main` in `/repo/src` (merge of `990a9d3` from #65098), four commits. The `/workspace/AGENTS.md` change is in `/repo` as `06e8e14`. Not pushed.

**What changed:** the Backlog extension registers the landing gate `backlog.audit`.
- `audit.ts`: the gate. A submit with no task link, or from a refinement branch, passes. For an implementation branch, code blocks a wrong task status, an archived or missing task, and a committed file with uncommitted changes. Otherwise it starts one `landing-audit` subagent on the `fast` family with `read` and `bash`.
- `agents/landing-audit.md`: the persona. Two separate verdicts, Evidence over the acceptance criteria and Scope over the Files list, answered as one JSON block. It states the override rule: a finding that the agent accepts with an override reason does not block.
- `server.ts`, `refs.ts`, `actions.tsx`, `web.tsx`: the `backlog.workflow` statuses (defaults keep today's names), the block message with each finding and the audit conversation ID, the findings on every card of a dirty pass, and a `lineage.note` in the branch for a dirty pass only.
- `README.md`, `skills/ledger/SKILL.md`: the gate, the settings, the note that other statuses need own copies of the skills, and step 6 without the manual audit.

**Evidence on the landed tree:**
- `vp check`: 1129 files formatted, no lint or type error in 991 files. `node scripts/deps.ts`: 68 extensions, 162 edges, no cycle. `node scripts/pi-upstream.ts`: 40 couplings, each present and marked.
- `pnpm test` scope for the extension: 62 passed in 4 files, `server.test.ts` with 36 and `branch-start.test.ts` with 19.
- e2e: `landing-audit.test.ts` and `branch-task.test.ts`, 11 passed. These need `ps`, which this container lacks, so the run used a scratch shim.
- Criteria 31 to 42: read in the landed files. Criterion 35 confirmed: step 6 of the ledger skill holds no manual audit. Criteria 38 and 39 confirmed in `/workspace/AGENTS.md`.
- Criterion 44: the diff holds the 13 files of the Files list and no other code path.
- Criteria 6, 7 and 11 are proved by running the registered gate through a test probe, because `workspace submit` already refuses a dirty worktree.

**Divergence:** the additions agreed with the user in #65098, all recorded in this task's notes: `reloadOnSettings = true` kept, the parser requiring each criterion exactly once, `accepted` valid only with an override reason, the Start branch button waiting for the board's statuses, and the ledger skill description changed with step 6.

**Open, not changed:** review findings P3/4 (ARG_MAX on very large submits) and P3/6 (AuditRecords growth).

**Pending:** the `src` pointer commit in `/repo`.
<!-- SECTION:FINAL_SUMMARY:END -->
