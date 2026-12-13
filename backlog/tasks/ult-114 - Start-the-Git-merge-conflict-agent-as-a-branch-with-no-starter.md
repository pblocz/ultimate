---
id: ULT-114
title: Start the Git merge-conflict agent as a branch with no starter
status: Done
assignee: []
created_date: '2026-12-13T17:37:24Z'
updated_date: '2026-12-13T22:02:19Z'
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

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 `startBranch` takes `isolated: true` and refuses when no worktree can be made: it rejects with `Worktree isolation is not available` and creates no conversation. Check: one fast test in `extensions/coding-workflow/test/` with no isolation provider: the call rejects with that text, and no new conversation exists.
- [x] #2 `startBranch` starts a branch of the project's root, with the given title and with the conversation that the `coding-workflow.branch-starter` point names as its starter. Check: one fast test in `extensions/coding-workflow/test/` over the extension harness: the new conversation holds a `lineage.branch` document that names the project root, its title is the given one, and its starter record names that conversation.
- [x] #3 A `startBranch` call without the new arguments behaves as today: it forks the named conversation or the project root, sends its text as the first input and returns the new id. Check: one fast test in `extensions/coding-workflow/test/` that runs the action with a starter and without one, written before the change and unchanged by it.
- [x] #4 `merge` checks the offered tips and returns the merge prompt, the title and the folder, and creates no conversation. Check: one fast test in `extensions/project-git/test/sync.test.ts` with a host that provides neither subagents nor workspaces: the values match the offer, the prompt holds the Git details, and no conversation is created.
- [x] #5 `merge` refuses a changed branch name, upstream or tips with `The Git refs changed. Run Sync again.` Check: one fast test in `extensions/project-git/test/sync.test.ts` with a changed name and unchanged tips, and with changed tips and unchanged names.
- [x] #6 The dialog's Start a branch sends the start only after the check resolves, with the merge prompt, the title, the folder and `isolated: true`, and no `starter`, and opens the branch it returns. Check: one fast web test in `extensions/project-git/test/web/chip.test.ts`: the check is held pending, no start is sent until it resolves, the start carries those values, and the returned id opens.
- [x] #7 A refusal from the check or from the start keeps the ask open with its reason and switches no conversation. Check: one fast web test with each refusal.
- [x] #8 A second click on Start a branch while a call is pending sends nothing. Check: one fast web test that clicks the dialog's own button twice while the first call is pending.
- [x] #9 The folder keeps the merge on the offered repository: the project root when it and the tracked folder share one Git directory, else the tracked folder. Check: one fast test in `extensions/project-git/test/sync.test.ts` with the same Git directory in both, and with different ones.
- [x] #10 The documents state the new start path. Check: read `extensions/project-git/README.md` section "Sync and merge" and `extensions/coding-workflow/README.md`; the first says the dialog starts a branch through the coding workflow's start with a worktree, the second lists `title` and `isolated`.
- [x] #11 The change passed a recorded code review. Check: the Review section in the task notes covers the tip to submit, and each P0 to P2 finding is fixed or has the user's decision.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
### Problem

A pull that does not fast-forward opens the Git dialog. **Start a branch** creates the merge conversation with `subagents.createChild`, then gives it a worktree with `workspaces.create`. The result is an ordinary chat: no `lineage.branch` document, no row in the project tree, no lander. It sits in the sidebar's Conversations list, and the dialog promises a branch that it does not start.

**Why:** "have the git extension merge conflict agents starting as proper branches ... now we have the capability of creating unparented branches. So we should use that." Success: the merge conversation is a branch of the project, like the ones the Branch pill starts.

### Outcome

**Start a branch** on a failed pull starts a branch of the project's root in place of the side chat it makes today. The branch works in a worktree of the tracked repository, and it takes the standing @ultimate conversation as its starter when one is bound.

### Approach

The Git dialog starts the branch from the browser through the same user-only `startBranch` action that the Backlog's Start branch dialog calls. `extensions/backlog/actions.tsx` imports `StartBranchAction` from `@ultimate/ext/coding-workflow/ui.tsx` and calls it with `api.action`; `extensions/project-git/web.tsx` does the same.

`merge` becomes a check. It keeps the offer's refs check and returns what the browser needs: the merge prompt, the title `<repository name> · merge <upstream>`, and the folder to start in. The dialog's Start a branch then calls `StartBranchAction` with the prompt, the folder, the title and `isolated: true`, and opens the branch it returns.

`startBranch` gains two optional arguments: `isolated` makes the start require a worktree, so it never falls back to the shared folder, and `title` names the branch. A call that gives neither behaves as today, so the Branch pill and the Backlog dialog do not change.

The folder is the tracked repository's folder, or the project root when the project root and the tracked folder share one Git directory. The project root is inside the tracked folder in a nested repository, such as this project's `/repo/src` inside `/repo`, and passing it then would isolate the wrong repository.

```mermaid
flowchart LR
  chip["Git chip: Start a branch"] --> check["project-git: merge check"]
  check -- "prompt, title, folder" --> page["project-git web: dialog"]
  page -- "startBranch, isolated: true" --> start["coding-workflow: startBranch action"]
  backlog["Backlog dialog"] --> start
  start --> fork["lineage: fork the project root"]
  start --> checkout["workspaces: worktree of the repository"]
```

Two consequences the user accepted: the durable rule of one merge branch for each pair of Git tips goes, and only the dialog's guard against a second click stays; the check and the start are two calls, so a refs change between them is not caught.

The worktree creation itself is the existing `branch-start` isolation path, which `extensions/workspaces/test/` proves. No fast test can prove it here without spawning Git, so the criteria prove that the dialog asks for a worktree and that the start refuses without one.

### Scope

**Size:** one branch, `extensions/coding-workflow` and `extensions/project-git`.

**Non-goals:**
- Do not refactor the other branch starts (the Branch pill, the Backlog dialog, the `branch` tool). That is a later task.
- Do not change how the Branch pill or the Backlog dialog start a branch.
- Do not change the dialog's text, the Sync button, the tracked repositories or the push rule.
- Do not change what the merge agent does in Git: fetch and merge the upstream, never rebase, resolve only the safe conflicts, ask the user about the rest, run the checks, land with `workspace submit`.
- Do not start a merge in the shared folder when the worktree cannot be made.
- Do not keep a durable record of started merges.

**Files:**
- `extensions/coding-workflow/refs.ts`: the two new arguments and their text.
- `extensions/coding-workflow/start.ts`: pass them on.
- `extensions/coding-workflow/test/`: the fast tests.
- `extensions/coding-workflow/README.md`: the arguments.
- `extensions/project-git/sync.ts`: the merge check.
- `extensions/project-git/refs.ts`: the merge action's result.
- `extensions/project-git/server.ts`: the merge action and its documents.
- `extensions/project-git/web.tsx`: the dialog's two calls.
- `extensions/project-git/test/sync.test.ts` and `extensions/project-git/test/web/chip.test.ts`: the tests.
- `extensions/project-git/README.md`: the "Sync and merge" section.

**Related tasks:**
- ULT-65 Record who started a branch, such as the user from the Branch pill or the Board: it later records starts that are not from the pill, which includes this one. No order between the two.

