---
id: ULT-111
title: >-
  Landing audit: an explicit decision that must agree with the decision in code,
  and a lenient parser
status: Done
assignee: []
created_date: '2026-12-13T16:04:41Z'
updated_date: '2026-12-13T16:22:44Z'
labels: []
dependencies: []
ordinal: 137000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
User's words: "I would do both, an explicit decision and the decision in code, and they need to agree, with the lenient parser." And on the parser: "make it so the parser json is 'at least' so it needs to include the right fields for the criterias, but any extra fields are allowed for context."

Problem, from the ULT-108 audits (#24920, #25627, #26149, #26416, #26871, #27061):
- The `landing-audit` overlay in `~/.ultimate/agents/landing-audit.md` adds the review criterion to every task that changes source. `parseAudit` in `src/extensions/backlog/audit.ts` accepts only the criterion numbers that the task lists. ULT-108 had 9 criteria and no review criterion.
- Three audits (#24920, #25627, #26871) scored the review criterion as criterion 10. The parser rejected each answer (`evidence[9].criterion must be one of 1, ..., 9`), and the ledger got "technical error, no verdict". A parse error fails the gate before the override applies.
- Three audits (#26149, #26416, #27061) left the review criterion out. #27061 passed, and ULT-108 landed with no code review. Its summary says "no recorded review covers the tip".
- The agent gives no decision. `decide` and `auditRecordText` compute `passed`, `passed with findings` or `blocked` from the rows only. A finding that fits no accepted row cannot block.

Direction from the user:
- The agent's JSON carries an explicit decision.
- The gate still computes the decision from the rows.
- The two decisions must agree.
- The parser is lenient: it requires one row for each criterion of the task, and it keeps extra fields and extra rows for context.

Open for refinement: what the gate does when the two decisions disagree, and whether an extra unmet row blocks.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 An answer with an evidence row for a criterion that the task does not list parses, and keeps that row. Check: a fast test parses rows 1, 2 and 10 for task criteria 1 and 2; before the change it throws `must be one of 1, 2`.
- [x] #2 An answer that misses a task criterion, repeats a criterion, or gives a row without a positive integer number, a boolean `met` or a nonblank reason is still a technical error. Check: the existing parser test and new cases for a row numbered 0 and a row without a reason.
- [x] #3 Unknown fields at the top level and inside a row do not change the parse. Check: a fast test adds such fields and gets the same verdict.
- [x] #4 The `decision` field is required and is `pass` or `block`. Check: a fast test gets a parse error for a missing decision and for `"passed"`.
- [x] #5 An extra unmet row blocks and the block message names it as `Criterion 10 (not in the task)`; with an override reason and an `accepted` entry for it, it passes as an accepted finding. Check: fast tests of `decide` and `blockMessage`.
- [x] #6 When the agent's decision and the decision in code disagree, the gate blocks with a `Decision` finding that names both, in both directions, and an override cannot accept it. Check: fast tests of `decide` with `pass` over a blocking finding, `block` over no finding, and an override reason.
- [x] #7 The ledger record lists each extra row after the task criteria and the `Decision` line when the decisions disagree, and the kept closing verdict holds only the task's criteria. Check: a gate test in `audit.test.ts` reads the comment lines and the kept verdict.
- [x] #8 The `landing-audit` instructions require `decision` with its rule and tell the agent to number an added criterion after the task's last one; the backlog README describes the decision, the extra rows and the disagreement. Check: the definition test asserts the new text; inspect the README section The landing audit.
- [x] #9 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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
Current code: `parseAudit` in `audit.ts` rejects an evidence row whose criterion the task does not list, so the whole answer becomes "technical error, no verdict". The agent's JSON has no decision; `decide` and `auditRecordText` compute it from the rows only.

Change:
1. `parseAudit` keeps an evidence row for any positive integer criterion. It still requires exactly one row for each task criterion, a boolean `met` and a nonblank `reason` on every row, and no duplicate number. Unknown fields stay ignored. `accepted` may name an unmet extra row.
2. The JSON gets a required `decision`: `"pass"` or `"block"`. A missing or other value is a technical error, as a missing field is today.
3. `decide` treats an extra unmet row as a finding, like an unmet task criterion: it blocks unless the override accepted it. Its subject is `Criterion <n> (not in the task)`.
4. `decide` computes the decision in code (block when a finding blocks). When the agent's decision differs, it adds the blocking finding `Decision` that names both. An override cannot accept it.
5. `auditRecordText` lists the extra rows after the task criteria, and the `Decision` line when the two disagree. The closing verdict (`ClosingAudit`) keeps only the task's criteria.
6. The `landing-audit` agent: the Answer section adds `decision` and its rule, and says that a criterion its instructions add (such as the review criterion) takes the next number after the task's last criterion.
7. The backlog README describes the decision, the extra rows and the disagreement.

Unchanged: the gate's code checks before the audit, the override flow for task criteria and files, the record header and its words, the closing of a task, the user overlay files outside `src/`.

Files:
- `extensions/backlog/audit.ts`
- `extensions/backlog/agents/landing-audit.md`
- `extensions/backlog/README.md`
- `extensions/backlog/test/server.test.ts`
- `extensions/backlog/test/audit.test.ts`
- `extensions/backlog/test/e2e/landing-audit.test.ts` (its stub answer needs the decision)

Checks: `pnpm test` on the three test files, `pnpm exec vp check` on the changed files.

Landing: the user asked for a manual landing (fast-forward into `ulti-agent-main`), because the broken gate blocks other landings. Extensions reload live; no restart.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Decisions (user, before refinement):
1. When the agent's explicit decision and the decision in code disagree, the gate blocks.
2. An extra unmet row (a criterion number that the task does not list) blocks.

Refinement: done by the standing agent at the user's request ("add the details for the refinement yourself, and move it to ready and implement yourself in a worktree"). Choices made in refinement: the decision values are `pass` and `block`; an override can accept an extra unmet row (as it accepts an unmet task criterion) but cannot accept a disagreement, because the override reason is about findings and a disagreement is an error in the answer. No independent refinement review: one module, and the behaviour is settled in this conversation.

Review, #28233, range 38fb316ff..7e2ff8515: NEEDS CHANGES
- P2 audit.ts record matched findings by display text (a file named `Decision`; an accepted file named like an added criterion): fixed in 9cb62caba.
- P2 landing-audit.md decision rule did not say `accepted` needs an override reason: fixed in 9cb62caba.
- P2 evidence: base failures for each behaviour and the mutation run missing: fixed in 9cb62caba and 3ae63ce88.
- P3 several added criteria got the same number: fixed in 9cb62caba.

Review follow-up, #28233, range 7e2ff8515..9cb62caba: NEEDS CHANGES
- P2 the base run did not prove the `decide` assertion for an added row (the base parser throws first): fixed in 3ae63ce88.

Review follow-up, #28233, range 9cb62caba..3ae63ce88: APPROVED. No open findings.

Landing: by hand, at the user's request, as a fast-forward of `ulti-agent-main` to 3ae63ce88 (plus the ledger commits on `ulti-agent-main` since the branch point, by rebase), because the broken audit gate blocks landings.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed by hand at the user's request: `ulti-agent-main` fast-forwarded to 9ce15e7b9 (3 commits: 7b7df283b, bb31863ac, 9ce15e7b9) and pushed to origin; the host reloaded `extensions/backlog` without errors. No landing audit ran, because the gate under repair is the audit itself.

The landing audit's JSON now carries the agent's `decision` (`pass` or `block`). The gate computes its own decision from the findings, and a disagreement blocks as a `Decision` finding that no override can accept. The parser requires one row for each task criterion and keeps a row for any other positive criterion number; an unmet such row blocks as `Criterion <n> (not in the task)` and an override can accept it. Unknown fields are ignored. The ledger record lists added rows and the disagreement, and matches lines by finding kind. The closing verdict keeps only the task's criteria. The agent instructions and the backlog README describe the decision, the no-override rule for `accepted`, and the numbering of added criteria.

Evidence: new fast tests in server.test.ts and audit.test.ts fail on the base audit.ts and pass on the tip; `pnpm test --run` 250 files, 1693 tests; the landing-audit e2e file, 12 tests; `pnpm exec vp check` pass; mutation on the changed lines 77 killed, 1 equivalent survivor, 2 ignored static mutants with named assertions. Review #28233 approved after two follow-up rounds.

Limit: the overlay in `~/.ultimate/agents/landing-audit.md` is unchanged; the base instructions now tell the agent how to number the review criterion it adds.
<!-- SECTION:FINAL_SUMMARY:END -->
