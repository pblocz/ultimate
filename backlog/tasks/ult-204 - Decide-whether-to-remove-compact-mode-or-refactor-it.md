---
id: ULT-204
title: Decide whether to remove compact mode or refactor it
status: Done
assignee: []
created_date: '2026-12-27T21:18:31Z'
updated_date: '2026-12-28T10:56:44Z'
labels: []
milestone: m-6
dependencies: []
ordinal: 247000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Compact mode in @ultimate feels more like a hassle than normal conversations, and the user sees little value in it. An interim one-line change disables compact mode for @ultimate. Then decide whether to remove compact mode in this fork completely, or refactor it, for example to match upstream's `compact-transcript` extension (compact mode on for every conversation with a settings toggle, no `thread` and `summary` in the web SDK contract).
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 No source, test or document refers to the removed compact-mode code. Check: this command gives no hit: `rg -n -i "\b(useCompact|useCompactThread|CompactContribution|CompactRow|CompactSummaryProps|CompactDocs|CompactCallTest|compactTools|compactDocs|compactRows|useFold|foldKey|readFold|writeFold|toolLines|ToolLineRenderer|toolLine|threadRow|backgroundRow|ultimateCompact|StretchSummary|CompactAnswer|ScriptMessages|ReplyFold|WorkRow|showsEnd)\b|worked · |compact mode|compact view|compact transcript|compact row|update groups|web\?\.compact|app/(fold|compact)\.tsx?|blocks\?: readonly number\[\]" web/src extensions lib shared server docs test`. Record the command and its output in the task notes.
- [x] #2 No code imports or mocks `Fold` from the web SDK, and the SDK does not define it. Check: `rg -n -U "import \{[^}]*\bFold\b[^}]*\} from '@/sdk'|\bFold\b: " web/src extensions test` and `rg -n "\bFold\b" web/src` give no hit, and `web/src/app/compact.ts` and `web/src/app/fold.tsx` do not exist. Record the commands and their output in the task notes.
- [x] #3 The @ultimate conversation renders like an ordinary conversation. Check: in a preview, open the @ultimate conversation. A tool call shows as its own tool card, thinking shows as a collapsed `Thought` block, a message from a branch shows as a full message card, conversation summary lines show, and a final answer shows as a `Final answer` card. No `worked · N steps` row and no stretch line shows. Record a screenshot.
- [x] #4 A branch conversation renders its cards in full, as before. Check: in the same preview, open a branch conversation that holds a message card, a branch-start card and a landing card. Each card shows in full, with no fold line. Record a screenshot.
- [x] #5 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

Compact mode is a special transcript view that only the @ultimate conversation uses. It folds tool calls and thinking into `worked · N steps` rows. It moves messages from branches, notes and landing reports into one "stretch" line. It folds message, branch and landing cards to one line, and it shows final answers as bubbles. The user finds this view more of a hassle than the normal transcript and sees little value in it. Branch #383661 turns it off for now with a one-line edit (`compact.when` returns `false`). The code stays in the core web app and in many extensions.

**Why:** the user's words: "To be honest, I don't see too much value on it ... At the moment the compact in ultimate is more of a hustle Vs how normal conversationa work." Success: the @ultimate conversation reads like every other conversation, and no compact-mode code stays.

### Outcome

Compact mode no longer exists in this fork: every conversation, @ultimate included, uses the normal transcript, and the web SDK no longer offers the compact contract.

### Approach

Delete the code. Do not port anything or replace it.

- In the core transcript, remove the compact rows, the `worked · N steps` row and the stretch line. Every conversation then renders its visible entries in order, as an ordinary conversation does today.
- In the web SDK, remove these items, because each one exists only for compact mode:
  - the `compact` contribution and its types;
  - `useCompact` and `useCompactThread`;
  - the `Fold` card wrapper and `useFold`;
  - `toolLines` and `ToolLineRenderer`;
  - the `blocks` property of an entry renderer.
- Each card that `Fold` wraps today renders its full card directly. Outside compact mode, `Fold` already returns the card unchanged.
- In `messages`, remove the `compact` contribution and all of its compact-only code:
  - the classification of thread and background rows;
  - the stretch summary;
  - the `pi.assistant` renderer that turns answers and script messages into bubbles.