### Decisions

1. The merge conversation becomes a branch in place of a side chat. [user]
2. The Git dialog starts it through the existing user-only `startBranch` action from browser code, as the Backlog dialog does, not through a new service. [user]
3. The other branch starts are refactored later, in a task of their own; this one leaves them as they are. [user]
4. One merge branch for each pair of Git tips is dropped; only the dialog's guard against a second click stays. [user]
5. The check and the start are two calls, so a refs change between them is not caught. [user]

### Choices I made

- `merge` returns the prompt, the title and the folder rather than the Git facts, so the prompt is built once, on the server.
- `isolated` and `title` are optional, so the Branch pill and the Backlog dialog keep their calls and their behavior.
- The folder rule stays on the server, in `merge`, because it needs the project root and its Git directory.
- The new dependency is one browser import from `project-git` to `coding-workflow/ui.tsx`, the same import the Backlog has; `project-git` no longer needs `subagents` for the merge.
- A tracked folder that is a linked worktree of a listed repository is refused, because the start accepts only a folder inside the project or a listed folder. It works today, and this task does not keep that case.
- The architecture page is not changed: the start boundary and the pattern its callers use stay as they are.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #187003. The user said that the rejections recorded in ULT-29 ("a new start-branch API in `extensions/coding-workflow`", "a bare fork through `LineageApi.branch`") do not apply here: ULT-29 was written before a branch could start in any folder and without a parent (message 2065). The boundary where the Git extension reaches the branch start is therefore open, and refinement chose it without a question. Draft choice: `extensions/coding-workflow/api.ts` gains one branch-start service, and the action behind the Branch pill moves onto the same function, so the Git chip and the pill run one implementation. The alternative, `project-git` calling `LineageApi.branch` with the `branchFolder` and `configureCoordinator` helpers that coding-workflow already exports, writes the start order a second time and can drift from the pill.

Refinement in progress, #187003. Refinement review (subagent 188410) found five minor evidence gaps; all are fixed in the draft. (1) The criterion that the start makes a branch now runs the service over the extension harness, so it proves a real `lineage.branch` document and first input, not only a stand-in's arguments. (2) The refusal criterion drops "the lineage fork is not called": a fork that rolls back satisfies "no branch exists", so the check reads the branch state. (3) The dialog's failure line needs no criterion: `extensions/project-git/test/web/chip.test.ts` already proves that a rejected merge keeps the ask open with its reason. The new refusal criterion is the missing-service text. (4) The Branch pill's criterion gives the action the arguments the pill gives, with a starter and without one. (5) The one-branch-per-pair-of-tips criterion adds a retry after the request was recorded and a fresh sync for new tips.

Refinement in progress, #187003. The other review findings are settled. Answered by the code, so the draft changed: the Branch pill forks the conversation it names as `starter`, and only a call without one forks the project root (`extensions/coding-workflow/start.ts`), so the preserved-behavior criterion says both; a branch has no starter when @ultimate is not bound (`extensions/supercoordinator/server.ts`), so the Outcome says "when one is bound". No change, with the source: the refs check stays before the start, because `readRepo` and `tipsAt` against the offer cover the branch, the upstream and HEAD, and the created worktree takes its target and base from that checkout; the comparison of the created workspace goes, because the worktree is made inside the fork and cannot be undone. No change: a request record saved by the old shape cannot be reached, because a merge needs an in-memory offer that a restart drops, and a one-off migration gets no test. Settled without a user question, in the draft as choices: a checkout whose preparation fails after the fork is the normal branch state, where the branch keeps the error and its next tool call retries it (`extensions/workspaces/README.md`); and a project that opens in a subfolder of the tracked repository keeps working, because the start then gets the project root, which resolves to the same checkout, and `branchFolder` refuses a folder above the project root. Removed as too much: the single-function instruction, the document version and the `submitted` flag. Added to the Files list and to the documents criterion: `docs/architecture/conversations-and-branches.md`, because a second caller of the branch start changes a module boundary.

Refinement in progress, #187003. The user asked whether the server-side start already exists, so that the merge composes it and `coding-workflow` keeps no change. It exists: `LineageApi.branch` (`extensions/lineage/api.ts`) forks and schedules the prompt, and `extensions/coding-workflow/branch.ts` exports `branchFolder`, `coordinatorOf` and `configureCoordinator`, which `branchTool` and the `startBranch` action already compose. But composing them from `project-git` fails `pnpm check`: with a throwaway import of `@ultimate/ext/coding-workflow/branch.ts` in `extensions/project-git/`, `pnpm lint` reported `ultimate(api-only-imports): project-git imports coding-workflow/branch.ts at runtime; reach coding-workflow through its api.ts ...`. `host.invoke` is no way around it: it refuses user-only actions, and `startBranch` is one (`server/extensions.ts`). The throwaway file is deleted and the checkout is clean. So the draft returns to one service in `coding-workflow/api.ts`, with the action and the service on one start, which is the smallest change that passes the checks.

Refinement in progress, #187003. Second refinement review (subagent, same model) read the version that composed the exported helpers. Its findings, all resolved: (1) the branch-shape check now runs the extension harness with workspaces disabled, so it reads a real `lineage.branch` document, the title and the first input, instead of a stand-in's arguments. (2) The refusal check reads that no branch document exists after the call, not only the error. (3) The subfolder check reads the folder the start receives; one `cwd` flows to the fork and to the isolation inside the start, so the two cannot differ. (4) The retry check loses the in-process cache and keeps the record, so it proves the durable request record. (5) The import boundary blocks the helper composition, so the contract returns, with the lint output in the note above. (6) A record written before the change now carries no branch marker, so the merge starts a new branch instead of opening the old side chat. (7) The refs check stays before the start, and the created workspace is not compared, because the worktree is made inside the fork and cannot be undone; the pre-check covers the branch, the upstream and HEAD. (8) The start sends the first input itself, as the pill's start does, so the branch opens with it. (9) Lineage shortens a title past 60 characters for every branch; the merge keeps its title and accepts that rule. (10) The fork takes the coordinator's model and thinking; the Approach says so. Removed as too much: naming the refs helpers, and demanding the same helper names in both documents.

Refinement in progress, #187003. User decision, relayed from #189577 (message 2084): the draft with a new `coding-workflow.branch-start` service is not approved. The user's words: "Since this is something that is already being done, let's go with that for now and then we can revisit it later and refactor all of them." The pattern that is already being done is the Backlog's Start branch dialog: `extensions/backlog/actions.tsx` imports `StartBranchAction` from `@ultimate/ext/coding-workflow/ui.tsx` and calls it with `api.action` from browser code. The Git dialog is browser code too (`extensions/project-git/web.tsx`), so it uses the same action. The draft now: `project-git`'s `merge` becomes a check that returns the merge prompt, the title and the folder; the dialog's Start a branch calls `merge` and then `StartBranchAction` with the prompt, the folder, the title and `isolated: true`; `coding-workflow` only adds two optional arguments to the existing action, `isolated` (through `branchRequirement`) and `title` (through `LineageApi.branch`), with no new service and no new token. Accepted consequences that the draft states: the durable rule of one merge agent for each pair of Git tips goes, and only the dialog's guard against a second click stays; the check and the start are two calls, so a refs change between them is not caught. The refactor of all branch starts (the pill, the Backlog dialog, the `branch` tool and this one) is out of scope, and no task is filed for it without the user's approval.

