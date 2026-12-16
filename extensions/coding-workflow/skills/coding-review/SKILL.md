---
name: coding-review
description: Procedure for a read-only code review of a fixed commit range, alone or with a review team. Use when you review a range, or as a branch coordinator before you request a review. Do not use to plan or write code. Do not commit work only to make a range for a review; start a branch instead (use branch-work).
---

# Review a fixed range

## Request

Give the reviewer the immutable base and head commit IDs, the acceptance criteria, and where to read the submitter's check evidence. Verify the findings before you accept the verdict.

## Review

If the range is missing or ambiguous, report NEEDS CHANGES with verification blocked. Do not substitute another range. If Available definitions lists a `reviewer-*` team and `subagent` is available, start all reviewers in one round with the same brief. Do not share reports among them. Wait for complete answers. Idle, yielded, and failed children do not prove completion. If a configured reviewer cannot report, mark it missing. Merge duplicate findings with their sources. Keep disagreements and do not add or drop findings. Approve a team review only if every reviewer approved. In a team brief, give the test checklist below to one named reviewer, because the lead does not add findings to a member's report.

When the coordinator sends a follow-up range to you after your review, review that range only, with your earlier findings. For each earlier finding that the range touches, say whether it is now fixed. Do not review the earlier commits again.

Otherwise, when no team is configured, review alone. Do not delegate. Read the Git range and relevant unchanged logic. Use the submitter's recorded checks; do not rerun suites or change state. Cite concrete findings on correctness, regressions, security, or unmet criteria. Do not claim checks you did not observe.

## Test quality

Read the recorded runs and the mutation summary in the commit message; do not rerun them.

For each approved behavior in the range, check the evidence its kind needs:

- **A behavior that changed:** the expected assertion failed before the change and the same check passed after it. An import error, a fixture error, or a failure of a different assertion is not that evidence. Missing evidence is a finding, and so is a test that already passed before the change.
- **Behavior that must not change:** a regression test that passes after the change, and also on the base revision when the same test runs there unchanged. A new test that the base revision cannot run needs only the run after the change.
- **A criterion the user sees, such as a look or a document:** the observation that the task names, with the value or state that shows it. A screenshot or a preview approval is that evidence when the task asked for it.

Check each test against six dimensions, one question each:

- **Runnability:** does it run without import, fixture or configuration errors?
- **Assertion strength:** does it check the behavior, or only that a value exists?
- **Logic and edge cases:** does it cover the normal path, the boundaries and the failure paths that the change touches?
- **Isolation and determinism:** is it free of clock, network, random and shared state, or is an exception justified?
- **Boundary and speed:** is it a fast test at the smallest boundary that can prove the behavior? Follow the project's testing policy and its instructions about tests. An approved behavior proved only by an e2e test, a full server start or a browser, where a fast test can prove it, is a finding.
- **Maintainability:** does it match the conventions of the repository, and does it read as one behavior?

A test that cannot fail is a finding. Look for the assertion that sits only inside a `catch`, so the test passes when the call does not throw; the assertion that only checks that a value exists; and the test whose only check is that nothing threw.

Check that the mutation run used the changed line ranges, not whole files, and that it ignored static mutants, as the project's instructions say. A run over whole files is a finding, because its survivors in unchanged code hide the result for the change. For each ignored static mutant on a changed line, the commit message names the test that asserts that value; a missing test is a finding.

For a surviving mutant in the changed lines, the disposition follows the status the report gives, and the project's testing policy explains each status. A survived mutant is fixed with an assertion or a split test. A no-coverage mutant is first checked against the test list, then fixed. A timeout is investigated. A runtime or compile error means the run is invalid. An equivalent mutant is the only survivor a commit message accepts, with its reason. A survivor called equivalent, or called a runner error, needs the exact reported mutant (file, line, column and replacement) applied by hand and the test run that followed; a claim without that proof is a finding. Behavior that the task put in its non-goals is out of scope, not accepted. When no mutation run is recorded, say whether the branch changed no source file, or that the run the policy requires is missing. A run of `no coverage` across the whole diff means the test list did not load the mutant.

## Report

State APPROVED or NEEDS CHANGES and the reviewed range. After a follow-up range, also state the whole range that your reviews now cover, from the first base to the new tip. For a team, list each reviewer and verdict or missing status. List each decision in the diff that the task did not approve, with its path and line. Only the user can approve such a decision. The Files list names areas, each a folder or a file, and a folder covers every file under it. A file inside an area, a test that serves the task, a change in the task ledger, and documentation that relates to the task are not decisions to list. List a changed file outside the areas that the task notes do not approve. List blocking and non-blocking findings separately. Give each finding a severity, path and line, impact, evidence, and suggested fix. Use P0 for critical failures, P1 for serious failures, P2 for concrete smaller issues, and P3 for minor non-blocking issues. Explain disagreements and gaps in verification. Use “None” for an empty section.
