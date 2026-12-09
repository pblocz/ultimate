---
id: ULT-34.8
title: Make scope changes asks and review scope both ways in the branch skills
status: To refine
assignee: []
created_date: '2026-12-06T14:04:21Z'
updated_date: '2026-12-09T19:41:20Z'
labels:
  - workflow
milestone: m-0
dependencies:
  - ULT-34.2
  - ULT-50
parent_task_id: ULT-34
priority: high
type: docs
ordinal: 42000
complexity: 4
effort: 3
uncertainty: 4
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Part of the scoped task workflow (parent task, decision 7).

The user's words: "any scope creep should go to the user directly in the form of asks, as that blocks the progress and force the user to be involved and avoids the parent going rogue and acting on its own."

Outcome: the built-in branch skills make scope changes into asks, and the review checks scope in both directions.

Known scope:
- `branch-work` and `coding-execution`: a scope change stops the work and goes to the user as an ask. Neither the branch nor its parent decides it.
- `coding-review`: today it checks only "unmet criteria". It must also list each change that no criterion asks for.
- The divergence string on `workspace submit` lists the approved scope changes, or "None".

Refine this task before implementation.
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
## Triage 2026-12-09, checked at 7718cffd

Origin: #17425, "any scope creep should go to the user directly in the form of asks, as that blocks the progress and force the user to be involved and avoids the parent going rogue and acting on its own (this is also a risk)". Created in 354181c38. Siblings: ULT-34, ULT-34.1 to ULT-34.7.

Record: type docs; no criteria and no plan; no open points.

Estimate: complexity 4, effort 3, uncertainty 4; likely split.
- Four owner folders: the skill folders `branch-work`, `coding-execution` and `coding-review` (each one is its own folder), and `extensions/workspaces` for the divergence description in `server.ts`. The notes record no scope change.

Claims tested:
- "`coding-review`: today it checks only "unmet criteria". It must also list each change that no criterion asks for.": false. Evidence: `grep -n 'unmet\|did not approve' extensions/coding-workflow/skills/coding-review/SKILL.md` prints line 16 ("correctness, regressions, security, or unmet criteria") and line 20 ("List each decision in the diff that the task did not approve, with its path and line. Only the user can approve such a decision."), and `git blame -L 20` gives bcb39bb629, the ULT-50 commit.
- "a scope change stops the work and goes to the user as an ask" for `branch-work` and `coding-execution`: holds for `branch-work`. Evidence: `grep -n -i scope extensions/coding-workflow/skills/branch-work/SKILL.md` prints only lines 23, 39 and 56, and no line makes a scope change an ask to the user. The rule already lives in `extensions/backlog/skills/ledger/SKILL.md:33` ("If the work needs a scope change, stop and ask the user directly.").
- "The divergence string on `workspace submit` lists the approved scope changes, or "None".": holds as an absence. Evidence: `sed -n '254,258p' extensions/workspaces/server.ts` prints "How the delivered result differs from what was originally asked: new agreements, a different approach or library, changed scope. Say 'None' when it matches." It names changed scope and no list of approved scope changes.
- Title: the title claims less than the known scope, which also names the divergence string of `workspace submit`, a tool outside the branch skills.

Paths checked: `extensions/coding-workflow/skills/branch-work/SKILL.md`, `extensions/coding-workflow/skills/coding-execution/SKILL.md`, `extensions/coding-workflow/skills/coding-review/SKILL.md`, `extensions/workspaces/server.ts`, `extensions/backlog/agents/landing-audit.md`, `extensions/backlog/skills/ledger/SKILL.md`.

Context:
- Today: `coding-review` requires the reviewer to list each decision in the diff that the task did not approve (line 20). `branch-work` says only the user decides (line 21) and holds no scope-change rule. `coding-execution` line 14 asks for direction before an out-of-scope change in its UI section only. The divergence parameter is free text on `workspace submit` (`server.ts:257`), and the landing audit accepts an extra file when the task notes record an approved scope change that adds it (`landing-audit.md:39`).
- The installed copies of these four skill files are identical to the checkout (`diff -q /opt/ultimate/<path> <path>` prints nothing for each).
- ULT-43 (Done) leaves the scope rules of `coding-execution` and `coding-review` to this task: "Do not change scope handling in `coding-execution` or `coding-review`. ULT-34.8 owns it." ULT-50 (Done) leaves the divergence text: "Do not change the divergence text of `workspace submit`. ULT-34.8 lists it." ULT-34.7 (Done): "Do not change the divergence text. ULT-34.8 owns it."
- Decided: "If the work needs a scope change, stop and ask the user directly. Record the answer in the task before you resume." (the `ledger` skill, step 5, from commit 62a318d91; parent task ULT-34 decision 7).
- related: ULT-50, the same three skill files and the decision that only the user decides. ULT-34.7, the approved scope change that the landing audit reads. ULT-34.2, the ledger rule that this task brings to the branch skills.
- Milestone: m-0; it fits, because ULT-50 and ULT-34.7 sit in it with the same subject.

Questions for the user:
- Does the `coding-review` part stay in this task, when ULT-50 already added "List each decision in the diff that the task did not approve" to it, because only the user can say whether that rule is enough or the review needs its own over-scope list.
- Where does an approved scope change get recorded, when the landing audit already reads it from the task notes and the description puts it in the divergence string of `workspace submit`, because the two places would state the same thing.

Not checked: no repro ran, because the change is prose in skills and a tool description; a rewritten skill has no command that proves its behaviour. The effect on the landing audit of a changed divergence text was not tested.
<!-- SECTION:NOTES:END -->
