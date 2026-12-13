---
id: ULT-95.8
title: Remove rewind and catch-up notes
status: Done
assignee: []
created_date: '2026-12-12T02:06:37Z'
updated_date: '2026-12-12T20:46:16Z'
labels: []
milestone: m-7
dependencies: []
parent_task_id: ULT-95
type: task
ordinal: 119000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Remove the Go back to here action (rewind) and the resume catch-up note from `lineage`. Remove their UI, actions, documents, and the stored-history references they leave. Keep the rest of project history unchanged: the tree root, branch starts, branch summaries, landing notes, notes, and project memory. Keep the tally text that a branch receives at its start. Do not change conversation records that already exist.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 An idle conversation that runs again writes no catch-up note when its tree changed. Check: one test in `extensions/lineage/test/`: a branch starts in the tree, an idle branch then gets a second input, and that conversation holds no `lineage.note` with `source: 'main'` while its messages end with that input and its answer.
- [x] #2 A branch forked at an older entry, or a branch of a branch, gets no note at its first input. Check: one test in `extensions/lineage/test/`: such a branch holds no `lineage.note` with `source: 'main'`, and its first request carries the entries it inherited and its prompt.
- [x] #3 A branch forked from the root still starts with its tree's tally, or with the memory brief when the root has memories, and its prompt section is unchanged. Check: the branch-from-a-tally test in `extensions/lineage/test/lineage-server.test.ts` passes with only its `workspaces.get` trace assertion removed.
- [x] #4 A stored message shows no **Go back to here** action, and a transcript shows no step-set-aside row. Check: hover a stored message of a non-root conversation in the worktree's own server at desktop width: the footer shows its time, copy and reference link, and no go-back button.
- [x] #5 An old conversation that holds a catch-up note shows the note's text plainly, with no **Catch-up** card and no raw record. Check: one web test in `extensions/lineage/test/web/` that renders a `lineage.note` entry whose `source` is `main`: the note's text shows and no unknown-entry row appears.
- [x] #6 No tracked file outside `backlog/` names the removed pieces. Check: `git grep -nE "catchup|Catch-up|inheritedTally|lineage\.(seen|rewind|rewound)|rewindPreview|GoBackAction|rewind\.tsx?|setAside|set aside|Since you last worked" -- . ':!backlog/**'` finds nothing.
- [x] #7 No document, README or prompt says a resume brings a catch-up, or offers a go-back. Check: read `AGENTS.md`, `extensions/lineage/README.md`, `docs/extensions/surfaces.md` and `extensions/coding-workflow/README.md`.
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

`lineage` writes two things nobody uses. The first is the resume catch-up note: when an idle conversation gets an input, a note titled "Meanwhile in #R's tree" is placed in front of it, with the tree's new abstracts, landings and notes, then up to 30 new target commits with overlap marks. Measured use: 58 such notes in 35 of 443 conversations, the largest 8,656 characters, and no recorded case where an agent acted on one. The second is **Go back to here** (rewind): a message action that removes everything after an entry from the model's context. Measured use: 0 rewinds in the whole stored history.

**Why:** the user decided in conversation #124345 to remove both and to keep the rest of project history. The v2 refactor epic (ULT-95) reduces the size and complexity of the fork, and both features cost code and a coupling to the Pi patch.

### Outcome

Nothing writes a catch-up note or a rewind. The tree root, branch starts, branch summaries, landing notes, notes, project memory and the tally keep working as today, and conversations that already hold a note still open.

### Approach

Delete the two mechanisms and everything that only they serve.

- **Catch-up:** `extensions/lineage/catchup.ts` goes: the `Seen` document, the seeding on open and on a branch start, `tallyText`, the commit rows and the catch-up itself. `server.ts` loses `inheritedTally`, `treeOf`, the tip it computes for a branch start, the catch-up from its `beforeInput` hook (which keeps `refuseTally`), and its optional `WorkspacesApi` dependency, whose only use was the catch-up. A branch forked from the root still holds the tally in its context, because it forks the root; a branch of a branch keeps its source's context. Neither gets a note.
- **Rewind:** `rewind.ts` and `rewind.tsx` go, with the two actions, the event, the preview types, the message action, the two entry cards and the task kind. The fold that shows the steps a rewind set aside lives in the web core, so `setAsideIds` and `groupAside` leave `web/src/app/compact.ts`, the fold row leaves `web/src/app/transcript.tsx`, and `extensions/context/` stops leaving those entries out of a prompt diff. No stored conversation holds a `lineage.rewound` entry, so no transcript shows differently.
- **What the words name:** `AGENTS.md`, the lineage README, `docs/pi-upstream.md` (two entries), `docs/extensions/surfaces.md` and six comments stop naming the removed behavior. `patches/` does not change: the `beforeInput` hook serves six other extensions.

```mermaid
flowchart LR
  input["an idle conversation gets an input"] --> before["beforeInput hook"]
  before --> refuse["refuseTally: a tally refuses inputs (stays)"]
  before -. "catchup: writes the note (goes)" .-> note["lineage.note, source main"]
  start["a branch starts"] --> fork["forkConversation: inherits the root (stays)"]
  start -. "seedSeen and inheritedTally (go)" .-> seen["lineage.seen baseline"]
  message["a stored message"] -. "Go back to here (goes)" .-> rewind["lineage.rewound"]
  rewind -. "setAsideIds and groupAside (go)" .-> fold["N steps set aside"]
```