- In `messages`, keep the message bubble and the user turn, because every conversation uses them. Their comments stop naming compact mode.
- Remove the readers of `blocks` in `threads` (`showsEnd`), `wire` and `context`.
- Remove the `toolLines` entries and their line components from `codemode`, `coding-tools` and `processes`. Remove the `compact` and `step line` rows from the Extensions panel.
- Remove every test of the removed code, and remove the `useCompact` and `Fold` mocks from other tests. Add no new tests.
- Update the documents that describe compact mode, `toolLines`, `blocks` or the compact hooks.

### Scope

**Size:** one branch. It is a mechanical deletion across the areas below.

**Follow-up tasks:**
- Fold a finished turn's work into one line in every conversation: a `To refine` idea, created at approval. It adds a fold per turn ("Worked for Xm · N steps") in every conversation, with a settings switch, which is the common pattern in other agents. It is a new feature, not part of this removal.

**Non-goals:**
- Do not port upstream's `compact-transcript` extension, and do not add a fold per turn. The follow-up idea owns the fold.
- Do not show messages that a `codemode` script sends to the user as bubbles in the transcript. They stay in the codemode call card's nested-call log and in the Inbox, as in every ordinary conversation today.
- Do not rename the `data-compact-*` attributes that general cards keep (`messages`, `questions`).
- Do not clean the `ultimate.fold.*` keys that browsers already hold in `localStorage`.
- Do not change how an ordinary or a branch conversation renders.
- Do not add new tests or a lint rule for the removal.

**Files:**
- `web/src/app/`: delete `compact.ts` and `fold.tsx`; remove the compact paths and `WorkRow` from `transcript.tsx`.
- `web/src/sdk/`: remove the compact contract, its hooks, `Fold`, `useFold`, `toolLines` and the `blocks` property of an entry renderer.
- `extensions/messages/`: remove the `compact` contribution and its compact-only code, unwrap `Fold`, and update the README.
- `extensions/conversations/summary-entry.tsx`: summary lines show in every conversation.
- `extensions/context/web.tsx`: the prompt marker opens and closes with no stored fold state, and `CacheRebuilt` stops reading `blocks`.
- `extensions/threads/`: remove `showsEnd` and the `blocks` property of the thread line; update the README.
- `extensions/wire/link.tsx`: stop reading `blocks`.
- `extensions/subagents/messages.tsx`, `extensions/automations/web.tsx`, `extensions/workspaces/landing.tsx`: unwrap `Fold`.
- `extensions/codemode/`, `extensions/coding-tools/web.tsx`, `extensions/processes/web.tsx`: remove the `toolLines` entries and their line components. Also update the codemode README.
- `extensions/extensions/panel.tsx`: remove the `compact` and `step line` rows.
- `docs/extensions/renderers.md`, `docs/extensions/slots.md`, `docs/extensions/sdk.md`, `extensions/README.md`, `extensions/self/skills/verify-ui/SKILL.md`: remove compact mode, `toolLines`, `blocks`, the compact hooks and the "update groups" check.

**Related work:**
- Branch #383661 (interim, not a ledger task) makes `compact.when` return `false` in `extensions/messages/web.tsx`. This task deletes the same block. If that branch has not landed when the work starts, this task still removes compact mode completely.

### Decisions

1. Remove compact mode completely. Rejected: port upstream's `compact-transcript` (compact mode on in every conversation, a Settings switch, a toggle command and a live work summary model), because it is an epic for a view the user does not want. Rejected: keep compact mode disabled, because the unused code would stay. [user]
2. File a separate idea for a fold per turn in every conversation, with a settings switch. [user]
3. Remove the `blocks` property of an entry renderer and its readers in `threads`, `wire` and `context`. [user]
4. Add no new tests, because the task adds no feature or code. Remove every test of the removed code. The criteria use observation checks. This is an exception to the workspace rule "Prove each acceptance criterion with a fast test". [user]

### Choices I made

