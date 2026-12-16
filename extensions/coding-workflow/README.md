# Coding workflow

The optional `coding-workflow` extension holds the coding rules that ordinary messages and child agents do not need.

It is enabled by default in the full application, but it is not in the core tier. Ordinary conversations, child agents,
messages, and schedules continue to work when this extension is absent.

## What it owns

- The coding rules a coding conversation reads: the `coding_workflow` section, and the `conduct.ts` principles and
  shared-checkout advice that the conversations around a branch keep ([Prompt and skills](#prompt-and-skills)).
- The bundled `worker`, `designer` and `reviewer` definitions in `agents/`. The `coordinator` definition and the
  `branch-work` skill belong to `lineage`.
- The `board.route` drain. It finishes old pending tasks without sending text.
- No web UI and no extension point. It has no extension dependency.

The branch start, the coordinator, the branch rows, In flight and the Earlier/Concluded lists and Branch mode belong
to `lineage` ([README](../lineage/README.md)). The sidebar column and its sections belong to `sidebar`
([README](../sidebar/README.md)). The lander, the lander row and the landing mark belong to `workspaces`
([README](../workspaces/README.md)). @ultimate's row and `messages.workflow` belong to `supercoordinator`
([README](../supercoordinator/README.md)). `watchdog` reads branch work from `lineage` only.

## Branches in the coding flow

A branch of a coding project asks for a checkout, lands through `workspaces` and reads the coding rules. The start, the
isolation and the settings are `lineage`'s ([Where a branch runs](../lineage/README.md#where-a-branch-runs) and
[Branch settings](../lineage/README.md#branch-settings)).

The landing concludes the branch and wakes its starter with the card. Without a landing, the branch uses
`conclude {text, wake: true}` to finish and wake the starter with the result. The watchdog can wake the starter when a
branch goes quiet. Final answers stay in the branch: use `agent_message` to ask the user for a decision and
`agent_message {re}` to answer one, and `agent_message {wake: false}` for a note of progress and for the report before
`workspace submit`. `messages` owns notes and `conversations` owns compaction; neither belongs to the coding flow.

## Prompt and skills

`conduct.ts` supplies coding principles and shared-checkout advice outside ordinary chat trees.
It follows the existing `chat` label through ownership and history parents; it adds no new conversation identity.
Owned children get the principles but not the top-level checkout advice, as before.
The existing `coding_workflow` section still follows the `branch` tool.

The standing agent and the coding roles use `coding-execution`, `coding-review` and `ui-preview-round` on demand.
They live under `skills/` here, with `branch-work`, which belongs to `lineage`. Disabling this extension removes its
three from later discovery. User and trusted project skills can override them by name.

Use [`branch-work`](../lineage/skills/branch-work/SKILL.md) for branches for any long or interactive task: briefs, assessment, delegation, and the report. Its code-only steps cover worktree submission and UI preview.
Use [`coding-execution`](skills/coding-execution/SKILL.md) for implementation, design, and verification.
Use [`coding-review`](skills/coding-review/SKILL.md) for review scope, evidence, and verdicts.
Use [`ui-preview-round`](skills/ui-preview-round/SKILL.md) for preview checks and approval.

Definition tests check the overlay order and retained role text. The branch-start process tests check the instructions
and configuration applied to a branch.

## Boundaries

No extension depends on `coding-workflow` at runtime. Other extensions use the points declared below them:

- `messages.workflow` in `extensions/messages/api.ts`, provided by `supercoordinator`.
- `subagents.workflow` in `extensions/subagents/api.ts`.

The stored `board.started` document stays in `messages/api.ts`, so old records keep their kind and fields.

The web app runs without this extension and the coding modules. `test/e2e/ordinary-web.test.ts` proves it in Chromium:
it serves the real web shell from a copy without `workspaces`, `lineage`, `coding-workflow` and `supercoordinator`.