### Scope

**Size:** one branch. About 1,400 source lines and 1,100 test lines leave; three files in the web core, one extension's README and three docs change.

**Non-goals:**
- Do not remove the tally, the roots, the abstracts, the memory brief, the branch cards or the History page. ULT-95.9 owns them.
- Do not change the records of stored conversations: a stored `lineage.seen` document stays unread, and an old catch-up note stays where it is.
- Do not remove `note`, `notify`, landings, `compact`, or the memory tools.
- Do not touch `patches/`. The `beforeInput` hook stays for the six other extensions that use it.
- Do not add a replacement for rewind, and do not offer another way to remove entries from a context.

**Files:**
- `extensions/lineage/`: delete `catchup.ts`, `rewind.ts`, `rewind.tsx`, `test/lineage-rewind.test.ts`, `test/e2e/lineage-rewind.test.ts` and `test/e2e/lineage-catchup.test.ts`; edit `server.ts`, `refs.ts`, `web.tsx`, `memory.ts`, `README.md`, `test/lineage-memory.test.ts` and `test/lineage-server.test.ts`.
- `web/src/app/compact.ts`, `web/src/app/transcript.tsx`, `web/src/sdk/index.ts`: the set-aside helper, the fold row and its export.
- `extensions/context/breakdown.ts`, `extensions/context/web.tsx`, `extensions/context/test/context-breakdown.test.ts`: the patches a go-back left out of a prompt diff.
- `test/web/compact.test.ts`: the set-aside cases.
- `extensions/tasks/kinds.ts`: the `lineage.rewind` task label.
- `extensions/coding-workflow/test/e2e/branch-isolation.test.ts`: the `Seen` assertion.
- `AGENTS.md`, `docs/pi-upstream.md`, `docs/extensions/surfaces.md`: the claims that name the removed behavior.
- `extensions/coding-workflow/README.md`, `extensions/workspaces/lander.ts`, `extensions/workspaces/test/e2e/workspaces-integration.test.ts`, `extensions/messages/caller.ts`, `extensions/messages/cards.tsx`, `extensions/messages/test/web/messages.test.ts`, `web/src/app/message-actions.tsx`: the comments and one test name that say "go back" or "catch-up".

**Related tasks:**
- ULT-95.9 Remove the History page and the branch tally: it expects this task to remove the tally text first, so it is left with the History page, the roots, the `lineage.tally` document and the abstracts. Either order works; no dependency is recorded.

### Decisions

1. Catch-up goes completely, including the tally text that a branch of a branch, or a branch forked at an older entry, could get at its first input. [user]

### Choices I made

- The set-aside fold in the web core goes with rewind: no stored conversation holds a `lineage.rewound` entry, so it has nothing to show.
- An old catch-up note keeps a small renderer that shows its text plainly, with no **Catch-up** card: the core renderer would show it as a collapsed raw record.
- The root's newest-events list keeps leaving out an old note whose `source` is `main`, so an old catch-up never appears as a note card in the sidebar.
- The memory brief's `tip` and the `lineage.brief.tally` field of a branch's context start go: the catch-up baseline was their only reader. The `lineage.brief` marker itself stays.
- The `beforeInput` hook stays with `refuseTally` alone: a tally still refuses an input with a clear error.
- `docs/pi-upstream.md` loses its two entries and `patches/` does not change: the hook and `absolutePath` serve other extensions.
- Stored `lineage.seen` documents stay in storage and are not read: the task forbids changing existing records.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## Evidence and scope decisions