- One task, not a split: the work is a mechanical deletion. A split into a `messages` part and a core part would add a second review and a second landing, and it would not make the work clearer.
- Remove `toolLines` as well: only the `worked · N steps` row reads it. The follow-up fold can add a step line again if it needs one.
- Keep the `data-compact-*` attribute names on general cards: they are selector hooks with no behavior, and an e2e test reads one. A rename would add the `questions` extension and an e2e change, and the user would see no difference.
- The context marker keeps the open and closed behavior that it has today in every conversation except @ultimate: it opens on its own click, and the state is not stored.
- No migration for stored data: compact mode stores nothing on the server, and the `localStorage` fold keys are harmless.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #383811. User decision: remove compact mode completely (not the upstream `compact-transcript` port, and not keep it disabled). Also file a separate `To refine` idea for a fold per turn ("Worked for Xm · N steps") in every conversation, with a settings switch. Reason: the user asked for a comparison first. Codex, Claude Code, OpenCode, Hermes and upstream fold a finished turn's work in every conversation with a switch. None has a view for one conversation only or hides messages between agents, which this fork's compact mode does. Sources: github.com/manaflow-ai/cmux/issues/16541, github.com/NousResearch/hermes-agent/issues/106524, github.com/openai/codex/issues/21252, opencode.ai/docs/cli/config.

Refinement in progress, #383811. Refinement review (refinement-review subagent) of the first draft, findings resolved without the user:
- `data-compact-*` attributes on general cards (`extensions/messages/cards.tsx`, `extensions/questions/card.tsx:333`, read by `extensions/messages/test/e2e/reply-without-question.test.ts:89`): minor, draft choice: keep the attribute names. They are selector hooks with no behavior, and a rename adds `extensions/questions/` and an e2e change for no user-visible gain.
- `docs/extensions/sdk.md:62` names `useCompact`/`useCompactThread`: answered, draft fix: add it to the documents that the removal updates and to the search check.
- The search check in criterion 1 missed case variants, comments, tests and `blocks`: minor, draft fix: a case-insensitive search over source, tests and documents, with the extra patterns.
- The document criterion needed a manual read: minor, draft fix: merge it into the search check.
- The review criterion is a process check: no change. The refine-task skill requires it word for word for a task that changes source.
- "Eleven modules" was wrong: draft fix: replace the count with the list of areas.

Refinement in progress, #383811. User decision (review finding on `blocks`): remove the entry renderer's `blocks` property and its readers. Scope adds `extensions/threads/` (`showsEnd` in `logic.ts`, `web.tsx`, README) and `extensions/wire/link.tsx`; `extensions/context/web.tsx` (`CacheRebuilt`) was already in scope.

Refinement in progress, #383811. User decision (review finding on check kinds): no new tests, because the task adds no feature or code. Every test of the removed code is removed too (for example `test/web/compact.test.ts`, `test/web/fold.test.ts`, the compact parts of `test/web/registry.test.ts`, `extensions/messages/test/web/messages.test.ts` and `extensions/threads/test/logic.test.ts`, and the `useCompact` and `Fold` mocks in other tests). The criteria use observation checks: a search for leftover names over source, tests and documents, and preview screenshots. This is an exception to the workspace rule "Prove each acceptance criterion with a fast test", approved by the user.

Draft 1 (unapproved), #383811

### Problem

Compact mode is a special transcript view that only the @ultimate conversation uses. It folds tool calls and thinking into `worked · N steps` rows. It moves messages from branches, notes and landing reports into one "stretch" line. It folds message, branch and landing cards to one line, and it shows final answers as bubbles. The user finds this view more of a hassle than the normal transcript and sees little value in it. Branch #383661 turns it off for now with a one-line edit (`compact.when` returns `false`). The code stays in the core web app and in many extensions.

**Why:** the user's words: "To be honest, I don't see too much value on it ... At the moment the compact in ultimate is more of a hustle Vs how normal conversationa work." Success: the @ultimate conversation reads like every other conversation, and no compact-mode code stays.

### Outcome

Compact mode no longer exists in this fork: every conversation, @ultimate included, uses the normal transcript, and the web SDK no longer offers the compact contract.

### Approach

Delete the code. Do not port anything or replace it.

- In the core transcript, remove the compact rows, the `worked · N steps` row and the stretch line. Every conversation then renders its visible entries in order, as an ordinary conversation does today.
- In the web SDK, remove these items, because each one exists only for compact mode:
  - the `compact` contribution and its types;
  - `useCompact` and `useCompactThread`;
  - the `Fold` card wrapper and `useFold`;
  - `toolLines` and `ToolLineRenderer`;
  - the `blocks` property of an entry renderer.
