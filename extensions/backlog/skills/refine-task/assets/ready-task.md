<Optional detail: add a detail only if it changes what the implementer builds, may do, or must prove. For example: a concrete case or source under Problem, a specific limit under Scope, and the proof needed under Acceptance criteria. Omit an optional detail that does not apply, and do not copy this line.>

### Problem

<what fails today, and who it affects>

**Why:** <the user's reason, in their words, and what success looks like to them>

### Outcome

<one sentence: what will be true when this lands>

### Approach

<a short account of how the selected solution achieves the Outcome. Name the existing code or pattern to reuse when the choice affects the work.>

### Scope

**Size:** <one branch | split into <n> tasks>: <the files and the components, in plain words>

**Non-goals:**
- Do not <the change that a reader might expect, and that this task does not make>. <ULT-n owns it, when a sibling task does.>
- Do not <the result that would make this a failure even if the work succeeds>.

**Unchanged:** <only when it matters: the existing behavior that must stay the same>

**Files:** <the repository or checkout, when it is not the one that holds the ledger>
- `<path>`: <what changes there>
- `<path>`: <what changes there>

**Related tasks:** <only when a task matters to this work without an order requirement; drop this part when no such task matters>
- ULT-<n>: <why it matters to this work>

**Boundary:** <only when the work touches more than one component; drop this part for one component>

```mermaid
flowchart LR
  a["<component>"] -- "<the change that crosses>" --> b["<component>"]
```

### Decisions

1. <the question>: <the closed answer>. <Rejected: <the approach>, because <the key trade-off>; only when it explains the choice.> [user]

### Acceptance criteria

One requirement each, in plain language, with a repeatable check that proves it. This section goes in the acceptance criteria field, not in the plan, one criterion per line.

1. <what will be true>. Check: `<command, test or observation>`
2. <what will be true>. Check: `<command, test or observation>`
