---
id: ULT-111
title: >-
  Landing audit: an explicit decision that must agree with the decision in code,
  and a lenient parser
status: To refine
assignee: []
created_date: '2026-12-13T16:04:41Z'
updated_date: '2026-12-13T16:06:37Z'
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

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Decisions (user, before refinement):
1. When the agent's explicit decision and the decision in code disagree, the gate blocks.
2. An extra unmet row (a criterion number that the task does not list) blocks.
<!-- SECTION:NOTES:END -->