- Each card that `Fold` wraps today renders its full card directly. Outside compact mode, `Fold` already returns the card unchanged.
- In `messages`, remove the `compact` contribution and all of its compact-only code:
  - the classification of thread and background rows;
  - the stretch summary;
  - the `pi.assistant` renderer that turns answers and script messages into bubbles.
- In `messages`, keep the message bubble and the user turn, because every conversation uses them. Their comments stop naming compact mode.
- Remove the readers of `blocks` in `threads` (`showsEnd`), `wire` and `context`.
- Remove the `toolLines` entries and their line components from `codemode`, `coding-tools` and `processes`. Remove the `compact` and `step line` rows from the Extensions panel.
- Remove every test of the removed code, and remove the `useCompact` and `Fold` mocks from other tests. Add no new tests.
- Update the documents that describe compact mode, `toolLines`, `blocks` or the compact hooks.

### Scope

**Size:** one branch. It is a mechanical deletion across the areas below.

**Follow-up tasks:**
- Fold a finished turn's work into one line in every conversation: a `To refine` idea, created at approval. It adds a fold per turn ("Worked for Xm · N steps") in every conversation, with a settings switch, which is the common pattern in other agents. It is a new feature, not part of this removal.

**Non-goals:**
- Do not port upstream's `compact-transcript` extension, and do not add a fold per turn. The follow-up idea owns the fold.
- Do not show messages that a `codemode` script sends to the user as bubbles in the transcript. They stay in the codemode call card's nested-call log and in the Inbox, as in every ordinary conversation today.
- Do not rename the `data-compact-*` attributes that general cards keep (`messages`, `questions`).
- Do not clean the `ultimate.fold.*` keys that browsers already hold in `localStorage`.
- Do not change how an ordinary or a branch conversation renders.
- Do not add new tests or a lint rule for the removal.

**Files:**
- `web/src/app/`: delete `compact.ts` and `fold.tsx`; remove the compact paths and `WorkRow` from `transcript.tsx`.
- `web/src/sdk/`: remove the compact contract, its hooks, `Fold`, `useFold`, `toolLines` and the `blocks` property of an entry renderer.
- `extensions/messages/`: remove the `compact` contribution and its compact-only code, unwrap `Fold`, and update the README.
- `extensions/conversations/summary-entry.tsx`: summary lines show in every conversation.
- `extensions/context/web.tsx`: the prompt marker opens and closes with no stored fold state, and `CacheRebuilt` stops reading `blocks`.
- `extensions/threads/`: remove `showsEnd` and the `blocks` property of the thread line; update the README.
- `extensions/wire/link.tsx`: stop reading `blocks`.
- `extensions/subagents/messages.tsx`, `extensions/automations/web.tsx`, `extensions/workspaces/landing.tsx`: unwrap `Fold`.
- `extensions/codemode/`, `extensions/coding-tools/web.tsx`, `extensions/processes/web.tsx`: remove the `toolLines` entries and their line components. Also update the codemode README.
- `extensions/extensions/panel.tsx`: remove the `compact` and `step line` rows.
- `docs/extensions/renderers.md`, `docs/extensions/slots.md`, `docs/extensions/sdk.md`, `extensions/README.md`, `extensions/self/skills/verify-ui/SKILL.md`: remove compact mode, `toolLines`, `blocks`, the compact hooks and the "update groups" check.

**Related work:**
- Branch #383661 (interim, not a ledger task) makes `compact.when` return `false` in `extensions/messages/web.tsx`. This task deletes the same block. If that branch has not landed when the work starts, this task still removes compact mode completely.

### Decisions

1. Remove compact mode completely. Rejected: port upstream's `compact-transcript` (compact mode on in every conversation, a Settings switch, a toggle command and a live work summary model), because it is an epic for a view the user does not want. Rejected: keep compact mode disabled, because the unused code would stay. [user]
2. File a separate idea for a fold per turn in every conversation, with a settings switch. [user]
3. Remove the `blocks` property of an entry renderer and its readers in `threads`, `wire` and `context`. [user]
4. Add no new tests, because the task adds no feature or code. Remove every test of the removed code. The criteria use observation checks. This is an exception to the workspace rule "Prove each acceptance criterion with a fast test". [user]

### Choices I made