- **Rewind: no recorded use.** `lineage.rewound` and `lineage.rewound-dependent` entries: 0 in the whole stored history (search across all conversations, including pre-compaction records). The action is user-only and this entry is its only trace, so nobody used **Go back to here**.
- **Catch-up notes: present, use not proven.** 58 notes across 35 of 443 conversations. Measured text in 20 sampled conversations: 37,686 characters in total. The largest single note is 8,656 characters in conversation #46977. The notes appear automatically when an idle conversation gets input, so their presence is not evidence of value. I found no recorded case where an agent acted on one. The user decided to remove them.
- User decision in conversation #124345: remove rewind and catch-up notes. Keep the rest of project history.
- **Code boundary:** `extensions/lineage/catchup.ts` (the `Seen` document, `seedSeen`, `watchSeen`, `tallyText`, `catchup`), the branch seed at `extensions/lineage/server.ts:840-842`, and the `Seen` document registration at line 107. `inheritedTally` (`server.ts:310`) builds the tally text a branch receives at its start; keep it, because it is not the resume note. **Rewind:** `extensions/lineage/rewind.ts`, `rebind.tsx` is not part of it; `extensions/lineage/rewind.tsx`, `RewindPreviewAction`/`RewindAction`/`Rewound` in `refs.ts`, the message action that opens it, and the transcript fold for set-aside steps.
- **Coupling removed:** `docs/pi-upstream.md` lists two entries that only exist for these features. `extensions/lineage/rewind.ts` copies pi-durable's unexported `normalizeToolPath`, and `extensions/lineage/catchup.ts` uses the patched transactional `beforeInput` hook to place notes before inputs. Removing them reduces patch coupling.
- Upstream: [@ultimate is the tally](https://github.com/HazAT/ultimate/commit/89780b1b0) removed roots, tally, abstracts, brief, catch-up and rewind together. Our task keeps the tally, abstracts, brief, notes, and landings, so do not copy that whole removal.
- Apply [Conversations and branches](../../docs/architecture/conversations-and-branches.md) and [Core and extensions](../../docs/architecture/core-and-extensions.md). Keep history readable through the fork. Do not require Git or a worktree.

Correction to the Rewind list above: the files are `extensions/lineage/rewind.ts` and `extensions/lineage/rewind.tsx`. There is no `rebind.tsx`.

## Approval

Approved by the user on 2026-12-12 in #150586 (card 1890).

Rejected: keep the tally text for a branch's first input and remove only the note for an idle conversation (`tallyText`, `Seen.tally` and `inheritedTally` alive), because it adds code that ULT-95.9 removes one task later and the normal branch start already holds the tally by forking the root.

No milestone change, no dependency change, no follow-up task.

Correction to the evidence above: `inheritedTally` (`server.ts:310`) does not build the tally text of a branch's prompt. It returns the tally entry a branch's `Seen` baseline starts from, and `catchup.ts` turns that baseline into the note at the branch's first input. With catch-up gone, the old note about keeping it applies to the whole mechanism, which this task removes.

## Evidence for submission

Commit `01f6a47` holds the whole change and the criterion-by-criterion check commands with their results.

- **#4, the observation the criterion names.** Taken on the branch's own server (`node server/main.ts` from the worktree, scratch home, scratch project, port 4801), driven with playwright-cli at 1440x900 in a non-root conversation (#37; the root is #1 and gets no message actions either way). The stored message's footer shows its time `20:08`, "Copy message" and "Copy reference to message #53". `document.querySelectorAll('[data-lineage-go-back]').length` is `0`, `document.querySelectorAll('[data-set-aside]').length` is `0`, and the console has no message. The running host was not used: it serves the installed application, not this branch.
- **#5 and the note renderer.** `extensions/lineage/test/web/old-note.test.ts` renders the `lineage.note` entry renderer with an entry whose `source` is `main`: the text shows in a paragraph, no `<header` is produced, and the transcript's fallback row is not used. A second test keeps the sibling sources: a landing note still goes to the transcript's own renderer, a finished note and a plain note keep their cards.
- **Probes that prove the tests can fail.** A `beforeInput` hook that placed a `lineage.note` with `source: 'main'` before every input failed both cases of `extensions/lineage/test/lineage-resume.test.ts` ("expected [ 'main', 'main' ] to deeply equal []"; a first request of 4 user messages instead of 3). The old card shape around the note text failed the web test on its paragraph assertion. Both probes were removed; the commit message records the runs.
- **Mutation.** `web.tsx`: every mutant on a line this branch changed is killed. `breakdown.ts`: one survivor on a changed line, `promptAt`'s `const messages: SystemMessage[] = []`, which is equivalent because `promptOf` skips entries whose role is not `system`. The remaining no-coverage mutants are in `NoteCall`, unchanged by this branch.

![The footer of a stored message, with time, copy and reference link, and no go-back button](assets/ult-95.8/footer-no-go-back.png)
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 551a893c8178dd734f630f2c33018a482c42a3db on ulti-agent-main (#24069), 2 commits.

- Override for backlog.audit: accepting the two new test files, extensions/lineage/test/lineage-resume.test.ts and extensions/lineage/test/web/old-note.test.ts, because the approved acceptance criteria prescribe them and the plan's Files list did not enumerate them as new files. Criterion #1 says 'Check: one test in `extensions/lineage/test/`', criterion #2 says the same for a branch forked at an older entry, and criterion #5 says 'Check: one web test in `extensions/lineage/test/web/`'. The plan's file list therefore expected such a test to appear in those folders without naming a file. No other changed file is outside the list, and no source, document or harness file outside the plan changed.

The Go back to here action and the resume catch-up note are removed from lineage, with the code that only served them: catchup.ts, rewind.ts, rewind.tsx, the lineage.seen baseline, the lineage.rewound note, the tally text a branch could receive at its first input, and the web core's fold for set-aside steps. An old catch-up note now shows its text plainly, and a stored lineage.seen document stays unread. The evidence proves the tests for the absent note in an idle branch and in a branch forked at an older entry, the unchanged tally branch start with only its workspaces.get trace assertion removed, the absent go-back action and set-aside row in the worktree's own server at desktop width, the plain note renderer, and the clean grep over non-backlog files. The four named documents no longer offer a go-back or promise a catch-up. Two test files outside the plan's Files list are accepted: the criteria prescribe a test in those two folders. The landing checks have not run yet, and no landing or push has happened.
<!-- SECTION:FINAL_SUMMARY:END -->