Refinement in progress, #187003. Third refinement review (subagent, same model) read the browser-reuse draft. Findings and results: (1) the checks could pass without a successful start that combines the worktree, the root fork and the starter. Fixed: criterion 2 reads the stored branch, its title and the starter record that the `coding-workflow.branch-starter` point names; criterion 1 reads the worktree requirement; the worktree creation itself is the existing `branch-start` isolation path, which `extensions/workspaces/test/` proves, and a fast test cannot prove it without spawning Git. (2) The refusal check could pass with an ordinary conversation left behind. Fixed: criterion 1 reads that no conversation exists. (3) The stale-refs check could pass while the branch or upstream name comparison was dropped. Fixed: criterion 5 covers a changed name with unchanged tips and changed tips with unchanged names. (4) The dialog check must prove the order of the two calls. Fixed: criterion 6 holds the check pending and reads that no start is sent before it resolves, and that no `starter` is sent. (5) The dialog refusals and a repeated click need their own checks. Fixed: criteria 7 and 8, the repeat click through the dialog's own button. (6) Gap the reviewer answered, and it changes the folder rule: the project root must replace the tracked folder only when both are one Git directory. A tracked parent repository with the project inside a submodule has the project root inside the tracked folder but a different repository, and this project has exactly that pair (`/repo` and `/repo/src`). Fixed: criterion 9 and the Approach compare the Git directory. (7) Known limit recorded as a choice: a tracked folder that is a linked worktree of a listed repository is refused, because `branchFolder` accepts only a folder inside the project or a listed folder, while `workspaces` accepts it today. (8) Removed as too much: the internal `branchRequirement` call, and the exact fixtures and test counts.

Approved by the user on 2026-12-13 in #187003.

Rejected: a new `coding-workflow.branch-start` service that `project-git` calls, with the action moved onto one shared start: the user chose the browser pattern that the Backlog dialog already uses, and wants all the branch starts refactored later, outside this task.
Rejected: composing `coding-workflow`'s exported helpers (`branchFolder`, `coordinatorOf`, `configureCoordinator`) from `project-git`: `ultimate/api-only-imports` fails a runtime import of `coding-workflow/branch.ts` (`pnpm lint`, #187003).
Rejected: a bare fork through `LineageApi.branch` from `project-git`: it inherits @ultimate's instructions, records no starter and cannot ask the user, and the same import rule blocks the helpers that fix that.
Rejected: a message to the standing agent, which starts the branch with the `branch` tool: ULT-29 rejected it, because the extension starts the branch itself.

Refinement review: three reviews ran with `openai-codex/gpt-6.2-sol`, one for each shape the draft took, and the approved draft applies the third. Findings and results:
- A successful start was not read from stored state: fixed in criterion 2, which reads the branch document, its title and its starter record. The worktree itself is the existing `branch-start` isolation path, proven in `extensions/workspaces/test/`; no fast test can prove it here without spawning Git.
- The refusal check could pass with an ordinary conversation left behind: fixed in criterion 1, which reads that no conversation exists.
- The stale-refs check could pass with the name comparison dropped: fixed in criterion 5, which covers a changed name and changed tips.
- The dialog check did not prove the order of the two calls: fixed in criterion 6, which holds the check pending.
- The dialog refusals and a repeated click had no check: fixed in criteria 7 and 8, the repeat click through the dialog's own button.
- The project root could replace the wrong repository: answered by the code, and it changed the folder rule, because this project tracks the parent `/repo` while the project opens in the submodule `/repo/src`. Fixed in criterion 9 and the Approach, which compare the Git directory.
- A tracked folder that is a linked worktree of a listed repository: settled as a stated limit in the choices, because the start accepts only a folder inside the project or a listed folder.
- Removed as too much: the internal requirement call, the exact fixtures and the test counts.

Evidence, tip 1 (075fb6c99) and the review of it (#191604).

Tests, one per criterion. All fast tests; no spawned process, no real wait.

- 1: `extensions/coding-workflow/test/start.test.ts` "refuses a start that requires a worktree when no provider can make one, and starts no conversation" — `startBranch {text, isolated: true}` over the extension harness with `workspaces` disabled rejects with `Worktree isolation is not available`, and `scanConversations` has the same count after it. Base: resolved `{ id: 27 }`.
- 2: same file, "names the branch with the title it is given and the starter the point names" — reads `lineage.branch.from` = conversation 1, `Metadata.title` = the given title, `Started.by` = @ultimate's conversation (opened with `subagents.standing`, so `supercoordinator`'s `coding-workflow.branch-starter` point names it). Base: the title was the prompt's first line (`expected 'Merge the upstream' to be 'repo · merge origin/main'`).
- 3: same file, "forks the conversation the call names as its starter, and the project root without one" — the branch documents name the given starter and conversation 1, and each branch's stored user input is the call's text. This test passed before the change too: it passed in the first failing run of this file, and again with the source files checked out from b87677ef4 (that file: 1 passed, 3 failed — only the new-behaviour tests failed).
- 4: `extensions/project-git/test/sync.test.ts` "offers the merge prompt, its title and its folder, starting no conversation" — a host that provides neither `subagents` nor `workspaces`; the values match the offer, the prompt holds the refs and Git's message, and the spies of `createChild`, `create`, `submit` and `tx.doc` are uncalled. Base: threw `Enable subagents and workspaces to start a merge`.
- 5: same file, "refuses a merge whose branch name or tips changed since the pull" — a changed branch with the offered tips, a changed upstream with the offered branch and tips, and changed tips with the offered branch and upstream each reject with `The Git refs changed. Run Sync again.` Base: rejected earlier with the provider message.
- 6: `extensions/project-git/test/web/chip.test.ts` "starts the branch the check offers, and opens it" — the check is held pending, no start is sent until it resolves, then the start carries the offer's `prompt`, `title` and `folder` (the folder `/work/alpha` differs from the ask's `/home/u/x`) with `isolated: true` and no `starter`, and the returned id is opened. Base: one call, switched from it.
- 7: same file, "keeps the ask open with the reason the check refuses with, switching no conversation" and "…the start refuses with…" — no conversation switch, no surface change, and the reason is in the ask. Base: the second failed (`expected undefined to be 'Worktree isolation is not available'`).
- 8: same file, "sends no second start when Start a branch is clicked again while the check is pending" — clicks the dialog's own button twice through the recorded element, reads one `merge` call and no start before the check resolves, then one start and one `switchConversation(42)`. Base: the old dialog sent one call per click.
- 9: `sync.test.ts`, "offers a merge in the project root when the tracked folder is its repository", "…in the tracked folder when it is another repository", "…when the project root is outside Git", "…when neither folder answers a Git directory" — one Git directory in both folders picks the project root; different, missing and both-missing keep the tracked folder.
- 10: `extensions/project-git/README.md` "Sync and merge" says the dialog starts a branch through the coding workflow's `startBranch` with a worktree, and names `startBranch {text, title, path, isolated: true}`; `extensions/coding-workflow/README.md` "Branches without a starter" lists `title` and `isolated` with what each means.
- 11: Review, below.