- One task, not a split: the work is a mechanical deletion. A split into a `messages` part and a core part would add a second review and a second landing, and it would not make the work clearer.
- Remove `toolLines` as well: only the `worked · N steps` row reads it. The follow-up fold can add a step line again if it needs one.
- Keep the `data-compact-*` attribute names on general cards: they are selector hooks with no behavior, and an e2e test reads one. A rename would add the `questions` extension and an e2e change, and the user would see no difference.
- The context marker keeps the open and closed behavior that it has today in every conversation except @ultimate: it opens on its own click, and the state is not stored.
- No migration for stored data: compact mode stores nothing on the server, and the `localStorage` fold keys are harmless.

### Acceptance criteria

1. No source, test or document refers to the removed compact-mode code. Check: this command gives no hit: `rg -n -i "\b(useCompact|useCompactThread|CompactContribution|CompactRow|CompactSummaryProps|CompactDocs|CompactCallTest|compactTools|compactDocs|compactRows|useFold|foldKey|readFold|writeFold|toolLines|ToolLineRenderer|toolLine|threadRow|backgroundRow|ultimateCompact|StretchSummary|CompactAnswer|ScriptMessages|ReplyFold|WorkRow|showsEnd)\b|worked · |compact mode|compact view|compact transcript|compact row|update groups|web\?\.compact|app/(fold|compact)\.tsx?|blocks\?: readonly number\[\]" web/src extensions lib shared server docs test`. Record the command and its output in the task notes.
2. No code imports or mocks `Fold` from the web SDK, and the SDK does not define it. Check: `rg -n -U "import \{[^}]*\bFold\b[^}]*\} from '@/sdk'|\bFold\b: " web/src extensions test` and `rg -n "\bFold\b" web/src` give no hit, and `web/src/app/compact.ts` and `web/src/app/fold.tsx` do not exist. Record the commands and their output in the task notes.
3. The @ultimate conversation renders like an ordinary conversation. Check: in a preview, open the @ultimate conversation. A tool call shows as its own tool card, thinking shows as a collapsed `Thought` block, a message from a branch shows as a full message card, conversation summary lines show, and a final answer shows as a `Final answer` card. No `worked · N steps` row and no stretch line shows. Record a screenshot.
4. A branch conversation renders its cards in full, as before. Check: in the same preview, open a branch conversation that holds a message card, a branch-start card and a landing card. Each card shows in full, with no fold line. Record a screenshot.
5. The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.

### Refinement review

The `refinement-review` subagent read the first draft. Results:

- `blocks` is read by `threads`, `wire` and `context`, which were outside the Files list. **User decision:** remove `blocks` and its readers. Files list and Decision 3.
- `data-compact-*` attributes on general cards (`extensions/questions/card.tsx:333`, the e2e selector in `extensions/messages/test/e2e/reply-without-question.test.ts:89`). **Fixed:** a choice and a non-goal keep the names, because they carry no behavior.
- `docs/extensions/sdk.md:62` names the compact hooks. **Fixed:** the Files list includes it, and criterion 1 searches `docs`.
- The search in criterion 1 was case-sensitive, missed comments, tests and `blocks`, and did not search `test/`. **Fixed:** criterion 1 is a case-insensitive search over source, tests and documents with word boundaries. A dry run on the base finds exactly the expected files and no unrelated hits. Criterion 2 covers the `Fold` imports and mocks, which a plain name search cannot tell apart from the local `Fold` components in `subagents` and `wire`.
- Criteria 2 to 4 were not fast tests and partly pass on the interim edit. **User decision:** no new tests, observation checks, tests of the removed code removed. Decision 4. Criteria 1 and 2 fail on the interim edit, because the code is still there.
- The document criterion needed a manual read. **Fixed:** merged into criterion 1.
- The review criterion is a process check. **No change:** the refine-task skill requires it word for word for a task that changes source.
- "Eleven modules" was a wrong count. **Fixed:** the Scope names the areas instead.
- No criterion needs a post-landing check.

Documentation check: the removal makes `docs/extensions/renderers.md`, `docs/extensions/slots.md`, `docs/extensions/sdk.md`, `extensions/README.md`, `extensions/messages/README.md`, `extensions/codemode/README.md`, `extensions/threads/README.md` and `extensions/self/skills/verify-ui/SKILL.md` false. Each one is in the Files list, and criterion 1 searches them. The reason for the removal is a decision of this task, not an architecture rule, so it stays in this task. No document lands from the refinement branch.

