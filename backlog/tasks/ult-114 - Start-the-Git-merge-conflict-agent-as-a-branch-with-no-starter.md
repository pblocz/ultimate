---
id: ULT-114
title: Start the Git merge-conflict agent as a branch with no starter
status: To refine
assignee: []
created_date: '2026-12-13T17:37:24Z'
updated_date: '2026-12-13T18:57:45Z'
labels:
  - git
  - coding-workflow
milestone: m-1
dependencies: []
priority: medium
type: feature
ordinal: 140000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "Create a task for me to have the git extension merge conflict agents starting as proper branches. I think when they were created, they were created as side chats, as as just conversations with their own work tree, but now we have the capability of creating unparented branches. So we should use that."

What the code does now: `mergeRepo` in `extensions/project-git/sync.ts` starts the agent on a conflict with `subagents.createChild`, `owner: { kind: 'ownerless' }`, `label: 'chat'`, then `workspaces.create` for its worktree. That conversation is not a lineage branch: it has no `lineage.branch` document, no row in the project tree, no lander, and no landing mark. ULT-29 criterion 7 records this shape.

The capability the user names is ULT-64.2: `startBranch` in `extensions/coding-workflow/start.ts` starts a branch with no `starter`, written as a branch of the project's root, and it needs no standing coordinator.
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
Refinement in progress, #187003. The user said that the rejections recorded in ULT-29 ("a new start-branch API in `extensions/coding-workflow`", "a bare fork through `LineageApi.branch`") do not apply here: ULT-29 was written before a branch could start in any folder and without a parent (message 2065). The boundary where the Git extension reaches the branch start is therefore open, and refinement chose it without a question. Draft choice: `extensions/coding-workflow/api.ts` gains one branch-start service, and the action behind the Branch pill moves onto the same function, so the Git chip and the pill run one implementation. The alternative, `project-git` calling `LineageApi.branch` with the `branchFolder` and `configureCoordinator` helpers that coding-workflow already exports, writes the start order a second time and can drift from the pill.

Refinement in progress, #187003. Refinement review (subagent 188410) found five minor evidence gaps; all are fixed in the draft. (1) The criterion that the start makes a branch now runs the service over the extension harness, so it proves a real `lineage.branch` document and first input, not only a stand-in's arguments. (2) The refusal criterion drops "the lineage fork is not called": a fork that rolls back satisfies "no branch exists", so the check reads the branch state. (3) The dialog's failure line needs no criterion: `extensions/project-git/test/web/chip.test.ts` already proves that a rejected merge keeps the ask open with its reason. The new refusal criterion is the missing-service text. (4) The Branch pill's criterion gives the action the arguments the pill gives, with a starter and without one. (5) The one-branch-per-pair-of-tips criterion adds a retry after the request was recorded and a fresh sync for new tips.

Refinement in progress, #187003. The other review findings are settled. Answered by the code, so the draft changed: the Branch pill forks the conversation it names as `starter`, and only a call without one forks the project root (`extensions/coding-workflow/start.ts`), so the preserved-behavior criterion says both; a branch has no starter when @ultimate is not bound (`extensions/supercoordinator/server.ts`), so the Outcome says "when one is bound". No change, with the source: the refs check stays before the start, because `readRepo` and `tipsAt` against the offer cover the branch, the upstream and HEAD, and the created worktree takes its target and base from that checkout; the comparison of the created workspace goes, because the worktree is made inside the fork and cannot be undone. No change: a request record saved by the old shape cannot be reached, because a merge needs an in-memory offer that a restart drops, and a one-off migration gets no test. Settled without a user question, in the draft as choices: a checkout whose preparation fails after the fork is the normal branch state, where the branch keeps the error and its next tool call retries it (`extensions/workspaces/README.md`); and a project that opens in a subfolder of the tracked repository keeps working, because the start then gets the project root, which resolves to the same checkout, and `branchFolder` refuses a folder above the project root. Removed as too much: the single-function instruction, the document version and the `submitted` flag. Added to the Files list and to the documents criterion: `docs/architecture/conversations-and-branches.md`, because a second caller of the branch start changes a module boundary.

Refinement in progress, #187003. The user asked whether the server-side start already exists, so that the merge composes it and `coding-workflow` keeps no change. It exists: `LineageApi.branch` (`extensions/lineage/api.ts`) forks and schedules the prompt, and `extensions/coding-workflow/branch.ts` exports `branchFolder`, `coordinatorOf` and `configureCoordinator`, which `branchTool` and the `startBranch` action already compose. But composing them from `project-git` fails `pnpm check`: with a throwaway import of `@ultimate/ext/coding-workflow/branch.ts` in `extensions/project-git/`, `pnpm lint` reported `ultimate(api-only-imports): project-git imports coding-workflow/branch.ts at runtime; reach coding-workflow through its api.ts ...`. `host.invoke` is no way around it: it refuses user-only actions, and `startBranch` is one (`server/extensions.ts`). The throwaway file is deleted and the checkout is clean. So the draft returns to one service in `coding-workflow/api.ts`, with the action and the service on one start, which is the smallest change that passes the checks.

Refinement in progress, #187003. Second refinement review (subagent, same model) read the version that composed the exported helpers. Its findings, all resolved: (1) the branch-shape check now runs the extension harness with workspaces disabled, so it reads a real `lineage.branch` document, the title and the first input, instead of a stand-in's arguments. (2) The refusal check reads that no branch document exists after the call, not only the error. (3) The subfolder check reads the folder the start receives; one `cwd` flows to the fork and to the isolation inside the start, so the two cannot differ. (4) The retry check loses the in-process cache and keeps the record, so it proves the durable request record. (5) The import boundary blocks the helper composition, so the contract returns, with the lint output in the note above. (6) A record written before the change now carries no branch marker, so the merge starts a new branch instead of opening the old side chat. (7) The refs check stays before the start, and the created workspace is not compared, because the worktree is made inside the fork and cannot be undone; the pre-check covers the branch, the upstream and HEAD. (8) The start sends the first input itself, as the pill's start does, so the branch opens with it. (9) Lineage shortens a title past 60 characters for every branch; the merge keeps its title and accepts that rule. (10) The fork takes the coordinator's model and thinking; the Approach says so. Removed as too much: naming the refs helpers, and demanding the same helper names in both documents.

Refinement in progress, #187003. User decision, relayed from #189577 (message 2084): the draft with a new `coding-workflow.branch-start` service is not approved. The user's words: "Since this is something that is already being done, let's go with that for now and then we can revisit it later and refactor all of them." The pattern that is already being done is the Backlog's Start branch dialog: `extensions/backlog/actions.tsx` imports `StartBranchAction` from `@ultimate/ext/coding-workflow/ui.tsx` and calls it with `api.action` from browser code. The Git dialog is browser code too (`extensions/project-git/web.tsx`), so it uses the same action. The draft now: `project-git`'s `merge` becomes a check that returns the merge prompt, the title and the folder; the dialog's Start a branch calls `merge` and then `StartBranchAction` with the prompt, the folder, the title and `isolated: true`; `coding-workflow` only adds two optional arguments to the existing action, `isolated` (through `branchRequirement`) and `title` (through `LineageApi.branch`), with no new service and no new token. Accepted consequences that the draft states: the durable rule of one merge agent for each pair of Git tips goes, and only the dialog's guard against a second click stays; the check and the start are two calls, so a refs change between them is not caught. The refactor of all branch starts (the pill, the Backlog dialog, the `branch` tool and this one) is out of scope, and no task is filed for it without the user's approval.
<!-- SECTION:NOTES:END -->