Failing run on the base revision, the three test files with the six source files checked out from b87677ef4: 14 failed, 26 passed. Passing run after the change: `pnpm test --run extensions/project-git/ extensions/coding-workflow/` — 18 files, 118 tests passed.

Checks: `pnpm exec vp check --no-fmt extensions/coding-workflow extensions/project-git` passed; `node scripts/deps.ts` — 58 extensions, 124 edges, no cycles (`project-git → coding-workflow` is the new edge, the same `ui.tsx` import the Backlog uses).

Mutation: `pnpm test:mutation --mutate <changed line ranges> --testFiles extensions/coding-workflow/test/start.test.ts,extensions/project-git/test/sync.test.ts,extensions/project-git/test/web/chip.test.ts --ignoreStatic --force` — 50 killed, 3 survived, 0 no coverage, 0 errors. The three survivors are module-level initializers, which the runner loads once and reports Survived with one test run: `extensions/project-git/refs.ts:107` (the two `actionRef` id literals) and `extensions/project-git/server.ts:42` (the `merge` handler). Run by hand, each change fails the covering test: the extension-id change fails "registers the merge action the browser calls"; the handler change fails the five merge-offer tests in `sync.test.ts`. Earlier survivors were removed with the code (the redundant pre-check in `start.ts`, the `useState` pending flag), and the two `notifyAsk()` survivors are now killed by "disables its controls from the click that starts to the answer it gives", which subscribes as a browser does and reads the states false, true, true, false.

Drift from the approved plan:
- The pre-check of the worktree requirement before the fork was not added to `start.ts`: the persona point throws in the forking transaction, which rolls back, so no branch is left, and the test proves it. The plan did not ask for a pre-check.
- `mergeRepo` is renamed `offerMerge`, because it starts nothing now.

Review, #<reviewer>, range b87677ef4..075fb6c99: NEEDS CHANGES
- [P2] sync.ts folder rule: both Git directory reads could fail and select the project root. Fixed: the guard is back, and "offers a merge in the tracked folder when neither folder answers a Git directory" covers it.
- [P2] criterion 3 did not prove the first input for the named starter, and no base run was recorded. Fixed: both branches' stored user inputs are read, and the base run is recorded above.
- [P2] criterion 6 could not tell the offer's folder from the ask's. Fixed: the offer's folder is now `/work/alpha` against the ask's `/home/u/x`.
- [P2] criteria 7 to 9 had no recorded base failures, the repeat click was read only after it resolved, and criterion 5 had no upstream-only change. Fixed: the base run above, the call counts right after the second click, and the upstream case.
- [P2] the two `actionRef` id mutants were called equivalent; they are not. Fixed: "registers the merge action the browser calls" asserts `{ extension: 'project-git', name: 'merge' }` and the registered key.
- [P2] the two `notifyAsk()` mutants were called equivalent; they are not. Fixed: "disables its controls from the click that starts to the answer it gives".
- [P2] the ignored static mutants on changed lines were not named. Fixed: the commit message and the mutation note above name the covering tests.
- [P3] the README's worktree sentence promised too much. Fixed: it now separates the refusal, which leaves no branch, from a checkout whose preparation fails on the branch.

Evidence for the follow-up review, rows it asked for.

- Criterion 7 on the base revision, per test: "keeps the ask open with the reason the check refuses with, switching no conversation" passed (the old `startBranch` already kept a refused `merge` in the ask), and "keeps the ask open with the reason the start refuses with, switching no conversation" failed with `expected undefined to be 'Worktree isolation is not available'`. The old dialog sent one call and switched from its answer, so it never reached the second call.
- The three surviving mutants of `extensions/project-git/refs.ts:107` and `server.ts:42`, each run by hand with only `extensions/project-git/test/sync.test.ts`: `actionRef('', 'merge')` fails "registers the merge action the browser calls" (1 failed, 10 passed); `actionRef('project-git', '')` fails the same test (1 failed, 10 passed); the `merge` handler changed to `() => undefined` fails the five merge-offer tests (5 failed, 6 passed).
- The two ignored static mutants of `extensions/project-git/web.tsx`: `let starting = false` (line 255) is asserted by "sends no second start when Start a branch is clicked again while the check is pending" (`expect(control.disabled).not.toBe(true)` before any click) and by "disables its controls from the click that starts to the answer it gives" (`[false, true, true, false]`); `const useStarting` (line 256) is the reader both of those tests use to see the disabled state, and "starts the branch the check offers, and opens it" renders the dialog through it.

Review follow-up, #194197, range 075fb6c99..ee8968c97: NEEDS CHANGES (evidence only)
- [P2] criterion 7 lacked per-test base evidence: recorded above.
- [P2] the second `actionRef` identifier had no recorded failure: recorded above.
- [P2] the commit did not name the tests of the two ignored static mutants: recorded above.
- [P2] fixed in the range: the folder rule's known Git directory, criterion 3's first input and base pass, criterion 5's upstream-only change, criterion 6's distinct folders, the repeat click read before a new render, and the two `notifyAsk()` mutants killed by the subscription test. [P3] the README wording.

No source file changed after the review of ee8968c97: the rows above are ledger notes and hand-run mutations.

Review follow-up, #194197, range ee8968c97..ab73a036f: APPROVED. Whole range b87677ef4..ab73a036f APPROVED. The range is formatting only (the lander's `pnpm check` found the three test files unformatted; `pnpm exec vp check --fix` wrapped lines and changed no assertion, fixture or behaviour). `pnpm check` passes at ab73a036f and the fast tests of both extensions pass (118).

Submitted: tip ab73a036f of branch ultimate/2d418b-191604 (workspace c52ddf65), divergence: the approved plan is delivered with two recorded implementation choices (no pre-check of the worktree requirement, `mergeRepo` renamed `offerMerge`).

Landing attempts and the full suite.

- Submission of ab73a036f, attempt 1: `ulti-agent-main kept moving during 3 attempts` (the source branch advanced while the lander retried). A retry of the same tip followed.
- Submission of ab73a036f, attempt 2: `pnpm test --maxWorkers 4 --hookTimeout 15000` timed out on five tests in `test/extension-enablement.test.ts` (4) and `test/ultimate.test.ts` (1), at 30042–30052 ms each; the run took 484 s for 268 files. Neither file is touched by this work, and both files pass alone at the tip (29 tests, 44 s).
- The full fast suite at the tip, with the lander's own command `pnpm test --maxWorkers 4 --hookTimeout 15000`: 268 files, 1764 tests passed in 290 s. The five timeouts are load flakiness of that run, not a failure of this change.
- `e41e5ceb7` opens one extension harness for the whole file in `extensions/coding-workflow/test/start.test.ts` instead of one for each test, which is the heaviest fixture this extension's fast suite has and matches the fast test policy (at most one per extension). No assertion changed; 118 tests pass in both extensions.