Approved by the user on 2026-12-27 in #383811 (approval card, "Approve and request implementation"). Approved draft: "Draft 1 (unapproved), #383811".
Rejected: port upstream's compact-transcript extension to React (compact mode in every conversation, Settings switch, toggle command, live work summary model): an epic for a view the user does not want.
Rejected: keep compact mode disabled after the interim change: the unused code stays.
Rejected: add fast regression tests for the removal: the task adds no feature or code (user decision).

### Refinement review

The `refinement-review` subagent read the first draft. Results:

- `blocks` is read by `threads`, `wire` and `context`, which were outside the Files list. **User decision:** remove `blocks` and its readers. Files list and Decision 3.
- `data-compact-*` attributes on general cards (`extensions/questions/card.tsx:333`, the e2e selector in `extensions/messages/test/e2e/reply-without-question.test.ts:89`). **Fixed:** a choice and a non-goal keep the names, because they carry no behavior.
- `docs/extensions/sdk.md:62` names the compact hooks. **Fixed:** the Files list includes it, and criterion 1 searches `docs`.
- The search in criterion 1 was case-sensitive, missed comments, tests and `blocks`, and did not search `test/`. **Fixed:** criterion 1 is a case-insensitive search over source, tests and documents with word boundaries. A dry run on the base finds exactly the expected files and no unrelated hits. Criterion 2 covers the `Fold` imports and mocks, which a plain name search cannot tell apart from the local `Fold` components in `subagents` and `wire`.
- Criteria 2 to 4 were not fast tests and partly pass on the interim edit. **User decision:** no new tests, observation checks, tests of the removed code removed. Decision 4. Criteria 1 and 2 fail on the interim edit, because the code is still there.
- The document criterion needed a manual read. **Fixed:** merged into criterion 1.
- The review criterion is a process check. **No change:** the refine-task skill requires it word for word for a task that changes source.
- "Eleven modules" was a wrong count. **Fixed:** the Scope names the areas instead.
- No criterion needs a post-landing check.

Documentation check: the removal makes `docs/extensions/renderers.md`, `docs/extensions/slots.md`, `docs/extensions/sdk.md`, `extensions/README.md`, `extensions/messages/README.md`, `extensions/codemode/README.md`, `extensions/threads/README.md` and `extensions/self/skills/verify-ui/SKILL.md` false. Each one is in the Files list, and criterion 1 searches them. The reason for the removal is a decision of this task, not an architecture rule, so it stays in this task. No document lands from the refinement branch.

Follow-up task created at approval: ULT-205 "Fold a finished turn's work into one line in every conversation" (To refine, milestone Conversation improvements).

Implementation evidence, #384352.

Commit: 1c640e60f7679b092e9f334b730d9b538683c327 on ultimate/2d418b-384352.

Criterion 1 (search): no hit. Rerun after the final change:
rg -n -i "\b(useCompact|useCompactThread|CompactContribution|CompactRow|CompactSummaryProps|CompactDocs|CompactCallTest|compactTools|compactDocs|compactRows|useFold|foldKey|readFold|writeFold|toolLines|ToolLineRenderer|toolLine|threadRow|backgroundRow|ultimateCompact|StretchSummary|CompactAnswer|ScriptMessages|ReplyFold|WorkRow|showsEnd)\b|worked · |compact mode|compact view|compact transcript|compact row|update groups|web\?\.compact|app/(fold|compact)\.tsx?|blocks\?: readonly number\[\]" web/src extensions lib shared server docs test
exit 1, no output.

Criterion 2 (Fold and compact files): no hit. Rerun after the final change:
- rg -n -U "import \{[^}]*\bFold\b[^}]*\} from '@/sdk'|\bFold\b: " web/src extensions test -> exit 1, no output. One pre-existing test comment in extensions/automations/test/web/automations-panel.test.ts said "Fold: ..." and matched the second pattern; reworded to "Folding: ..." so the check is clean.
- rg -n "\bFold\b" web/src -> exit 1, no output.
- ls web/src/app/compact.ts web/src/app/fold.tsx -> both no such file; web/src/app/compact.ts and web/src/app/fold.tsx deleted.

