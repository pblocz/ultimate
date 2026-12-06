---
name: coding-execution
description: Procedure to implement, verify, and report a briefed coding or UI design task. Use as a branch worker or designer that received a brief. Do not use as the standing agent to decide how to handle a request (use branch-work), or for a read-only review (use coding-review).
---

# Execute and verify a task

## Implement

Read the brief, project instructions, and relevant code. Reuse the project's helpers and patterns. Take no decision that the brief does not settle. Report each such decision as a block, with its options and your pick. If an input is missing, report the block. Preserve unrelated work and stay within the allowed scope.

## Design

Identify who uses the UI, what they need to do, and what they must notice first. Use one focal point, a clear hierarchy, consistent spacing and type, and short copy. Use the existing design system. Check the relevant default, loading, empty, error, and success states. Check keyboard access, contrast, both supported themes, and narrow widths. Prevent layout shifts. Explain material trade-offs and get direction before an out-of-scope change.

For visual verification, use the coordinator's preview and read `verify-ui` when listed. Use the project's approved test route. Exercise actual flows, including streamed output or grouped entries if the task affects them. Test narrow layouts at a representative mobile width. If screenshots are available, use them to check the result. Report saved paths only when they point to requested artifacts. If preview access is missing, report what you could not verify.

## Verify and report

Run targeted checks as you work. Before you report success, run the verification gates in the task and project instructions. Use the project's test policy to decide what tests to keep. If a one-off check proves an edge case, record the command and result. Inspect the full diff and remove debug output. When a commit is authorized, make one focused commit with only task files and passing checks.

Report:

- **Status:** DONE, PARTIAL, or BLOCKED. Use DONE only with evidence for every criterion.
- **Summary:** What changed, design reasons if relevant, and what is blocked.
- **Acceptance:** Each criterion with evidence or the reason it is unmet.
- **Checks:** Actual commands and results. Name missing checks.
- **Commit:** Full ID and subject, or none.
- **Divergence and risks:** Departures from the brief and unresolved risks, or none.
