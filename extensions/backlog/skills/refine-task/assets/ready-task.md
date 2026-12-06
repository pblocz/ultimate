**Why:** <the user's reason, in their words, and what success looks like to them>

**Outcome:** <one sentence: what will be true when this lands>

**Size:** <one branch | split into <n> tasks>: <the files and the components, in plain words>

**Non-goals:**
- Do not <the change that a reader might expect, and that this task does not make>. <ULT-n owns it, when a sibling task does.>
- Do not <the result that would make this a failure even if the work succeeds>.

**Decisions:**
1. <the question>: <the closed answer>. [user]
2. <the question>: <the closed answer>. [call]

**Files:** <the repository or checkout, when it is not the one that holds the ledger>
- `<path>`: <what changes there>
- `<path>`: <what changes there>

**Boundary:** <only when the work touches more than one component; drop this part for one component>

```mermaid
flowchart LR
  a["<component>"] -- "<the change that crosses>" --> b["<component>"]
```

**Acceptance criteria:** one requirement each, with the check that proves it. These go in the acceptance criteria field, not in this block, one line each.

1. <what will be true>. Check: `<command, test or observation>`
2. <what will be true>. Check: `<command, test or observation>`