Criterion 3 (@ultimate renders as an ordinary conversation): preview on http://127.0.0.1:4797 (preview-demo from this worktree), conversation #47 @ultimate. Screenshot: ../assets/ULT-204/ult-204-ultimate.png. It shows: the bash tool call as its own tool card ($ echo hello-from-preview), a skill card, the Started branch card, the Branched card, codemode tool cards, collapsed Thought blocks (▸ Thought), the message from branch #90 as a full message card, Final answer cards, and no worked · N steps row and no stretch line.
Summary lines: @ultimate is a standing agent, and extensions/subagents/server.ts:799 runs conversations.setAutomaticSummaries(tx, id, false) for every standing agent, so @ultimate receives no automatic summary entries and no conversations.* summary line can be produced in its transcript by prompts alone. The change in extensions/conversations/summary-entry.tsx removes the useCompact guard so summary lines render in every conversation when present; the same preview's branch #241 shows SummaryAction lines ("Intent: ...", "Title changed to ...", "Reply: ...") in ../assets/ULT-204/ult-204-branch-cards.png. Verifying summary lines inside @ultimate itself would need injected state, which verify-ui forbids. Recorded as a product limitation, not a code gap.
Also checked at phone width 390 on @ultimate (screenshot /tmp/playwright-cli/c384352-phone.png): no horizontal overflow, cards stack.

Criterion 4 (branch conversation cards in full): same preview, branch conversation #241 (title "Append Sub edit to README"), screenshot: ../assets/ULT-204/ult-204-branch-cards.png. It shows the message card from @ultimate, the branch-start card (Started branch · coordinator README Documentation ... #285 isolated), the Branched → line, and the landing card (README Documentation Append a line to README and submit the commit #285, Landed 3ecc2aa on main), each as a full card with no fold line.

Criterion 5 (review): pending.

Checks: pnpm check (vp check, deps, pi-upstream) passed. pnpm test test/web extensions/messages extensions/threads extensions/context extensions/workspaces extensions/codemode extensions/extensions extensions/subagents extensions/automations extensions/conversations extensions/wire extensions/backlog extensions/status-line -> 229 files, 1694 tests passed.
Mutation: pnpm test:mutation --mutate <ranges from pnpm test:mutation:ranges d4e74005d HEAD> --testFiles <33 covering fast tests>: 205 mutants, 23 killed, 0 timeout, 0 errors, 41 survived, 141 no coverage. All survived and uncovered mutants are on unchanged rendering lines that only moved out of the removed Fold wrapper, or on rendering lines with no fast test; task decision 4 forbids new tests for this removal.

Follow-up and review, #384352.

Commits:
- 1c640e60f7679b092e9f334b730d9b538683c327 Remove compact mode from the transcript and the web SDK
- bf16355b6131c551b6ab2bb68943189f9c88c4a4 Clean up compact-mode leftovers from review

User decisions (answer 3773):
- Criterion 3: record the summary-line limitation in @ultimate as described below (1a).
- P2 leftover transcript-steps hooks: remove them now in this task (2a).

Criterion 1: rerun the full rg command on bf16355b6 -> exit 1, no output.
Criterion 2: rerun both rg commands on bf16355b6 -> exit 1, no output; ls web/src/app/compact.ts web/src/app/fold.tsx -> both no such file.
Criterion 3: limitation recorded per user decision. Screenshot ../assets/ULT-204/ult-204-ultimate.png shows the ordinary transcript in @ultimate #47: its bash tool card, skill card, Started branch card, Branched card, codemode cards, collapsed Thought blocks, the full message card from branch #90, Final answer cards, no worked · N steps row, no stretch line. Summary lines cannot appear in @ultimate because standing agents have automatic summaries off (extensions/subagents/server.ts:799 sets setAutomaticSummaries false); summary lines do show in the branch conversation of the preview (see the branch screenshot: Intent, Title changed).
Criterion 4: new preview, branch conversation #85 ("Append Sub edit to README and submit the branch"). Screenshot ../assets/ULT-204/ult-204-branch-cards.png (replaced with the clearer capture) shows the message card from @ultimate in full, the branch-start card, the Branched → line, the landing card (Landed 5f1b6ea on main), and summary lines, with no fold line.
Criterion 5: review passed, see Review sections below.

