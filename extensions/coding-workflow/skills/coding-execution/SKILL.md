---
name: coding-execution
description: Procedure to implement, verify, and report a briefed coding or UI design task. Use as a branch worker or designer that received a brief. Do not use as the standing agent to decide how to handle a request (use branch-work), or for a read-only review (use coding-review).
---

# Execute and verify a task

## Implement

Read the brief, project instructions, and relevant code. Reuse the project's helpers and patterns. Take no decision that the brief does not settle. Report each such decision as a block, with its options and your pick. If an input is missing, report the block. Preserve unrelated work and stay within the allowed scope.

## Prove the test

Each change needs the evidence for its own kind:

- **A behavior that changes:** write one test for it before the code, run it, and keep the failure. Then implement until that test and the module's other tests pass, and keep the passing run.
- **Behavior that must not change:** keep or add a regression test that passes after the change. If the same test runs unchanged on the base revision, also record its passing run there. A new test that the base revision cannot run needs only the run after the change.
- **A criterion the user sees, such as a look or a written document:** record the observation that the task names, with the value or the state that shows it.

Write each test as a fast test at the smallest boundary that can prove the behavior. Follow the project's testing policy and its instructions about tests: they name the boundaries, the suites, and the suites that the project's landing checks run. If the task names an e2e test as the check for a criterion, also write the fast test of the same logic, and record it in the task as drift. Write an e2e test only when no fast test can prove the behavior, and say why.

Write the test before the code. A test written after the code takes on the assumptions of that code: in Konstantinou, Tambon and Papadakis, tests generated after faulty code detected 14 percent of the faults in their study, against 25 percent for tests generated independently.

Accept a test only if it fails when the behavior is missing. Reject three shapes: an assertion only inside a `catch`, where the test passes when the call does not throw; an assertion that only checks that a value exists; and a test whose only check is that nothing threw. Where a call must throw, assert it with the runner's throw assertion, or fail when the call succeeds. A test that an earlier commit already passed is not evidence for this change.

A change that alters no observable behavior needs no failing test first. A change to configuration, dependencies or documentation that alters observable behavior does need one, because the behavior decides, not the file type.

## Mutate the change

After the tests pass, run the project's mutation check on the lines that the branch's own diff changes, not on whole files, with incremental mode on. The project instructions or testing policy name the command, its options and the command that prints the changed line ranges. Name the tests as well as the sources:

- Pass the changed line ranges of the source files, as `file:start-end`. Leave out test files. A run over whole files tests unchanged code, and its survivors hide the result for the change.
- Pass the tests that cover those lines, or a runner configuration that includes only those tests. A run with no test list executes the whole suite for each mutant.
- A test that reaches the code without importing it, through a fixture or a test harness, still counts as a covering test. Check that the setup does not drop it with an import filter.
- Ignore static mutants, with the configuration setting or the runner flag that the project names. A static mutant changes code that runs only when the module loads, such as a module-level constant or a function definition. The test runner does not load the module again for each mutant, so a static mutant survives with no covering test even when it breaks the code. With the ignore on, the report shows it as `Ignored`.

Incremental mode reuses a recorded result, and it does not see a change to a dependency, an environment variable, a snapshot, or a file outside the mutated files and their tests. When one of those changed, run again with no recorded result, and say why.

Do not delete the report folder or the incremental file. Without the file, the next run tests every mutant again, also the mutants whose code and tests did not change. When a recorded result must not be used, run again with no recorded result, for the reason above.

The mutation check runs only the tests that the project's command runs, normally the fast suite. A changed source file that only a slower test reaches shows `no coverage`: write its fast test. Do not skip the mutation check for this reason.

The budget is five minutes for the whole run, not for one mutant. Changed-line ranges keep a normal change far below it. If a large new file passes the budget, run one file at a time; incremental mode keeps the finished results. When a repair changes the code, or the assertion of an approved behavior, run the affected targets again: the evidence is the last run. A target with no result when the budget ends is unfinished, and the report says so.

Triage the survivors on changed lines only, by the status the report gives, and state the disposition of each. The project's testing policy explains each status:

- **Killed:** the behavior is protected.
- **Survived:** a test ran the line without checking it. Add one assertion, split the test, or delete a duplicate test. This is fixed, not explained.
- **No coverage:** no test ran the line. First check that the test list loaded the mutant, then add the cheapest focused test, or move a check from a server test into a pure test.
- **Timeout:** counted as detected, and separate from a killed mutant. Investigate it, and record whether the mutant, the test or the environment caused it.
- **Runtime error, compile error:** not in the score. Fix the run and run it again.
- **Ignored:** excluded by the configuration. Say which rule excluded it. For a static mutant on a changed line, name the test that asserts the value of that constant or definition.

An equivalent mutant, one that nothing can observe, is the only survivor that a commit message accepts, and it states the reason. Behavior that the task put in its non-goals is reported as out of scope, not accepted as a survivor.

