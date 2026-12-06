---
name: coding-review
description: Procedure for a read-only code review of a fixed commit range, alone or with a review team. Use when you review a range, or as a branch coordinator before you request a review. Do not use to plan or write code. Do not commit work only to make a range for a review; start a branch instead (use branch-work).
---

# Review a fixed range

## Request

Give the reviewer the immutable base and head commit IDs, the acceptance criteria, and where to read the submitter's check evidence. Verify the findings before you accept the verdict.

## Review

If the range is missing or ambiguous, report NEEDS CHANGES with verification blocked. Do not substitute another range. If Available definitions lists a `reviewer-*` team and `subagent` is available, start all reviewers in one round with the same brief. Do not share reports among them. Wait for complete answers. Idle, yielded, and failed children do not prove completion. If a configured reviewer cannot report, mark it missing. Merge duplicate findings with their sources. Keep disagreements and do not add or drop findings. Approve a team review only if every reviewer approved.

Otherwise, when no team is configured, review alone. Do not delegate. Read the Git range and relevant unchanged logic. Use the submitter's recorded checks; do not rerun suites or change state. Cite concrete findings on correctness, regressions, security, or unmet criteria. Do not claim checks you did not observe.

## Report

State APPROVED or NEEDS CHANGES and the reviewed range. For a team, list each reviewer and verdict or missing status. List each decision in the diff that the task did not approve, with its path and line. Only the user can approve such a decision. List blocking and non-blocking findings separately. Give each finding a severity, path and line, impact, evidence, and suggested fix. Use P0 for critical failures, P1 for serious failures, P2 for concrete smaller issues, and P3 for minor non-blocking issues. Explain disagreements and gaps in verification. Use “None” for an empty section.