The review of #194197 covered ee8968c97 and APPROVED the whole range to ab73a036f. e41e5ceb7 changes only the fixture of the new test file: it opens the same harness once for the file, and its assertions and their recorded runs are unchanged.

Review, #198837 (reviewer of record for the submitted tip; the previous reviewer #194197 hit its provider usage limit), range b87677ef4..e41e5ceb7: APPROVED
- [P3] The commit message and the ledger note of e41e5ceb7 say "three tests" and call the one-harness fixture a requirement of the fast test policy, which counts full server starts. Correction recorded here, as the review asks, without rewriting the commit: `extensions/coding-workflow/test/start.test.ts` holds four tests, and the change is a cost reduction (one extension harness for the file instead of one per test), not a policy requirement.
- [P3] `extensions/coding-workflow/test/start.test.ts` keeps the harness and its home in arrays that hold one entry: no change. The arrays are the record the `afterAll` closes, and a commit for a cosmetic rewrite would need a further review round for a tip whose review is complete.
Decisions: none.
The review covers both ranges after the earlier approval: ab73a036f..e41e5ceb7 (the fixture sharing) and ee8968c97..ab73a036f (formatting), and it found neither can regress the earlier findings or make the four tests interfere or order-dependent. It also re-checked the standing facts: the commit messages and these notes carry the failing runs, the passing runs, the mutation summary (50 killed, 3 survived as module-level initializers, each killed by hand), and `pnpm check` passes at ab73a036f with the full fast suite at 268 files and 1764 tests.

Submitted tip: e41e5ceb7 of branch ultimate/2d418b-191604.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-13T20:22:15Z

---

Landing audit #194908 checked ee8968c: passed.
- Criterion 1: met. `start.test.ts` "refuses a start that requires a worktree when no provider can make one, and starts no conversation" calls `startBranch {text, isolated: true}` with `workspaces` disabled, expects the rejection text and reads the conversation count before and after. Commit ee8968c97 records the base run resolving `{id: 27}` and the passing run at the tip, where the file passes.
- Criterion 2: met. `start.test.ts` "names the branch with the title it is given and the starter the point names" opens the standing @ultimate conversation, then reads `lineage.branch.from` as the project root, the metadata title as the given one and `Started.by` as the standing conversation. Commit ee8968c97 records the base failure, `expected 'Merge the upstream' to be 'repo · merge origin/main'`, and the passing run at the tip.
- Criterion 3: met. `start.test.ts` "forks the conversation the call names as its starter, and the project root without one" runs the action with a starter and without one, reads each branch document and each stored first input. Commit ee8968c97 records the base run with the six source files from b87677ef4, where that file shows 1 passed and 3 failed, so the final test passes against the old source as well as at the tip.
- Criterion 4: met. `sync.test.ts` "offers the merge prompt, its title and its folder, starting no conversation" runs on the fixture that provides neither `subagents` nor `workspaces`; it reads the title, the folder and the refs and Git error in the prompt, and asserts `createChild`, `create`, `submit` and `tx.doc` are uncalled. Commit ee8968c97 records the base failure `Enable subagents and workspaces to start a merge` and the passing run at the tip.
- Criterion 5: met. `sync.test.ts` "refuses a merge whose branch name or tips changed since the pull" rejects for a changed branch with the offered tips, a changed upstream with the offered branch and tips, and changed tips with the offered branch and upstream. Commit ee8968c97 records the passing run at the tip.
- Criterion 6: met. `chip.test.ts` "starts the branch the check offers, and opens it" holds `merge` pending, reads one merge call and no start, then reads the start's `{text, title, path, isolated: true}` with no `starter`, where the offer's folder `/work/alpha` differs from the ask's `/home/u/x`, and `switchConversation(42)`. Commit ee8968c97 records the passing run at the tip.
- Criterion 7: met. `chip.test.ts` "keeps the ask open with the reason the check refuses with, switching no conversation" and "...the start refuses with..." read the returned failure, no switch, no surface change and the reason in the ask. The notes hold the per-test base outcome (the start-refusal test failed with `expected undefined to be 'Worktree isolation is not available'`), and commit ee8968c97 records the passing run at the tip.
- Criterion 8: met. `chip.test.ts` "sends no second start when Start a branch is clicked again while the check is pending" clicks the dialog's own control twice through the recorded element and reads one merge call and no start while the check is pending, then one start and one switch. Commit ee8968c97 records the passing run at the tip.
- Criterion 9: met. `sync.test.ts` covers one Git directory in both folders and the project root as the folder, then different Git directories, a project root outside Git and neither folder answering, each keeping the tracked folder. Commit ee8968c97 records the passing run at the tip.
- Criterion 10: met. `extensions/project-git/README.md` "Sync and merge" says the dialog starts a coordinator branch through the coding workflow's `startBranch` action in a worktree of that repository, and names `startBranch {text, title, path, isolated: true}`. `extensions/coding-workflow/README.md` lists `startBranch {text, starter?, path?, title?, isolated?, settings?}` and states what `title` and `isolated` mean.
- Criterion 11: met. The Review sections of #194197 cover b87677ef4..075fb6c99 and the follow-up 075fb6c99..ee8968c97, which ends at the tip, with no commit after it. Each P0 to P2 finding has a result: the first review's seven P2 findings are marked fixed, which the follow-up confirms in the range, and the follow-up's three P2 findings are answered by the evidence rows it asked for, which the notes hold. There is no `no change` and no `user decision` row to judge.

---

author: landing-audit
created: 2026-12-13T20:25:33Z

---

