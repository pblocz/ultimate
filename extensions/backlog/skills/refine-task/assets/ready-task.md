<Keep the task short: the user reads Problem, Approach and Scope in two minutes. Add a line only if the user would notice when the implementer chose otherwise. A small change keeps Problem, Outcome, Scope and the criteria, and drops the other parts. Put each visual that backs the explanation next to the part that it explains. Do not copy this line.>

### Problem

<what fails today, and who it affects>

**Why:** <the user's reason, in their words, and what success looks like to them>

### Outcome

<one sentence: what will be true when this lands>

### Approach

<a short account of how the selected solution reaches the Outcome. Name the existing code or behavior to reuse.>

### Scope

**Size:** <small change | one branch>

**Follow-up tasks:** <only when the user agreed to one>
- <title>: <what it does, and why it is not in this task>

**Non-goals:**
- Do not <a change that a reader might expect, and that this task does not make>. <ULT-n owns it, when another task does.>

**Files:** <the repository, when it is not the one that holds the ledger. Name areas: the narrowest folder that holds the work, or a file. Do not list tests, fixtures, screenshots or files in the task ledger.>
- `<folder or file>`: <what changes there>

**Related tasks:** <only when a task matters without an order requirement>
- ULT-<n> <title>: <why it matters to this work>

### Decisions

1. <the question>: <the answer the user gave>. <Rejected: <the approach>, because <the trade-off>; only when it explains the choice.> [user]

### Choices I made

- <a choice made without a question>: <the reason>.

### Acceptance criteria

One requirement each, about behavior, with the check that proves it. Each check is one fast test that fails without the behavior, a fast regression test that passes after the change (and before it, when the same test runs on the base revision), or the observation of the value that the user sees. This section goes in the acceptance criteria field, not in the plan.

1. <what will be true>. Check: <the one fast test that fails without this behavior, or the observation and the value that shows it>

If the task changes source, add this last criterion, word for word:

n. The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