Before you call a survivor equivalent, or say that the runner reported it wrongly, apply that exact mutant by hand and run its tests. Take the file, the line, the column and the replacement from the report: one line often holds several mutants, and an edit that changes more than the reported mutant proves nothing about it. Record the mutant and the test run in the commit message.

When the project has no mutation command, record `Mutation: not run, no repository command`.

## Design

Identify who uses the UI, what they need to do, and what they must notice first. Use one focal point, a clear hierarchy, consistent spacing and type, and short copy. Use the existing design system. Check the relevant default, loading, empty, error, and success states. Check keyboard access, contrast, both supported themes, and narrow widths. Prevent layout shifts. Explain material trade-offs and get direction before an out-of-scope change.

For visual verification, use the coordinator's preview and read `verify-ui` when listed. Use the project's approved test route. Exercise actual flows, including streamed output or grouped entries if the task affects them. Test narrow layouts at a representative mobile width. If screenshots are available, use them to check the result. Report saved paths only when they point to requested artifacts. If preview access is missing, report what you could not verify.

## Verify and report

Run targeted checks as you work: the check and the tests for the paths you changed, with the command the project instructions name. Do not run the whole repository or the whole suite when the project has landing checks that run them at the submit. Before you report success, run the verification gates in the task and project instructions. A project with no configured landing checks needs the gates that its instructions name. Use the project's test policy to decide what tests to keep. If a one-off check proves an edge case, record the command and result. Inspect the full diff and remove debug output. When a commit is authorized, make one focused commit with only task files and passing checks.

### Keep the task record current

If the branch has a Backlog task, record the work in that task as it happens. Do not wait until submission.

- **Acceptance criteria:** For each criterion, record the exact test file and case, what the test asserts, the revision, and the result. For a check that is not a test, record what you observed and link to the evidence. If a criterion requires a check on both revisions, record both results. State why any criterion remains unmet.
- **Drift from the approved plan:** Record each difference from the original plan, including files outside the areas of the Files list, planned work left out, and changes to the approach, behavior, or checks. State what changed and why. A folder entry in the Files list covers every file under it. A test that serves the task, a change in the task ledger, and documentation that relates to the task need no entry and no approval. If the change needs approval, ask the user and record the decision before you continue.
- **Audit reply:** After each landing audit, reply in the branch conversation. Record how you resolved each finding in the task. If a finding remains open, say why. Do not retry until you resolve each blocking finding or record the user's approval of an exception.

### Review before submit

The branch coordinator does this step. A worker does not start a review.

If the branch changes source, get one code review before each submit:

1. Start one `reviewer` with the fixed `<base>..<tip>` range of the branch and the task's acceptance criteria. Read `coding-review` first.
2. Check each finding yourself. Fix it, keep the code with a reason, or ask the user with `ask_user` when only the user can decide.
3. If you commit after the review, send the new range `<reviewed tip>..<new tip>` to the same reviewer with `subagent` `message`. Do not start a new reviewer. The review must cover the tip that you submit.
4. Append the Review section to the task notes with `backlog` `edit` and `notes`, after each review round.

Write the Review section in this shape:

```text
Review, #<reviewer conversation>, range <base>..<tip>: APPROVED | NEEDS CHANGES
- [P0|P1|P2|P3] <title>, <path:line>: fixed in <commit> | no change: <reason> | user decision: <the decision>
Decisions: <each decision the user made about a finding>, or none
```

A follow-up round starts with `Review follow-up, #<same reviewer>, range <reviewed tip>..<new tip>:` and gives the result for the new findings and for each earlier finding that the fix touched.

If the branch changes no source file, append one line instead: `Review: not run, the branch changes no source file.`

Before each submit, compare the final diff with the approved plan. Check that the task records all drift and has a result for every criterion. Check that the last Review section covers the tip that you submit, and that each P0 to P2 finding has a result. Update missing or stale entries. Do not repeat entries that are still correct.

Record the evidence in the commit message:

- **The failing run:** the command, the test case, and the revision or tree state it ran on.
- **The passing run:** the same, after the change.
- **The mutation run:** the command, the changed line ranges, the tests, the statuses with their triage, the covering test of each ignored static mutant on a changed line, or its not-run status. A branch that changes no source file skips this run and says so.

A branch with no failing run has no evidence that its test checks the change.

Report:

- **Status:** DONE, PARTIAL, or BLOCKED. Use DONE only with evidence for every criterion.
- **Summary:** What changed, design reasons if relevant, and what is blocked.
- **Acceptance:** Each criterion with evidence or the reason it is unmet.
- **Checks:** Actual commands and results. Name missing checks.
- **Commit:** Full ID and subject, or none.
- **Divergence and risks:** Departures from the brief and unresolved risks, or none.