Landing audit #195208 checked ab73a03: passed.
- Criterion 1: met. Audit #194908 checked commit ee8968c. `start.test.ts` "refuses a start that requires a worktree when no provider can make one, and starts no conversation" calls `startBranch {text, isolated: true}` with `workspaces` disabled, expects the rejection text and reads the conversation count before and after; the base run and the passing run are in commit ee8968c97. I compared the commits since that audit: the only change to this test file is line re-wrapping, and the test name and assertions are the same at ab73a036f.
- Criterion 2: met. Audit #194908 checked commit ee8968c. `start.test.ts` "names the branch with the title it is given and the starter the point names" reads `lineage.branch.from` as the project root, the given title and `Started.by` as the standing conversation; the base failure is recorded in ee8968c97. The commits since that audit re-wrap lines of this file and change no assertion.
- Criterion 3: met. Audit #194908 checked commit ee8968c. `start.test.ts` "forks the conversation the call names as its starter, and the project root without one" runs the action with a starter and without one and reads each branch document and stored first input; ee8968c97 records that it passed on the base revision too. Only line re-wrapping changed in that file since the audit.
- Criterion 4: met. Audit #194908 checked commit ee8968c. `sync.test.ts` "offers the merge prompt, its title and its folder, starting no conversation" runs on the fixture that provides neither `subagents` nor `workspaces`, reads the title, the folder and the refs and Git error in the prompt, and asserts `createChild`, `create`, `submit` and `tx.doc` are uncalled; the base failure and the passing run are in ee8968c97. Only line re-wrapping changed in that file since the audit.
- Criterion 5: met. Audit #194908 checked commit ee8968c. `sync.test.ts` "refuses a merge whose branch name or tips changed since the pull" rejects for a changed branch with the offered tips, a changed upstream with the offered branch and tips, and changed tips with the offered branch and upstream; ee8968c97 records the passing run. The commits since change neither that source nor that test beyond line re-wrapping.
- Criterion 6: met. Audit #194908 checked commit ee8968c. `chip.test.ts` "starts the branch the check offers, and opens it" holds `merge` pending, reads one merge call and no start before it resolves, then reads the start's `{text, title, path, isolated: true}` with no `starter`, where the offer's folder `/work/alpha` differs from the ask's `/home/u/x`, and `switchConversation(42)`. I compared the commits since the audit: that file changed by re-wrapping only.
- Criterion 7: met. Audit #194908 checked commit ee8968c. `chip.test.ts` "keeps the ask open with the reason the check refuses with, switching no conversation" and the matching start-refusal test read the returned failure, no switch, no surface change and the reason in the ask; the notes hold the per-test base outcome, and ee8968c97 records the passing run. The test file changed by line re-wrapping only since the audit.
- Criterion 8: met. Audit #194908 checked commit ee8968c. `chip.test.ts` "sends no second start when Start a branch is clicked again while the check is pending" clicks the dialog's own control twice and reads one merge call and no start while the check is pending, then one start and one switch; ee8968c97 records the passing run. That test is unchanged apart from formatting.
- Criterion 9: met. Audit #194908 checked commit ee8968c. `sync.test.ts` covers one Git directory in both folders with the project root as the folder, and different Git directories, a project root outside Git and neither folder answering, each keeping the tracked folder; ee8968c97 records the passing run. The folder rule in `sync.ts` and that test are unchanged since the audit, apart from the test's formatting.
- Criterion 10: met. Audit #194908 checked commit ee8968c. I read both documents at ab73a036f: `extensions/project-git/README.md` "Sync and merge" says the dialog starts a coordinator branch through the coding workflow's `startBranch` in a worktree of that repository and names `startBranch {text, title, path, isolated: true}`, and `extensions/coding-workflow/README.md` lists `startBranch {text, starter?, path?, title?, isolated?, settings?}` and states what `title` and `isolated` mean. The READMEs did not change since that audit.
- Criterion 11: met. Audit #194908 checked commit ee8968c, and the task notes gained a Review follow-up for the formatting commit since then, so I checked this again. The Review sections of #194197 cover `b87677ef4..075fb6c99`, `075fb6c99..ee8968c97` and `ee8968c97..ab73a036f`, which end at the submitted tip; the last section approves the whole range. Each P0 to P2 finding has a result: the first review's seven P2 findings are marked fixed and named in the follow-up's fixed list, the second round's three P2 findings are answered by the evidence rows the notes hold, and there is no `no change` or `user decision` row.

---

author: landing-audit
created: 2026-12-13T20:50:25Z

---

Landing audit #197312 checked ab73a03: passed.
- Criterion 1: met. Audit #195208 checked commit ab73a036f, the submitted tip. `extensions/coding-workflow/test/start.test.ts` "refuses a start that requires a worktree when no provider can make one, and starts no conversation" calls `startBranch {text, isolated: true}` with `workspaces` disabled, expects `Worktree isolation is not available` and reads the conversation count before and after. I re-read that test at the tip, and no commit follows the audited commit.
- Criterion 2: met. Audit #195208 checked commit ab73a036f. `start.test.ts` "names the branch with the title it is given and the starter the point names" opens the standing @ultimate conversation, then reads `lineage.branch.from` as the project root, the metadata title as the given title and `Started.by` as the standing conversation. I re-read it at the tip, where it is unchanged apart from formatting.
- Criterion 3: met. Audit #195208 checked commit ab73a036f. `start.test.ts` "forks the conversation the call names as its starter, and the project root without one" runs the action with a starter and without one and reads each branch document and each stored first input; commit ee8968c97 records that this test passed on the base revision too. The formatting commit re-wraps lines of that file and changes no assertion.
- Criterion 4: met. Audit #195208 checked commit ab73a036f. `extensions/project-git/test/sync.test.ts` "offers the merge prompt, its title and its folder, starting no conversation" runs on the fixture that provides neither `subagents` nor `workspaces`, reads the title, the folder and the Git details in the prompt, and asserts `createChild`, `create`, `submit` and `tx.doc` are uncalled. I re-read it at the tip.
- Criterion 5: met. Audit #195208 checked commit ab73a036f. `sync.test.ts` "refuses a merge whose branch name or tips changed since the pull" rejects with `The Git refs changed. Run Sync again.` for a changed branch with the offered tips, a changed upstream with the offered branch and tips, and changed tips with the offered branch and upstream. I re-read it at the tip.
- Criterion 6: met. Audit #195208 checked commit ab73a036f. `extensions/project-git/test/web/chip.test.ts` "starts the branch the check offers, and opens it" holds `merge` pending, reads one merge call and no start before it resolves, then reads the start's `{text, title, path, isolated: true}` with no `starter` and the offer's folder `/work/alpha` against the ask's `/home/u/x`, and `switchConversation(42)`. I re-read it at the tip.
- Criterion 7: met. Audit #195208 checked commit ab73a036f. `chip.test.ts` "keeps the ask open with the reason the check refuses with, switching no conversation" and "...the start refuses with..." read the returned failure, no switch, no surface change and the reason in the ask. The task notes hold the per-test base outcome, where the start-refusal test failed with `expected undefined to be 'Worktree isolation is not available'`. I re-read both tests at the tip.
- Criterion 8: met. Audit #195208 checked commit ab73a036f. `chip.test.ts` "sends no second start when Start a branch is clicked again while the check is pending" clicks the dialog's own control twice through the recorded element and reads one merge call and no start while the check is pending, then one start and one switch. I re-read it at the tip.
- Criterion 9: met. Audit #195208 checked commit ab73a036f. `sync.test.ts` covers one Git directory in both folders with the project root as the folder, then different Git directories, a project root outside Git and neither folder answering, each keeping the tracked folder; `mergeFolder` in `sync.ts` compares both Git directories before it picks the project root. I re-read both at the tip.
- Criterion 10: met. Audit #195208 checked commit ab73a036f, and I read both documents at the tip: `extensions/project-git/README.md` "Sync and merge" says the dialog starts a coordinator branch through the coding workflow's `startBranch` action in a worktree of that repository and names `startBranch {text, title, path, isolated: true}`, and `extensions/coding-workflow/README.md` lists `startBranch {text, starter?, path?, title?, isolated?, settings?}` and states what `title` and `isolated` mean. Neither README changed after that audit.
- Criterion 11: met. Audit #195208 checked commit ab73a036f, and I read the Review sections again. They cover `b87677ef4..075fb6c99`, `075fb6c99..ee8968c97` and `ee8968c97..ab73a036f`, which ends at the submitted tip, and the last section approves the whole range. Each P0 to P2 finding has a result: the first review's seven P2 findings are marked fixed and confirmed in the follow-up's fixed list, the second round's three P2 findings are answered by the evidence rows the notes hold, and there is no `no change` or `user decision` row. I read the formatting commit's diff: it re-wraps lines in the three test files only.