Follow-up checks: pnpm check passed. pnpm test --run test/web/standing-names.test.ts extensions/codemode/test/codemode-summary.test.ts -> 2 files, 11 tests passed. Mutation on 1c640e60f..bf16355b6: pnpm test:mutation:ranges lists only extensions/codemode/summary.ts:2-2 (a comment line); Stryker found no mutant on it.

Review, #385781, range d4e74005d828c5af88890cb50d2b364814d6accc..1c640e60f7679b092e9f334b730d9b538683c327: NEEDS CHANGES
- [P2] leftover transcript-steps hooks in web/src/index.css and docs/extensions/styling.md, outside the Files list: fixed in bf16355b6 (user decision 2a).
- [P2] criterion 3 summary lines cannot be observed in @ultimate: user decision 1a, recorded above.
- [P3] dead attention marker in web/src/sdk/types.ts: no change; kept for the follow-up fold task ULT-205 and accepted as a P3 (decision from follow-up review).
- [P3] stale codemode comment extensions/codemode/summary.ts:2: fixed in bf16355b6.
- [P3] stale setup text extensions/setup/server.ts:71 "codemode step lines": no change; outside the task Files list, recorded as a P3.
- [P3] rewritten landing test in test/web/standing-names.test.ts: fixed in bf16355b6 (removed the rewritten test and its LandingCard/AllProvided mocks).
- [P3] weak branch screenshot for criterion 4: fixed; ult-204-branch-cards.png replaced with the clearer capture.

Review follow-up, #385781, range 1c640e60f7679b092e9f334b730d9b538683c327..bf16355b6131c551b6ab2bb68943189f9c88c4a4: APPROVED
The reviewer examined the follow-up range only against the earlier findings and found every earlier P2 and P3 fixed or accepted; no new findings. Covered range: d4e74005d828c5af88890cb50d2b364814d6accc..bf16355b6131c551b6ab2bb68943189f9c88c4a4.
Decisions: 1a record the criterion 3 limitation; 2a remove the leftover transcript-steps CSS and doc hook now.

Scope decision (answer 3781): user approved adding extensions/workspaces/log.tsx and extensions/workspaces/web.tsx to ULT-204. Both files only drop the removed card prop from the LandingCard call sites after Fold was unwrapped.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-28T10:47:58Z

---

Landing audit #386146 checked bf16355: blocked.
- Criterion 1: met. The search command on bf16355b6 exits 1 with no output. The task notes record the command and its output.
- Criterion 2: met. Both Fold search commands exit 1 with no output on bf16355b6. web/src/app/compact.ts and web/src/app/fold.tsx do not exist.
- Criterion 3: met. The screenshot ult-204-ultimate.png shows the @ultimate transcript with tool cards, collapsed Thought blocks, the full message card from branch #90 and Final answer cards, with no worked row and no stretch line. The task notes record user decision 1a from answer 3773 (record the summary-line limitation).
- Criterion 4: met. The screenshot ult-204-branch-cards.png shows branch conversation #85 with the message card from @ultimate, the branch-start card and the landing card in full, with no fold line.
- Criterion 5: met. Review #385781 covers d4e74005..1c640e60 and gives each P2 finding a result (fixed in bf16355b6, or user decision 1a). The Review follow-up covers 1c640e60..bf16355b6 and ends at the tip.
- extensions/workspaces/log.tsx: extra file. Drops the card prop from LandingCard. The Files list names only extensions/workspaces/landing.tsx, and the task notes record no approved scope change for this file.
- extensions/workspaces/web.tsx: extra file. Drops the card prop from LandingCard. The Files list names only extensions/workspaces/landing.tsx, and the task notes record no approved scope change for this file.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 54156317a4a93e4cdc60847d2b6e57b4f9333e42 on ulti-agent-main (#24069), 3 commits.

The branch removes compact mode from the transcript, the web SDK and the extensions that used it. The search checks for compact-mode names and Fold importers return no hit, and the screenshots show the @ultimate conversation and a branch conversation with full cards. The summary-line item of criterion 3 stays a recorded limitation in @ultimate per the user decision from answer 3773. The two extensions/workspaces caller updates are now inside the approved scope per answer 3781, and the review covers the submitted tip with every P2 finding resolved.
<!-- SECTION:FINAL_SUMMARY:END -->