---

author: landing-audit
created: 2026-12-13T21:15:30Z

---

Landing audit #198588 checked e41e5ce: blocked.
- Criterion 1: met. `extensions/coding-workflow/test/start.test.ts` "refuses a start that requires a worktree when no provider can make one, and starts no conversation" calls `startBranch {text, isolated: true}` with `workspaces` disabled, expects `Worktree isolation is not available`, and compares the conversation count before and after. The commit `e41e5ceb7` changed the file's fixture, so I read it again at the tip: its calls and assertions are the same, and the commit records the suite passing at the tip (118 tests).
- Criterion 2: met. `start.test.ts` "names the branch with the title it is given and the starter the point names" opens the standing @ultimate conversation and reads `lineage.branch.from` as the project root, the metadata title as the given title and `Started.by` as the standing conversation. Commit `ee8968c97` records the base failure `expected 'Merge the upstream' to be 'repo · merge origin/main'`. `e41e5ceb7` changed only the fixture, so I read the test again at the tip.
- Criterion 3: met. `start.test.ts` "forks the conversation the call names as its starter, and the project root without one" runs the action with a starter and without one and reads each branch document and each stored first input. Commit `ee8968c97` records that this test passed with the six source files from `b87677ef4`. `e41e5ceb7` changed the fixture it opens, not its calls or assertions, so I checked it again at the tip.
- Criterion 4: met. Audit #197312 checked commit `ab73a036f`, and I compared the one commit since it: `e41e5ceb7` changes only `start.test.ts`. `extensions/project-git/test/sync.test.ts` "offers the merge prompt, its title and its folder, starting no conversation" runs on the fixture that provides neither `subagents` nor `workspaces`, reads the title, the folder and the Git details in the prompt, and asserts `createChild`, `create`, `submit` and `tx.doc` are uncalled.
- Criterion 5: met. Audit #197312 checked commit `ab73a036f`; commits since it do not touch `sync.test.ts`. `sync.test.ts` "refuses a merge whose branch name or tips changed since the pull" rejects with `The Git refs changed. Run Sync again.` for a changed branch with the offered tips, a changed upstream with the offered branch and tips, and changed tips with the offered branch and upstream.
- Criterion 6: met. Audit #197312 checked commit `ab73a036f`; commits since it do not touch `extensions/project-git/test/web/chip.test.ts`. Its test "starts the branch the check offers, and opens it" holds `merge` pending, reads one merge call and no start before it resolves, then reads the start's `{text, title, path, isolated: true}` with no `starter`, where the offer's folder `/work/alpha` differs from the ask's `/home/u/x`, and `switchConversation(42)`.
- Criterion 7: met. Audit #197312 checked commit `ab73a036f`; `chip.test.ts` is unchanged since. Its tests "keeps the ask open with the reason the check refuses with, switching no conversation" and the matching start-refusal test read the returned failure, no switch, no surface change and the reason in the ask. The task notes hold the per-test base outcome, where the start-refusal test failed with `expected undefined to be 'Worktree isolation is not available'`.
- Criterion 8: met. Audit #197312 checked commit `ab73a036f`; `chip.test.ts` is unchanged since. Its test "sends no second start when Start a branch is clicked again while the check is pending" clicks the dialog's own control twice through the recorded element and reads one merge call and no start while the check is pending, then one start and one switch.
- Criterion 9: met. Audit #197312 checked commit `ab73a036f`; neither `sync.test.ts` nor `sync.ts` changed since. `sync.test.ts` covers one Git directory in both folders with the project root as the folder, then different Git directories, a project root outside Git and neither folder answering, each keeping the tracked folder; `mergeFolder` in `sync.ts` compares both Git directories before it picks the project root.
- Criterion 10: met. Audit #197312 checked commit `ab73a036f`, and neither README changed since. At the tip, `extensions/project-git/README.md` "Sync and merge" says the dialog starts a coordinator branch through the coding workflow's `startBranch` action in a worktree of that repository and names `startBranch {text, title, path, isolated: true}`; `extensions/coding-workflow/README.md` lists `startBranch {text, starter?, path?, title?, isolated?, settings?}` and states what `title` and `isolated` mean.
- Criterion 11: unmet. The Review sections of #194197 cover `b87677ef4..075fb6c99`, `075fb6c99..ee8968c97` and `ee8968c97..ab73a036f`. The commit `e41e5ceb7` follows the last reviewed tip and is not reviewed, so the ranges do not end at the submitted tip. The notes' statement that the commit changes only the fixture is the branch's own claim, not a user decision, and no override reason is given.

---

author: landing-audit
created: 2026-12-13T21:19:50Z

---

Landing audit #199132 checked e41e5ce: passed.
- Criterion 1: met. Audit #198588 checked commit e41e5ce, the submitted tip, and nothing follows it. `extensions/coding-workflow/test/start.test.ts` "refuses a start that requires a worktree when no provider can make one, and starts no conversation" calls `startBranch {text, isolated: true}` with `workspaces` disabled, expects `Worktree isolation is not available` and compares the conversation count before and after. Commit ee8968c97 records the base run resolving `{ id: 27 }`.
- Criterion 2: met. Audit #198588 checked commit e41e5ce. `start.test.ts` "names the branch with the title it is given and the starter the point names" opens the standing @ultimate conversation, then reads `lineage.branch.from` as the project root, the metadata title as `repo · merge origin/main` and `Started.by` as the standing conversation. Commit ee8968c97 records the base failure of that title.
- Criterion 3: met. Audit #198588 checked commit e41e5ce. `start.test.ts` "forks the conversation the call names as its starter, and the project root without one" runs the action with a starter and without one and reads each branch document and each stored first input; commit ee8968c97 records that this test passed with the six source files from b87677ef4, so the old code satisfies it.
- Criterion 4: met. Audit #197312 checked commit ab73a036f, and `e41e5ceb7` changes only `start.test.ts`, so `extensions/project-git/test/sync.test.ts` did not change. Its test "offers the merge prompt, its title and its folder, starting no conversation" runs on a host that provides neither `subagents` nor `workspaces`, reads the title, the folder and the Git details in the prompt, and asserts `createChild`, `create`, `submit` and `tx.doc` are uncalled.
- Criterion 5: met. Audit #197312 checked commit ab73a036f, and neither `sync.ts` nor `sync.test.ts` changed after it. The test "refuses a merge whose branch name or tips changed since the pull" rejects with `The Git refs changed. Run Sync again.` for a changed branch with the offered tips, a changed upstream with the offered branch and tips, and changed tips with the offered branch and upstream.
- Criterion 6: met. Audit #197312 checked commit ab73a036f, and `extensions/project-git/test/web/chip.test.ts` did not change after it. The test holds `merge` pending, reads one merge call and no start before it resolves, then reads the start's `{text, title, path, isolated: true}` with no `starter`, where the offer's folder `/work/alpha` differs from the ask's `/home/u/x`, and reads `switchConversation(42)`.
- Criterion 7: met. Audit #197312 checked commit ab73a036f, and `chip.test.ts` did not change after it. Its test "keeps the ask open with the reason the check refuses with, switching no conversation" and the matching start-refusal test read the returned failure, no conversation switch, no surface change and the reason in the ask. The notes hold the per-test base outcome, where the start-refusal test failed with `expected undefined to be 'Worktree isolation is not available'`.
- Criterion 8: met. Audit #197312 checked commit ab73a036f, and `chip.test.ts` did not change after it. The test "sends no second start when Start a branch is clicked again while the check is pending" clicks the dialog's own control twice through the recorded element and reads one merge call and no start while the check is pending, then one start and one switch.
- Criterion 9: met. Audit #197312 checked commit ab73a036f, and `sync.ts` and `sync.test.ts` did not change after it. `sync.test.ts` covers one Git directory in both folders with the project root as the folder, then different Git directories, a project root outside Git and neither folder answering, each keeping the tracked folder; `mergeFolder` in `sync.ts` compares both Git directories before it picks the project root.
- Criterion 10: met. I read both documents at the tip, and neither changed after commit ab73a036f. `extensions/project-git/README.md` "Sync and merge" says the dialog starts a coordinator branch through the coding workflow's `startBranch` action in a worktree of that repository and names `startBranch {text, title, path, isolated: true}`; `extensions/coding-workflow/README.md` lists `startBranch {text, starter?, path?, title?, isolated?, settings?}` and states what `title` and `isolated` mean.
- Criterion 11: met. The Review section of #198837 covers `b87677ef4..e41e5ceb7`, which ends at the submitted tip, and conversation #198837 holds its APPROVED verdict for that range. The first Review section and its follow-up mark every P2 finding fixed, with the fixes confirmed in `075fb6c99..ee8968c97` and approved in `b87677ef4..ab73a036f`; the follow-up's three P2 findings are answered by the evidence rows the notes hold; #198837's two findings are P3 and need no result.

---

author: landing-audit
created: 2026-12-13T21:58:12Z

---

Landing audit #200985 checked e41e5ce: passed.
- Criterion 1: met. Audit #198588 checked commit e41e5ce, this tip, and no commit follows it. I re-read `extensions/coding-workflow/test/start.test.ts` "refuses a start that requires a worktree when no provider can make one, and starts no conversation": it calls `startBranch {text, isolated: true}` with `workspaces` disabled, expects `Worktree isolation is not available`, and compares the conversation count before and after. Commit ee8968c97 records that this call resolved `{ id: 27 }` on the base source.
- Criterion 2: met. Audit #198588 checked commit e41e5ce. `start.test.ts` "names the branch with the title it is given and the starter the point names" opens the standing @ultimate conversation, then reads `lineage.branch.from` as the project root, the title as `repo · merge origin/main` and `Started.by` as the standing conversation. Commit ee8968c97 records the base failure of that title.
- Criterion 3: met. Audit #198588 checked commit e41e5ce. `start.test.ts` "forks the conversation the call names as its starter, and the project root without one" runs the action with a starter and without one, and reads each branch document and each stored first input. Commit ee8968c97 records that this test passed with the six source files taken from b87677ef4, so the old code satisfies it.
- Criterion 4: met. Audit #197312 checked commit ab73a036f, and the only commit after it, e41e5ceb7, changes `start.test.ts` alone, so `extensions/project-git/test/sync.test.ts` did not change. I re-read its test "offers the merge prompt, its title and its folder, starting no conversation": the host provides neither `subagents` nor `workspaces`, the title and folder match the offer, the prompt holds the refs and Git's message, and `createChild`, `create`, `submit` and `tx.doc` are uncalled.
- Criterion 5: met. Audit #197312 checked commit ab73a036f, and neither `sync.ts` nor `sync.test.ts` changed after it. I re-read the test "refuses a merge whose branch name or tips changed since the pull": a changed branch with the offered tips, a changed upstream with the offered branch and tips, and changed tips with the offered branch and upstream each reject with `The Git refs changed. Run Sync again.`
- Criterion 6: met. Audit #197312 checked commit ab73a036f, and `extensions/project-git/test/web/chip.test.ts` did not change after it. I re-read "starts the branch the check offers, and opens it": it holds the check pending, reads one merge call and no start before it resolves, then reads the start's `{text, title, path, isolated: true}` with no `starter`, where the offer's folder `/work/alpha` differs from the ask's `/home/u/x`, and reads `switchConversation(42)`.
- Criterion 7: met. Audit #197312 checked commit ab73a036f, and `chip.test.ts` is unchanged after it. I re-read "keeps the ask open with the reason the check refuses with, switching no conversation" and "...the start refuses with...": each reads the returned failure, no conversation switch, no surface change and the reason in the ask. The notes hold the per-test base outcome, where the start-refusal test failed with `expected undefined to be 'Worktree isolation is not available'`.
- Criterion 8: met. Audit #197312 checked commit ab73a036f, and `chip.test.ts` is unchanged after it. I re-read "sends no second start when Start a branch is clicked again while the check is pending": it clicks the dialog's own control twice through the recorded element, reads one merge call and no start while the check is pending, then one start and one `switchConversation(42)`.
- Criterion 9: met. Audit #197312 checked commit ab73a036f, and `sync.ts` and `sync.test.ts` are unchanged after it. I re-read the four folder tests: one Git directory in both folders picks the project root; different Git directories, a project root outside Git and neither folder answering each keep the tracked folder, and `mergeFolder` in `sync.ts` compares both Git directories before it picks the project root.
- Criterion 10: met. I read both documents at the tip, and neither changed after commit ab73a036f. `extensions/project-git/README.md` "Sync and merge" says Start a branch starts a coordinator branch through the coding workflow's `startBranch` action in a worktree of that repository and names `startBranch {text, title, path, isolated: true}`. `extensions/coding-workflow/README.md` "Branches without a starter" lists `startBranch {text, starter?, path?, title?, isolated?, settings?}` and states what `title` and `isolated` mean.
- Criterion 11: met. The Review section of #198837 covers `b87677ef4..e41e5ceb7`, which ends at the submitted tip, and I found its APPROVED verdict for that whole range in conversation #198837. The first Review section and its follow-up mark every P2 finding fixed, with the fixes named in `075fb6c99..ee8968c97` and approved through `b87677ef4..ab73a036f`; the follow-up's three P2 findings are answered by the evidence rows the notes hold; #198837's two findings are P3, which need no result.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as a9d17415c476745e659ca915c02ea3ac23f0b1a7 on ulti-agent-main (#24069), 5 commits.

The Git dialog's Start a branch now starts a lineage branch through the coding workflow's startBranch action, with a worktree, the merge title and no starter, in place of the ownerless side chat. The merge action became a check that returns the prompt, the title and the folder, and the folder rule keeps the merge on the offered repository. Each acceptance criterion has fast tests at the tip, the earlier P0 to P2 review findings are recorded as fixed, and review #198837 approved the whole range to the submitted tip. The full fast suite has not yet passed under the lander: this tip passed the lander's own command locally (268 files, 1764 tests), while the earlier lander runs timed out on tests this branch does not touch.
<!-- SECTION:FINAL_SUMMARY:END -->
